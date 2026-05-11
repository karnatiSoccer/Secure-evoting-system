import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pool from '../config/postgres.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const runMigrations = async () => {
  try {
    const sql = fs.readFileSync(
      path.join(__dirname, 'init.sql'),
      'utf8'
    );
    await pool.query(sql);
    console.log('PostgreSQL migrations ran successfully');
  } catch (err) {
    console.error('Migration error:', err.message);
  }
};

export default runMigrations;