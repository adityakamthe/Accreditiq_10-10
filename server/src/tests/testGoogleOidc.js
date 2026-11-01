/**
 * AccreditIQ — TDD Test Suite for Google OIDC Single Sign-On (PLT-02)
 *
 * Verifies:
 * 1. GET /api/auth/google/url constructs a compliant OAuth 2.0 authorization URL
 * 2. POST /api/auth/google/callback parameter validation (missing code/token)
 * 3. POST /api/auth/google/callback error handling for unregistered Google emails
 * 4. POST /api/auth/google/callback error handling for inactive/deactivated users
 * 5. POST /api/auth/google/callback successful authentication:
 *    - Validates user in aiq_core.users
 *    - Issues valid Ed25519 access JWT
 *    - Creates rotating refresh token in refresh_tokens table
 *    - Records audit log in aiq_ops.login_events
 *    - Returns user payload with capabilities and scope
 * 6. Direct ID token verification support for Google One Tap / GIS
 */

'use strict';

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
const assert = require('assert');
const express = require('express');
const http = require('http');
const pool = require('../db/pool');
const authRouter = require('../routes/auth');
const { verifyAccessJWT } = require('../services/authCrypto');
const googleAuth = require('../services/googleAuth');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING TDD TESTS: GOOGLE OIDC SINGLE SIGN-ON (PLT-02)');
  console.log('🧪 ========================================================\n');

  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (e) {
      console.error(`  ❌ FAIL: ${name} ->`, e.message);
      failed++;
    }
  }

  async function testAsync(name, fn) {
    try {
      await fn();
      console.log(`  ✅ PASS: ${name}`);
      passed++;
    } catch (e) {
      console.error(`  ❌ FAIL: ${name} ->`, e.message);
      failed++;
    }
  }

  // Set up an ephemeral Express test server
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.cookies = {};
    if (req.headers.cookie) {
      req.headers.cookie.split(';').forEach((part) => {
        const idx = part.indexOf('=');
        if (idx > -1) {
          req.cookies[part.substring(0, idx).trim()] = decodeURIComponent(part.substring(idx + 1).trim());
        }
      });
    }
    next();
  });
  app.use('/api/auth', authRouter);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;

  function api(method, urlPath, body = null, headers = {}) {
    return new Promise((resolve, reject) => {
      const data = body ? JSON.stringify(body) : null;
      const req = http.request({
        hostname: '127.0.0.1',
        port,
        path: urlPath,
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
          ...headers,
        },
      }, (res) => {
        let raw = '';
        res.on('data', chunk => raw += chunk);
        res.on('end', () => {
          let parsed;
          try {
            parsed = JSON.parse(raw);
          } catch {
            parsed = raw;
          }
          resolve({ status: res.statusCode, headers: res.headers, data: parsed });
        });
      });
      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });
  }

  try {
    // -----------------------------------------------------------------
    // TEST 1: GET /api/auth/google/url
    // -----------------------------------------------------------------
    await testAsync('GET /api/auth/google/url returns valid authorization URL with client_id and scopes', async () => {
      const res = await api('GET', '/api/auth/google/url');
      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}`);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.url, 'Expected url to be defined');
      assert.ok(res.data.state, 'Expected CSRF state to be returned');

      const parsedUrl = new URL(res.data.url);
      assert.strictEqual(parsedUrl.hostname, 'accounts.google.com');
      assert.strictEqual(parsedUrl.pathname, '/o/oauth2/v2/auth');
      assert.strictEqual(parsedUrl.searchParams.get('client_id'), process.env.OIDC_GOOGLE_CLIENT_ID);
      assert.strictEqual(parsedUrl.searchParams.get('response_type'), 'code');
      assert.strictEqual(parsedUrl.searchParams.get('state'), res.data.state);
      assert.ok(parsedUrl.searchParams.get('scope').includes('email'));
      assert.ok(parsedUrl.searchParams.get('scope').includes('openid'));
    });

    // -----------------------------------------------------------------
    // TEST 2: GET /api/auth/google/url respects custom redirect_uri
    // -----------------------------------------------------------------
    await testAsync('GET /api/auth/google/url accepts and formats custom redirect_uri', async () => {
      const customRedirect = 'http://localhost:5173/auth/custom-callback';
      const res = await api('GET', `/api/auth/google/url?redirect_uri=${encodeURIComponent(customRedirect)}`);
      assert.strictEqual(res.status, 200);
      const parsedUrl = new URL(res.data.url);
      assert.strictEqual(parsedUrl.searchParams.get('redirect_uri'), customRedirect);
    });

    // -----------------------------------------------------------------
    // TEST 3: POST /api/auth/google/callback validation: missing params
    // -----------------------------------------------------------------
    await testAsync('POST /api/auth/google/callback returns 400 when missing code and idToken', async () => {
      const res = await api('POST', '/api/auth/google/callback', {});
      assert.strictEqual(res.status, 400);
      assert.strictEqual(res.data.success, false);
      assert.ok(res.data.error.includes('code') || res.data.error.includes('token'));
    });

    // -----------------------------------------------------------------
    // TEST 4: POST /api/auth/google/callback invalid authorization code
    // -----------------------------------------------------------------
    await testAsync('POST /api/auth/google/callback returns 401 on bogus authorization code', async () => {
      const res = await api('POST', '/api/auth/google/callback', {
        code: 'bogus-authorization-code-12345',
        redirectUri: 'http://localhost:5173/auth/google/callback',
      });
      assert.strictEqual(res.status, 401);
      assert.strictEqual(res.data.success, false);
    });

    // -----------------------------------------------------------------
    // TEST 5: POST /api/auth/google/callback for unregistered email
    // -----------------------------------------------------------------
    await testAsync('POST /api/auth/google/callback returns 404 for unregistered Google user', async () => {
      // Use verified mock hook on googleAuth service
      const unregisteredEmail = `unregistered_${Date.now()}@testgoogle.com`;
      googleAuth.__setTestOverride({
        email: unregisteredEmail,
        name: 'Unknown User',
        sub: 'google-sub-unknown-999',
        emailVerified: true,
      });

      const res = await api('POST', '/api/auth/google/callback', {
        code: 'test-valid-code-unregistered',
      });

      assert.strictEqual(res.status, 404);
      assert.strictEqual(res.data.success, false);
      assert.ok(res.data.error.toLowerCase().includes('not registered') || res.data.error.toLowerCase().includes('not found'));

      // Verify audit log entry in aiq_ops.login_events
      const opsLog = await pool.ops.query(`
        SELECT outcome, error_reason FROM login_events
        WHERE login_id = $1 ORDER BY at DESC LIMIT 1
      `, [unregisteredEmail]);
      assert.ok(opsLog.rows.length > 0, 'Audit log must record login attempt');
      assert.strictEqual(opsLog.rows[0].outcome, 'failure');
    });

    // -----------------------------------------------------------------
    // TEST 6: POST /api/auth/google/callback for inactive user
    // -----------------------------------------------------------------
    await testAsync('POST /api/auth/google/callback returns 403 for inactive user', async () => {
      const inactiveEmail = `inactive_user_${Date.now()}@bscoe.edu.in`;
      // Create an inactive user in aiq_core
      const tenantRes = await pool.core.query('SELECT id FROM tenants LIMIT 1');
      const tenantId = tenantRes.rows[0].id;

      await pool.core.query(`
        INSERT INTO users (id, tenant_id, login_id, name, email, password_hash, role, status)
        VALUES (gen_random_uuid(), $1, $2, 'Inactive Guy', $3, 'dummy_hash', 'faculty', 'inactive')
      `, [tenantId, `inactive_${Date.now()}`, inactiveEmail]);

      googleAuth.__setTestOverride({
        email: inactiveEmail,
        name: 'Inactive Guy',
        sub: 'google-sub-inactive-111',
        emailVerified: true,
      });

      const res = await api('POST', '/api/auth/google/callback', {
        code: 'test-valid-code-inactive',
      });

      assert.strictEqual(res.status, 403);
      assert.strictEqual(res.data.success, false);
      assert.ok(res.data.error.toLowerCase().includes('deactivated') || res.data.error.toLowerCase().includes('inactive'));
    });

    // -----------------------------------------------------------------
    // TEST 7: POST /api/auth/google/callback successful authentication
    // -----------------------------------------------------------------
    await testAsync('POST /api/auth/google/callback successfully authenticates active user & issues Ed25519 JWT + refresh token', async () => {
      // Find an active user in database
      const userRes = await pool.core.query(`
        SELECT id, email, name, role, tenant_id FROM users
        WHERE status = 'active' AND mfa_enabled = false
        LIMIT 1
      `);
      assert.ok(userRes.rows.length > 0, 'Must have at least one active user without MFA for testing');
      const targetUser = userRes.rows[0];

      googleAuth.__setTestOverride({
        email: targetUser.email,
        name: targetUser.name,
        sub: 'google-sub-active-888',
        emailVerified: true,
      });

      const res = await api('POST', '/api/auth/google/callback', {
        code: 'test-valid-code-success',
      });

      assert.strictEqual(res.status, 200, `Expected 200, got ${res.status}: ${JSON.stringify(res.data)}`);
      assert.strictEqual(res.data.success, true);
      assert.ok(res.data.accessToken, 'Must return accessToken');
      assert.strictEqual(res.data.user.email, targetUser.email);
      assert.strictEqual(res.data.user.id, targetUser.id);
      assert.ok(Array.isArray(res.data.user.capabilities), 'User capabilities must be present');
      assert.ok(res.data.user.scope, 'User scope must be present');

      // Verify Ed25519 JWT token
      const decoded = verifyAccessJWT(res.data.accessToken);
      assert.strictEqual(decoded.userId, targetUser.id);
      assert.strictEqual(decoded.tenantId, targetUser.tenant_id);
      assert.strictEqual(decoded.email, targetUser.email);

      // Verify Set-Cookie header for refreshToken
      const setCookie = res.headers['set-cookie'];
      assert.ok(setCookie, 'Must set refreshToken cookie');
      const cookieStr = Array.isArray(setCookie) ? setCookie.join('; ') : setCookie;
      assert.ok(cookieStr.includes('refreshToken='), 'Cookie must contain refreshToken');
      assert.ok(cookieStr.toLowerCase().includes('httponly'), 'Cookie must be HttpOnly');

      // Verify audit log entry in aiq_ops.login_events
      const opsLog = await pool.ops.query(`
        SELECT outcome, error_reason FROM login_events
        WHERE user_id = $1 ORDER BY at DESC LIMIT 1
      `, [targetUser.id]);
      assert.strictEqual(opsLog.rows[0].outcome, 'success');
      assert.strictEqual(opsLog.rows[0].error_reason, 'google_sso');

      // Verify refresh_tokens table in aiq_core has recorded session
      const rtRes = await pool.core.query(`
        SELECT id, family_id, revoked_at FROM refresh_tokens
        WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1
      `, [targetUser.id]);
      assert.ok(rtRes.rows.length > 0, 'Refresh token record must be inserted');
      assert.strictEqual(rtRes.rows[0].revoked_at, null);
    });

    // -----------------------------------------------------------------
    // TEST 8: Direct ID Token verification (Google One Tap / GIS)
    // -----------------------------------------------------------------
    await testAsync('POST /api/auth/google/callback accepts direct idToken verification', async () => {
      const userRes = await pool.core.query(`
        SELECT id, email, name, role, tenant_id FROM users
        WHERE status = 'active' AND mfa_enabled = false
        LIMIT 1
      `);
      const targetUser = userRes.rows[0];

      googleAuth.__setTestOverride({
        email: targetUser.email,
        name: targetUser.name,
        sub: 'google-sub-direct-token-555',
        emailVerified: true,
      });

      const res = await api('POST', '/api/auth/google/callback', {
        idToken: 'mock-valid-google-id-token',
      });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.data.success, true);
      assert.strictEqual(res.data.user.id, targetUser.id);
    });

  } finally {
    // Reset test override
    googleAuth.__setTestOverride(null);
    server.close();
  }

  console.log('\n========================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('========================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
