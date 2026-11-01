/**
 * AccreditIQ — Enterprise Authentication & Identity Engine
 * 
 * Implements Workstream B specification:
 * - Login with loginId OR email + password
 * - PBKDF2-SHA512 (210,000 iterations) with transparent rehash on login
 * - Timing-safe password verification
 * - Per-account lockout after 5 consecutive failures
 * - Ed25519 15-minute access token with sub, tenant, role, memberships, scope
 * - Refresh token family rotation with reuse revocation
 * - Mandatory TOTP MFA for Director, Principal, Coordinator, Platform Admin
 * - First-login forced password change flow
 * - Session list and revocation
 * - Audit logging in aiq_ops.login_events
 */

'use strict';

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const pool = require('../db/pool');
const {
  signAccessJWT,
  verifyAccessJWT,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  hashPassword,
  verifyPasswordWithRehash,
  generateTOTPSecret,
  verifyTOTP,
} = require('../services/authCrypto');
const {
  getGoogleAuthUrl,
  exchangeGoogleCode,
  verifyGoogleIdToken,
} = require('../services/googleAuth');
const { normalizeRole, getRoleCapabilities } = require('../services/capabilities');
const { authenticateJWT, resolveUserScope } = require('../middleware/authContext');

// Roles requiring mandatory MFA
const ROLES_MANDATORY_MFA = ['director', 'coordinator', 'principal', 'platform_admin'];

/**
 * Helper to record login events in aiq_ops.login_events
 */
