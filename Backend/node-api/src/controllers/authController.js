import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/postgres.js';
import AuditLog from '../models/mongo/AuditLog.js';
import { aesEncrypt } from '../utils/encryption.js';

// POST /api/auth/register
export const register = async (req, res) => {
  const { national_id, full_name, email, password, wallet_address, face_descriptor } = req.body;

  try {
    // Check if voter already exists
    const existing = await pool.query(
      'SELECT id FROM voters WHERE email = $1 OR national_id = $2',
      [email, national_id]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Voter already registered' });
    }

    // Hash password
    const password_hash = await bcrypt.hash(password, 12);

    // Encrypt national ID before storing
    const encrypted_national_id = aesEncrypt(national_id);

    // Insert voter
    const result = await pool.query(
      `INSERT INTO voters 
        (national_id, full_name, email, password_hash, wallet_address, face_descriptor)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, full_name, email, role, created_at`,
      [encrypted_national_id, full_name, email, password_hash, wallet_address || null, face_descriptor || null]
    );

    const voter = result.rows[0];

    // Log to MongoDB
    await AuditLog.create({
      action: 'REGISTER',
      voter_id: voter.id,
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      status: 'success',
      details: { email }
    });

    res.status(201).json({
      message: 'Voter registered successfully',
      voter: { id: voter.id, email: voter.email, role: voter.role }
    });

  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
};

// POST /api/auth/login
export const login = async (req, res) => {
  const { email, password } = req.body;

  try {
    // Find voter
    const result = await pool.query(
      'SELECT * FROM voters WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const voter = result.rows[0];

    // Verify password
    const isMatch = await bcrypt.compare(password, voter.password_hash);
    if (!isMatch) {
      await AuditLog.create({
        action: 'LOGIN_FAILED',
        voter_id: voter.id,
        ip_address: req.ip,
        status: 'failed',
        details: { email }
      });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate JWT
    const token = jwt.sign(
      { id: voter.id, email: voter.email, role: voter.role },
      process.env.JWT_SECRET,
      { expiresIn: '8h' }
    );

    // Log success
    await AuditLog.create({
      action: 'LOGIN',
      voter_id: voter.id,
      ip_address: req.ip,
      user_agent: req.headers['user-agent'],
      status: 'success',
      details: { email }
    });

    res.json({
      message: 'Login successful',
      token,
      voter: { id: voter.id, email: voter.email, role: voter.role, face_descriptor: voter.face_descriptor }
    });

  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
};

// GET /api/auth/me
export const getMe = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, full_name, email, role, wallet_address, face_descriptor, created_at FROM voters WHERE id = $1',
      [req.voter.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Could not fetch user' });
  }
};