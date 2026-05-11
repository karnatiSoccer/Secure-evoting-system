import pool from '../config/postgres.js';
import AuditLog from '../models/mongo/AuditLog.js';

// GET /api/admin/elections/:id/voters
export const getElectionVoters = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      `SELECT v.id, v.full_name, v.email,
              CASE WHEN ve.id IS NOT NULL THEN true ELSE false END as is_eligible,
              COALESCE(ve.has_voted, false) as has_voted
       FROM voters v
       LEFT JOIN voter_elections ve ON v.id = ve.voter_id AND ve.election_id = $1
       WHERE v.role = 'voter'
       ORDER BY v.full_name`,
      [id]
    );

    const voters = result.rows;
    
    const summary = {
      total_voters: voters.length,
      eligible: voters.filter(v => v.is_eligible).length,
      voted: voters.filter(v => v.has_voted).length,
      non_voted: voters.filter(v => v.is_eligible && !v.has_voted).length
    };

    res.json({ summary, voters });
  } catch (err) {
    console.error('getElectionVoters error:', err);
    res.status(500).json({ error: 'Failed to fetch voters for election' });
  }
};

// POST /api/admin/elections/:id/voters/:voter_id/toggle
export const toggleVoterEligibility = async (req, res) => {
  const { id, voter_id } = req.params;
  
  try {
    // Check if currently eligible
    const existing = await pool.query(
      'SELECT id, has_voted FROM voter_elections WHERE election_id = $1 AND voter_id = $2',
      [id, voter_id]
    );

    let is_eligible = false;

    if (existing.rows.length > 0) {
      if (existing.rows[0].has_voted) {
        return res.status(400).json({ error: 'Cannot revoke eligibility after voter has cast a vote.' });
      }
      // Revoke eligibility
      await pool.query('DELETE FROM voter_elections WHERE id = $1', [existing.rows[0].id]);
      is_eligible = false;
    } else {
      // Grant eligibility
      await pool.query(
        'INSERT INTO voter_elections (election_id, voter_id) VALUES ($1, $2)',
        [id, voter_id]
      );
      is_eligible = true;
    }

    await AuditLog.create({
      action: is_eligible ? 'GRANT_ELIGIBILITY' : 'REVOKE_ELIGIBILITY',
      voter_id: req.voter.id,
      election_id: id,
      target_voter_id: voter_id,
      ip_address: req.ip,
      status: 'success'
    });

    res.json({ message: 'Eligibility updated successfully', is_eligible });
  } catch (err) {
    console.error('toggleVoterEligibility error:', err);
    res.status(500).json({ error: 'Failed to update eligibility' });
  }
};

// POST /api/admin/elections/:id/end
export const endElection = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      "UPDATE elections SET status = 'ended', updated_at = NOW() WHERE id = $1 AND status != 'ended' RETURNING *",
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Election not found or already ended' });
    }

    await AuditLog.create({
      action: 'END_ELECTION',
      voter_id: req.voter.id,
      election_id: id,
      ip_address: req.ip,
      status: 'success'
    });

    res.json({ message: 'Election ended successfully', election: result.rows[0] });
  } catch (err) {
    console.error('endElection error:', err);
    res.status(500).json({ error: 'Failed to end election' });
  }
};

// GET /api/admin/elections/:id/results
export const getElectionResults = async (req, res) => {
  const { id } = req.params;

  try {
    // 1. Verify election is ended
    const electionRes = await pool.query('SELECT * FROM elections WHERE id = $1', [id]);
    if (electionRes.rows.length === 0) {
      return res.status(404).json({ error: 'Election not found' });
    }
    const election = electionRes.rows[0];
    if (election.status !== 'ended') {
      return res.status(400).json({ error: 'Results are only available after the election has ended' });
    }

    // 2. Fetch candidates from PostgreSQL
    const candidatesRes = await pool.query('SELECT * FROM candidates WHERE election_id = $1', [id]);
    const candidates = candidatesRes.rows;

    // 3. Fetch votes from MongoDB AuditLog
    // Note: In a production system we would cross-reference with voter_elections for integrity
    const votes = await AuditLog.find({ action: 'CAST_VOTE', election_id: id, status: 'success' });

    // 4. Calculate results
    let totalVotes = votes.length;
    let voteCounts = {};
    
    // Initialize vote counts for all candidates
    candidates.forEach(c => {
      voteCounts[c.id] = 0;
    });

    // Count votes
    votes.forEach(vote => {
      const candidateId = vote.details?.candidate_id;
      if (candidateId && voteCounts[candidateId] !== undefined) {
        voteCounts[candidateId]++;
      }
    });

    // Determine winners
    let maxVotes = -1;
    let winners = [];

    const candidateResults = candidates.map(c => {
      const count = voteCounts[c.id] || 0;
      if (count > maxVotes) {
        maxVotes = count;
        winners = [c];
      } else if (count === maxVotes) {
        winners.push(c);
      }
      return {
        ...c,
        votes: count,
        percentage: totalVotes > 0 ? ((count / totalVotes) * 100).toFixed(2) : 0
      };
    });
    
    // Sort candidates by votes descending
    candidateResults.sort((a, b) => b.votes - a.votes);

    // 5. Fetch total eligible voters for turnout calculation
    const eligibleRes = await pool.query('SELECT count(*) FROM voter_elections WHERE election_id = $1', [id]);
    const totalEligible = parseInt(eligibleRes.rows[0].count);
    const turnout = totalEligible > 0 ? ((totalVotes / totalEligible) * 100).toFixed(2) : 0;

    res.json({
      election: {
        title: election.title,
        status: election.status,
        turnout: turnout,
        totalVotes,
        totalEligible
      },
      winners,
      candidates: candidateResults
    });
  } catch (err) {
    console.error('getElectionResults error:', err);
    res.status(500).json({ error: 'Failed to fetch election results' });
  }
};