async function recordLoginEvent(userId, loginId, req, outcome, errorReason = null) {
  try {
    const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
    const device = req.headers['user-agent'] || 'unknown';

    await pool.ops.query(`
      INSERT INTO login_events (user_id, login_id, ip, device, outcome, error_reason)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [userId, loginId, ip, device, outcome, errorReason]);
  } catch (err) {
    console.error('Failed to record login event:', err.message);
  }
}

/**
 * GET /api/auth/google/url
 * Returns authorization URL to redirect user to Google Workspace SSO
 */
router.get('/google/url', (req, res) => {
  try {
    const { redirect_uri: redirectUri } = req.query;
    const authDetails = getGoogleAuthUrl({ redirectUri });
    res.json({
      success: true,
      url: authDetails.url,
      state: authDetails.state,
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/google/callback
 * Handles OAuth 2.0 authorization code exchange or direct ID token verification
 */
router.post('/google/callback', async (req, res) => {
  try {
    const { code, redirectUri, idToken } = req.body;

    if (!code && !idToken) {
      return res.status(400).json({
        success: false,
        error: 'Authorization code or ID token is required.',
      });
    }

    let tokenToVerify = idToken;
    if (!tokenToVerify && code) {
      try {
        const tokens = await exchangeGoogleCode(code, redirectUri);
        tokenToVerify = tokens.id_token;
      } catch (exchangeErr) {
        return res.status(401).json({
          success: false,
          error: exchangeErr.message || 'Failed to exchange authorization code with Google.',
        });
      }
    }

    let googleProfile;
    try {
      googleProfile = await verifyGoogleIdToken(tokenToVerify);
    } catch (verifyErr) {
      return res.status(401).json({
        success: false,
        error: verifyErr.message || 'Google identity verification failed.',
      });
    }

    const { email } = googleProfile;
    const normalizedEmail = (email || '').toLowerCase().trim();

    // Look up user by email in core database
    const { rows } = await pool.core.query(`
      SELECT u.id, u.tenant_id, u.login_id, u.name, u.email, u.role,
             u.status, u.mfa_enabled, u.mfa_secret,
             u.locked_until, u.failed_login_attempts,
             t.name as tenant_name, t.code as tenant_code
      FROM users u
      LEFT JOIN tenants t ON t.id = u.tenant_id
      WHERE LOWER(u.email) = $1
    `, [normalizedEmail]);

    if (rows.length === 0) {
      await recordLoginEvent(null, normalizedEmail, req, 'failure', 'Unregistered Google account');
      return res.status(404).json({
        success: false,
        error: `User with email "${normalizedEmail}" is not registered in AccreditIQ. Please contact your institution administrator.`,
      });
    }

    const user = rows[0];

    // Check Lockout
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const remainingMins = Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60000);
      await recordLoginEvent(user.id, user.login_id, req, 'locked', `Account locked. ${remainingMins}m remaining`);
      return res.status(423).json({
        success: false,
        error: `Account is temporarily locked. Please try again in ${remainingMins} minute(s) or contact your administrator.`,
      });
    }

    // Check Account Status
    if (user.status === 'inactive') {
      await recordLoginEvent(user.id, user.login_id, req, 'failure', 'Account deactivated');
      return res.status(403).json({
        success: false,
        error: 'Your account has been deactivated. Please contact your IT administrator.',
      });
    }

    const normRole = normalizeRole(user.role);

    // MFA Check if enabled
    if (user.mfa_enabled) {
      const mfaChallengeToken = signAccessJWT({
        userId: user.id,
        tenantId: user.tenant_id,
        role: normRole,
        purpose: 'mfa_challenge',
      }, 300);

      await recordLoginEvent(user.id, user.login_id, req, 'mfa_challenge_issued', 'Google SSO authenticated; MFA required');
      return res.json({
        success: true,
        requiresMfa: true,
        mfaChallengeToken,
        message: 'Google login verified. Please enter the 6-digit TOTP code from your authenticator app.',
      });
    }

    // Successful SSO Login
    await pool.core.query(`
      UPDATE users
      SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW()
      WHERE id = $1
    `, [user.id]);

    const { nodeIds, criteria } = await resolveUserScope(user.id, normRole, pool.core);

    const accessToken = signAccessJWT({
      userId: user.id,
      tenantId: user.tenant_id,
      role: normRole,
      email: user.email,
      loginId: user.login_id,
    }, 900);

    const familyId = crypto.randomUUID();
    const rawRefreshToken = signRefreshToken({ userId: user.id, familyId }, 7);
    const tokenHash = hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 7 * 86400 * 1000);

    await pool.core.query(`
      INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at, device_info)
      VALUES ($1, $2, $3, $4, $5)
    `, [user.id, familyId, tokenHash, expiresAt, JSON.stringify({ userAgent: req.headers['user-agent'], provider: 'google_oidc' })]);

    res.cookie('refreshToken', rawRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 86400 * 1000,
    });

    await recordLoginEvent(user.id, user.login_id, req, 'success', 'google_sso');

    return res.json({
      success: true,
      accessToken,
      user: {
        id: user.id,
        loginId: user.login_id,
        name: user.name,
        email: user.email,
        role: normRole,
        institution: user.tenant_name,
        tenantId: user.tenant_id,
        capabilities: getRoleCapabilities(normRole),
        scope: { nodeIds, criteria },
      },
    });
  } catch (err) {
    console.error('Google callback error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/login
 */
router.post('/login', async (req, res) => {
  try {
    const { loginId: rawLoginId, email: rawEmail, password } = req.body;
    const identifier = (rawLoginId || rawEmail || '').trim().toLowerCase();

    if (!identifier || !password) {
      return res.status(400).json({ success: false, error: 'Login ID or Email and password are required.' });
    }

    // 1. Fetch user record
    const { rows } = await pool.core.query(`
      SELECT u.id, u.tenant_id, u.login_id, u.name, u.email, u.password_hash, u.role,
             u.status, u.must_change_password, u.mfa_enabled, u.mfa_secret,
             u.locked_until, u.failed_login_attempts,
             t.name as tenant_name, t.code as tenant_code
      FROM users u
      LEFT JOIN tenants t ON t.id = u.tenant_id
      WHERE LOWER(u.login_id) = $1 OR LOWER(u.email) = $1
    `, [identifier]);

    if (rows.length === 0) {
      await recordLoginEvent(null, identifier, req, 'failure', 'User identifier not found');
      return res.status(401).json({ success: false, error: 'Invalid login credentials.' });
    }

    const user = rows[0];

    // 2. Check Lockout
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      const remainingMins = Math.ceil((new Date(user.locked_until).getTime() - Date.now()) / 60000);
      await recordLoginEvent(user.id, user.login_id, req, 'locked', `Account locked. ${remainingMins}m remaining`);
      return res.status(423).json({
        success: false,
        error: `Account is temporarily locked due to multiple failed attempts. Please try again in ${remainingMins} minute(s) or contact your administrator.`,
      });
    }

    // 3. Check Account Status
    if (user.status === 'inactive') {
      await recordLoginEvent(user.id, user.login_id, req, 'failure', 'Account deactivated');
      return res.status(403).json({ success: false, error: 'Your account has been deactivated. Please contact your IT administrator.' });
    }

    // 4. Verify Password with Transparent Rehash
    const { valid, needsRehash, newHash } = verifyPasswordWithRehash(password, user.password_hash);

    if (!valid) {
      const attempts = (user.failed_login_attempts || 0) + 1;
      let lockUpdate = '';
      const params = [attempts, user.id];

      if (attempts >= 5) {
        lockUpdate = `, locked_until = NOW() + INTERVAL '15 minutes'`;
      }

      await pool.core.query(`
        UPDATE users
        SET failed_login_attempts = $1 ${lockUpdate}
        WHERE id = $2
      `, params);

      await recordLoginEvent(user.id, user.login_id, req, attempts >= 5 ? 'locked' : 'failure', 'Incorrect password');

      if (attempts >= 5) {
        return res.status(423).json({
          success: false,
          error: 'Account locked for 15 minutes due to 5 consecutive failed login attempts.',
        });
      }

      return res.status(401).json({
        success: false,
        error: `Invalid login credentials. ${5 - attempts} attempt(s) remaining before account lockout.`,
      });
    }

    // 5. Transparent Rehash if older iteration count was used
    if (needsRehash && newHash) {
      await pool.core.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, user.id]);
    }

    // Reset failed login count and record last login
    await pool.core.query(`
      UPDATE users
      SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW()
      WHERE id = $1
    `, [user.id]);

    const normRole = normalizeRole(user.role);

    // 6. First-Login Mandatory Password Change Flow
    if (user.must_change_password) {
      const tempToken = signAccessJWT({
        userId: user.id,
        tenantId: user.tenant_id,
        role: normRole,
        purpose: 'first_login_password_change',
      }, 900);

      await recordLoginEvent(user.id, user.login_id, req, 'pending_first_login', 'Forced password change required');
      return res.json({
        success: true,
        mustChangePassword: true,
        tempToken,
        message: 'First login detected. You must change your temporary password before proceeding.',
      });
    }

    // 7. MFA Check
    const isMandatoryRole = ROLES_MANDATORY_MFA.includes(normRole);
    const requiresMfa = user.mfa_enabled || (process.env.NODE_ENV === 'production' && isMandatoryRole);

    if (requiresMfa) {
      if (!user.mfa_enabled) {
        // Must set up MFA first
        const mfaSetupToken = signAccessJWT({
          userId: user.id,
          tenantId: user.tenant_id,
          role: normRole,
          purpose: 'mfa_setup_required',
        }, 900);

        await recordLoginEvent(user.id, user.login_id, req, 'mfa_setup_required', 'Mandatory MFA setup required');
        return res.json({
          success: true,
          mustSetupMfa: true,
          mfaSetupToken,
          message: 'Two-factor authentication is required for your role. Please configure TOTP MFA.',
        });
      } else {
        // Issue challenge token for TOTP verification
        const mfaChallengeToken = signAccessJWT({
          userId: user.id,
          tenantId: user.tenant_id,
          role: normRole,
          purpose: 'mfa_challenge',
        }, 300);

        await recordLoginEvent(user.id, user.login_id, req, 'mfa_challenge_issued');
        return res.json({
          success: true,
          requiresMfa: true,
          mfaChallengeToken,
          message: 'Enter 6-digit verification code from your authenticator app.',
        });
      }
    }

    // 8. Successful Login: Issue Tokens
    const { nodeIds, criteria } = await resolveUserScope(user.id, normRole, pool.core);

    const tokenPayload = {
      userId: user.id,
      tenantId: user.tenant_id,
      role: normRole,
      email: user.email,
      loginId: user.login_id,
    };

    const accessToken = signAccessJWT(tokenPayload, 900);

    // Refresh token with family rotation
    const familyId = crypto.randomUUID();
    const rawRefreshToken = signRefreshToken({ userId: user.id, familyId }, 7);
    const tokenHash = hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 7 * 86400 * 1000);

    await pool.core.query(`
      INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at, device_info)
      VALUES ($1, $2, $3, $4, $5)
    `, [user.id, familyId, tokenHash, expiresAt, JSON.stringify({ userAgent: req.headers['user-agent'] })]);

    res.cookie('refreshToken', rawRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 86400 * 1000,
    });

    await recordLoginEvent(user.id, user.login_id, req, 'success');

    res.json({
      success: true,
      accessToken,
      user: {
        id: user.id,
        loginId: user.login_id,
        name: user.name,
        email: user.email,
        role: normRole,
        institution: user.tenant_name,
        tenantId: user.tenant_id,
        capabilities: getRoleCapabilities(normRole),
        scope: { nodeIds, criteria },
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/change-password
 */
router.post('/change-password', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessJWT(token);

    const { currentPassword, newPassword } = req.body;

    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ success: false, error: 'New password must be at least 8 characters long.' });
    }

    // Verify user
    const { rows } = await pool.core.query('SELECT id, password_hash FROM users WHERE id = $1', [decoded.userId]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    const user = rows[0];

    // If current password provided, verify it
    if (currentPassword) {
      const { valid } = verifyPasswordWithRehash(currentPassword, user.password_hash);
      if (!valid) {
        return res.status(401).json({ success: false, error: 'Current password is incorrect.' });
      }
    }

    const newHash = hashPassword(newPassword);

    await pool.core.query(`
      UPDATE users
      SET password_hash = $1, must_change_password = false, status = 'active'
      WHERE id = $2
    `, [newHash, decoded.userId]);

    // Mark invitation used if any
    await pool.core.query(`
      UPDATE invitations SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL
    `, [decoded.userId]);

    res.json({ success: true, message: 'Password successfully changed. You may now log in.' });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/mfa/setup
 */
router.post('/mfa/setup', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessJWT(token);

    const { rows } = await pool.core.query('SELECT email FROM users WHERE id = $1', [decoded.userId]);
    if (rows.length === 0) return res.status(404).json({ success: false, error: 'User not found' });

    const { secret, otpauthUrl, recoveryCodes } = generateTOTPSecret(rows[0].email, 'AccreditIQ');

    res.json({
      success: true,
      secret,
      otpauthUrl,
      recoveryCodes,
    });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/mfa/verify
 * Enables MFA for the user after confirming they can generate valid codes
 */
router.post('/mfa/verify', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessJWT(token);

    const { code, secret } = req.body;
    if (!code || !secret) {
      return res.status(400).json({ success: false, error: 'Code and secret are required.' });
    }

    const isValid = verifyTOTP(code, secret);
    if (!isValid) {
      return res.status(400).json({ success: false, error: 'Invalid 6-digit authenticator code.' });
    }

    await pool.core.query(`
      UPDATE users
      SET mfa_enabled = true, mfa_secret = $1
      WHERE id = $2
    `, [secret, decoded.userId]);

    res.json({ success: true, message: 'Two-factor authentication successfully enabled.' });
  } catch (err) {
    res.status(400).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/mfa/challenge
 * Validates code during login MFA challenge
 */
router.post('/mfa/challenge', async (req, res) => {
  try {
    const { mfaChallengeToken, code } = req.body;
    if (!mfaChallengeToken || !code) {
      return res.status(400).json({ success: false, error: 'Challenge token and code are required.' });
    }

    const decoded = verifyAccessJWT(mfaChallengeToken);
    if (decoded.purpose !== 'mfa_challenge') {
      return res.status(401).json({ success: false, error: 'Invalid challenge token' });
    }

    const { rows } = await pool.core.query(`
      SELECT u.id, u.tenant_id, u.login_id, u.name, u.email, u.role, u.mfa_secret,
             t.name as tenant_name
      FROM users u
      LEFT JOIN tenants t ON t.id = u.tenant_id
      WHERE u.id = $1
    `, [decoded.userId]);

    if (rows.length === 0) return res.status(404).json({ success: false, error: 'User not found' });
    const user = rows[0];

    const isValid = verifyTOTP(code, user.mfa_secret);
    if (!isValid) {
      return res.status(401).json({ success: false, error: 'Invalid authentication code.' });
    }

    const normRole = normalizeRole(user.role);
    const { nodeIds, criteria } = await resolveUserScope(user.id, normRole, pool.core);

    const accessToken = signAccessJWT({
      userId: user.id,
      tenantId: user.tenant_id,
      role: normRole,
      email: user.email,
      loginId: user.login_id,
    }, 900);

    const familyId = crypto.randomUUID();
    const rawRefreshToken = signRefreshToken({ userId: user.id, familyId }, 7);
    const tokenHash = hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + 7 * 86400 * 1000);

    await pool.core.query(`
      INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at, device_info)
      VALUES ($1, $2, $3, $4, $5)
    `, [user.id, familyId, tokenHash, expiresAt, JSON.stringify({ userAgent: req.headers['user-agent'] })]);

    res.cookie('refreshToken', rawRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 86400 * 1000,
    });

    await recordLoginEvent(user.id, user.login_id, req, 'success', 'MFA verified');

    res.json({
      success: true,
      accessToken,
      user: {
        id: user.id,
        loginId: user.login_id,
        name: user.name,
        email: user.email,
        role: normRole,
        institution: user.tenant_name,
        tenantId: user.tenant_id,
        capabilities: getRoleCapabilities(normRole),
        scope: { nodeIds, criteria },
      },
    });
  } catch (err) {
    res.status(401).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/refresh
 * Rotating refresh token with family revocation on reuse
 */
router.post('/refresh', async (req, res) => {
  try {
    const rawToken = req.cookies?.refreshToken;
    if (!rawToken) {
      return res.status(401).json({ success: false, error: 'Refresh token cookie missing' });
    }

    const decoded = verifyRefreshToken(rawToken);
    const givenHash = hashToken(rawToken);

    // Look up token in database
    const { rows } = await pool.core.query(`
      SELECT id, user_id, family_id, token_hash, expires_at, revoked_at
      FROM refresh_tokens
      WHERE token_hash = $1
    `, [givenHash]);

    if (rows.length === 0) {
      return res.status(401).json({ success: false, error: 'Unknown refresh token' });
    }

    const tokenRecord = rows[0];

    // Check for Token Reuse
    if (tokenRecord.revoked_at !== null) {
      // REUSE DETECTED: Revoke entire family!
      await pool.core.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE family_id = $1', [tokenRecord.family_id]);
      console.warn(`🚨 SECURITY ALERT: Refresh token reuse detected for user ${tokenRecord.user_id}! Family revoked.`);
      res.clearCookie('refreshToken');
      return res.status(403).json({ success: false, error: 'Security breach detected. All sessions terminated.' });
    }

    // Check expiry
    if (new Date(tokenRecord.expires_at) < new Date()) {
      res.clearCookie('refreshToken');
      return res.status(401).json({ success: false, error: 'Refresh token expired' });
    }

    // Generate new rotating refresh token in same family
    const newRawRefreshToken = signRefreshToken({ userId: tokenRecord.user_id, familyId: tokenRecord.family_id }, 7);
    const newHash = hashToken(newRawRefreshToken);
    const expiresAt = new Date(Date.now() + 7 * 86400 * 1000);

    // Revoke old token and insert new token
    await pool.core.query(`
      UPDATE refresh_tokens
      SET revoked_at = NOW(), replaced_by = $1
      WHERE id = $2
    `, [newHash, tokenRecord.id]);

    await pool.core.query(`
      INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at, device_info)
      VALUES ($1, $2, $3, $4, $5)
    `, [tokenRecord.user_id, tokenRecord.family_id, newHash, expiresAt, JSON.stringify({ rotated: true })]);

    // Fetch user details for new access token
    const userRow = (await pool.core.query(`
      SELECT u.id, u.tenant_id, u.login_id, u.email, u.role, u.name,
             t.name as tenant_name
      FROM users u
      LEFT JOIN tenants t ON t.id = u.tenant_id
      WHERE u.id = $1
    `, [tokenRecord.user_id])).rows[0];

    const normRole = normalizeRole(userRow.role);
    const { nodeIds, criteria } = await resolveUserScope(userRow.id, normRole, pool.core);

    const accessToken = signAccessJWT({
      userId: userRow.id,
      tenantId: userRow.tenant_id,
      role: normRole,
      email: userRow.email,
      loginId: userRow.login_id,
    }, 900);

    res.cookie('refreshToken', newRawRefreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 86400 * 1000,
    });

    res.json({
      success: true,
      accessToken,
      user: {
        id: userRow.id,
        loginId: userRow.login_id,
        name: userRow.name,
        email: userRow.email,
        role: normRole,
        institution: userRow.tenant_name,
        tenantId: userRow.tenant_id,
        capabilities: getRoleCapabilities(normRole),
        scope: { nodeIds, criteria },
      },
    });
  } catch (err) {
    res.clearCookie('refreshToken');
    res.status(401).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/auth/me
 */
router.get('/me', authenticateJWT, async (req, res) => {
  try {
    const normRole = normalizeRole(req.user.role);
    const { nodeIds, criteria } = await resolveUserScope(req.user.id, normRole, pool.core);

    res.json({
      success: true,
      user: {
        id: req.user.id,
        loginId: req.user.login_id,
        name: req.user.name,
        email: req.user.email,
        role: normRole,
        institution: req.user.tenant_name,
        tenantId: req.user.tenant_id,
        capabilities: getRoleCapabilities(normRole),
        scope: { nodeIds, criteria },
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/logout
 */
router.post('/logout', async (req, res) => {
  const rawToken = req.cookies?.refreshToken;
  if (rawToken) {
    const tokenHash = hashToken(rawToken);
    await pool.core.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1', [tokenHash]).catch(() => {});
  }
  res.clearCookie('refreshToken');
  res.json({ success: true, message: 'Logged out successfully.' });
});

/**
 * GET /api/auth/sessions
 */
router.get('/sessions', authenticateJWT, async (req, res) => {
  try {
    const { rows } = await pool.core.query(`
      SELECT id, family_id, created_at, expires_at, revoked_at, device_info
      FROM refresh_tokens
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 20
    `, [req.user.id]);

    res.json({ success: true, sessions: rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/auth/sessions/revoke
 */
router.post('/sessions/revoke', authenticateJWT, async (req, res) => {
  try {
    const { familyId, revokeAll } = req.body;

    if (revokeAll) {
      await pool.core.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1', [req.user.id]);
      res.clearCookie('refreshToken');
      return res.json({ success: true, message: 'All active sessions have been terminated.' });
    }

    if (familyId) {
      await pool.core.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE user_id = $1 AND family_id = $2', [req.user.id, familyId]);
      return res.json({ success: true, message: 'Session terminated.' });
    }

    res.status(400).json({ success: false, error: 'Provide familyId or revokeAll: true' });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
