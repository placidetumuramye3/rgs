import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';

const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim();
const email = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;

try {
  if (!name || !email || !password || password.length < 12) {
    throw new Error('Set BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL and a BOOTSTRAP_ADMIN_PASSWORD of at least 12 characters in backend/.env.');
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [existing] = await connection.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (existing.length) {
      throw new Error('An account with this email already exists. No account was changed.');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const [userResult] = await connection.execute(
      'INSERT INTO users (full_name, email, password_hash, is_active) VALUES (?, ?, ?, TRUE)',
      [name, email, passwordHash]
    );

    const [roleRows] = await connection.execute("SELECT id FROM roles WHERE name = 'super_admin' LIMIT 1");
    if (!roleRows.length) {
      throw new Error("Role 'super_admin' was not found. Import database/mysql-schema.sql first.");
    }

    await connection.execute(
      'INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)',
      [userResult.insertId, roleRows[0].id]
    );

    await connection.execute(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
       VALUES (?, 'bootstrap_admin_created', 'user', ?, JSON_OBJECT('role', 'super_admin'))`,
      [userResult.insertId, String(userResult.insertId)]
    );

    await connection.commit();
    console.log(`✅ Super administrator created: ${email}`);
    console.log('Remove the BOOTSTRAP_ADMIN_* values from backend/.env after this one-time setup.');
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
} catch (error) {
  console.error('❌ Admin creation failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
