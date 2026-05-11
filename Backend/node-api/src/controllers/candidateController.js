import pool from '../config/postgres.js';

// GET /api/elections/:id/candidates
export const getCandidates = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      'SELECT * FROM candidates WHERE election_id = $1 ORDER BY name',
      [id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch candidates' });
  }
};

// POST /api/elections/:id/candidates — add candidate (admin only)
export const addCandidate = async (req, res) => {
  const { id } = req.params;
  const { name, party, symbol } = req.body;

  if (!name) {
    return res.status(400).json({ error: 'Candidate name is required' });
  }

  try {
    // Verify election exists
    const election = await pool.query(
      'SELECT id FROM elections WHERE id = $1',
      [id]
    );
    if (election.rows.length === 0) {
      return res.status(404).json({ error: 'Election not found' });
    }

    const result = await pool.query(
      `INSERT INTO candidates (election_id, name, party, symbol)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [id, name, party || null, symbol || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('addCandidate error:', err);
    res.status(500).json({ error: 'Failed to add candidate' });
  }
};

// DELETE /api/elections/:electionId/candidates/:candidateId (admin only)
export const deleteCandidate = async (req, res) => {
  const { candidateId } = req.params;
  try {
    const result = await pool.query(
      'DELETE FROM candidates WHERE id = $1 RETURNING id, name',
      [candidateId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Candidate not found' });
    }

    res.json({ message: 'Candidate removed', candidate: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete candidate' });
  }
};