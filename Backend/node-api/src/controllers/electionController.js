import pool from '../config/postgres.js';
import AuditLog from '../models/mongo/AuditLog.js';

// GET /api/elections — get all elections
export const getElections = async (req, res) => {
  try {
    // If a voter is authenticated, return only elections they are eligible for
    // along with their has_voted status. Admins see all elections.
    const voterId = req.voter?.id;
    const isAdmin = req.voter?.role === 'admin';

    let result;
    if (isAdmin) {
      result = await pool.query(
        `SELECT e.*, 
          (SELECT COUNT(*) FROM candidates c WHERE c.election_id = e.id) AS candidate_count
         FROM elections e
         ORDER BY e.created_at DESC`
      );
    } else {
      // Only return elections where this voter has been made eligible
      result = await pool.query(
        `SELECT e.*,
          (SELECT COUNT(*) FROM candidates c WHERE c.election_id = e.id) AS candidate_count,
          COALESCE(ve.has_voted, false) AS has_voted
         FROM elections e
         INNER JOIN voter_elections ve ON ve.election_id = e.id AND ve.voter_id = $1
         WHERE e.status IN ('active', 'upcoming')
         ORDER BY e.created_at DESC`,
        [voterId]
      );
    }

    res.json(result.rows);
  } catch (err) {
    console.error('getElections error:', err);
    res.status(500).json({ error: 'Failed to fetch elections' });
  }
};

// GET /api/elections/:id — get single election with candidates
export const getElectionById = async (req, res) => {
  const { id } = req.params;
  try {
    const election = await pool.query(
      'SELECT * FROM elections WHERE id = $1',
      [id]
    );
    if (election.rows.length === 0) {
      return res.status(404).json({ error: 'Election not found' });
    }

    const candidates = await pool.query(
      'SELECT * FROM candidates WHERE election_id = $1 ORDER BY name',
      [id]
    );

    res.json({
      ...election.rows[0],
      candidates: candidates.rows
    });
  } catch (err) {
    console.error('getElectionById error:', err);
    res.status(500).json({ error: 'Failed to fetch election' });
  }
};

// POST /api/elections — create election (admin only)
export const createElection = async (req, res) => {
  const { title, description, start_time, end_time, status } = req.body;

  if (!title || !start_time || !end_time) {
    return res.status(400).json({ error: 'title, start_time and end_time are required' });
  }

  if (new Date(start_time) >= new Date(end_time)) {
    return res.status(400).json({ error: 'end_time must be after start_time' });
  }

  const electionStatus = ['active', 'upcoming', 'ended'].includes(status) ? status : 'active';

  try {
    const result = await pool.query(
      `INSERT INTO elections (title, description, start_time, end_time, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [title, description || null, start_time, end_time, electionStatus, req.voter.id]
    );

    await AuditLog.create({
      action: 'CREATE_ELECTION',
      voter_id: req.voter.id,
      election_id: result.rows[0].id,
      ip_address: req.ip,
      status: 'success',
      details: { title }
    });

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('createElection error:', err);
    res.status(500).json({ error: 'Failed to create election' });
  }
};

// PUT /api/elections/:id — update election (admin only)
export const updateElection = async (req, res) => {
  const { id } = req.params;
  const { title, description, start_time, end_time, status } = req.body;

  try {
    const result = await pool.query(
      `UPDATE elections
       SET title       = COALESCE($1, title),
           description = COALESCE($2, description),
           start_time  = COALESCE($3, start_time),
           end_time    = COALESCE($4, end_time),
           status      = COALESCE($5, status),
           updated_at  = NOW()
       WHERE id = $6
       RETURNING *`,
      [title, description, start_time, end_time, status, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Election not found' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('updateElection error:', err);
    res.status(500).json({ error: 'Failed to update election' });
  }
};

// DELETE /api/elections/:id — delete election (admin only)
export const deleteElection = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      'DELETE FROM elections WHERE id = $1 RETURNING id, title',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Election not found' });
    }

    await AuditLog.create({
      action: 'DELETE_ELECTION',
      voter_id: req.voter.id,
      election_id: id,
      ip_address: req.ip,
      status: 'success'
    });

    res.json({ message: 'Election deleted', election: result.rows[0] });
  } catch (err) {
    console.error('deleteElection error:', err);
    res.status(500).json({ error: 'Failed to delete election' });
  }
};

// POST /api/elections/:id/register — voter registers for an election
export const registerForElection = async (req, res) => {
  const { id } = req.params;
  const voter_id = req.voter.id;

  try {
    // Check election exists and is upcoming/active
    const election = await pool.query(
      "SELECT * FROM elections WHERE id = $1 AND status IN ('upcoming', 'active')",
      [id]
    );
    if (election.rows.length === 0) {
      return res.status(404).json({ error: 'Election not found or not open' });
    }

    // Check already registered
    const existing = await pool.query(
      'SELECT id FROM voter_elections WHERE voter_id = $1 AND election_id = $2',
      [voter_id, id]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Already registered for this election' });
    }

    await pool.query(
      'INSERT INTO voter_elections (voter_id, election_id) VALUES ($1, $2)',
      [voter_id, id]
    );

    res.status(201).json({ message: 'Registered for election successfully' });
  } catch (err) {
    console.error('registerForElection error:', err);
    res.status(500).json({ error: 'Failed to register for election' });
  }
};