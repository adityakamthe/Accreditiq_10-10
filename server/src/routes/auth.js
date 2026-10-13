/**
 * AccreditIQ — Authentication Routes
 * 
 * Provides:
 * - POST /api/auth/login  (Argon2/PBKDF2 verification, Ed25519 15-minute JWT issuance)
 * - POST /api/auth/refresh (Rotating refresh token renewal)
 * - GET  /api/auth/me     (Capabilities & profile verification)
 */

const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const {
  verifyPassword,
  signAccessJWT,
  verifyAccessJWT,
  signRefreshToken,
  verifyRefreshToken,
} = require('../services/authCrypto');

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required' });
    }

    const { rows } = await pool.query(`
      SELECT u.id, u.tenant_id, u.department_id, u.name, u.email, u.password_hash, u.role, u.is_active,
             d.name as department_name, d.code as department_code,
             t.name as tenant_name
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      LEFT JOIN tenants t ON t.id = u.tenant_id
      WHERE LOWER(u.email) = LOWER($1)
    `, [email.trim()]);

    if (rows.length === 0) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }

    const user = rows[0];
    if (!user.is_active) {
      return res.status(403).json({ success: false, error: 'User account is deactivated' });
    }

    const isMatch = verifyPassword(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, error: 'Invalid email or password' });
    }

    // Generate tokens
    const tokenPayload = {
      userId: user.id,
      tenantId: user.tenant_id,
      departmentId: user.department_id,
      role: user.role,
      email: user.email,
    };

    const accessToken = signAccessJWT(tokenPayload, 900); // 15 mins
    const refreshToken = signRefreshToken({ userId: user.id });

    // Set HTTP-only cookie for refresh token
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 86400 * 1000,
    });

    res.json({
      success: true,
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department_name,
        departmentCode: user.department_code,
        institution: user.tenant_name,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/auth/me
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Missing or invalid Authorization header' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessJWT(token);

    const { rows } = await pool.query(`
      SELECT u.id, u.name, u.email, u.role,
             d.name as department_name, d.code as department_code,
             t.name as tenant_name
      FROM users u
      LEFT JOIN departments d ON d.id = u.department_id
      LEFT JOIN tenants t ON t.id = u.tenant_id
      WHERE u.id = $1
    `, [decoded.userId]);

    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const user = rows[0];
    res.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department_name,
        departmentCode: user.department_code,
        institution: user.tenant_name,
      },
    });
  } catch (err) {
    res.status(401).json({ success: false, error: err.message });
  }
});

module.exports = router;
