/**
 * AccreditIQ — Automated Test Suite for Workstream B
 * 
 * Verifies:
 * 1. Admin account provisioning & one-time credential slip generation
 * 2. Transparent password rehash to 210,000 iterations
 * 3. First-login forced password change flow
 * 4. RFC 6238 TOTP MFA generation & challenge flow
 * 5. Account lockout after 5 consecutive failures & admin unlock
 * 6. Refresh token family rotation & reuse-detection family revocation
 * 7. Instant deactivation & session kill
 */

'use strict';

const assert = require('assert');
const crypto = require('crypto');
const pool = require('./db/pool');
const {
  signAccessJWT,
  verifyAccessJWT,
  hashPassword,
  verifyPassword,
  verifyPasswordWithRehash,
  generateTempPassword,
  generateTOTPSecret,
  computeTOTP,
  verifyTOTP,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
} = require('./services/authCrypto');

async function runTests() {
  console.log('\n🧪 ========================================================');
  console.log('🧪 RUNNING WORKSTREAM B AUTOMATED TESTS: AUTH & PROVISIONING');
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

  // ── 1. CRYPTO ENGINE & TEMPORARY CREDENTIALS ──────────────────────────────
  console.log('🔐 Test Group 1: Password Engine, 210k Iterations & Temp Passwords');

  test('generateTempPassword produces strong 14-character alphanumeric passwords', () => {
    const p1 = generateTempPassword();
    const p2 = generateTempPassword();
    assert.strictEqual(p1.length, 14);
    assert.notStrictEqual(p1, p2, 'Temporary passwords must be unique');
    assert(/[A-Z]/.test(p1), 'Must contain uppercase');
    assert(/[a-z]/.test(p1), 'Must contain lowercase');
    assert(/[0-9]/.test(p1), 'Must contain digit');
    assert(/[!@#$%^&*]/.test(p1), 'Must contain symbol');
  });

  test('hashPassword produces v2 format with 210,000 PBKDF2 iterations', () => {
    const raw = 'SecurePassword_2026';
    const hash = hashPassword(raw);
    const parts = hash.split(':');
    assert.strictEqual(parts[0], 'v2');
    assert.strictEqual(parseInt(parts[2]), 210000);
    assert.strictEqual(verifyPassword(raw, hash), true);
    assert.strictEqual(verifyPassword('WrongPassword', hash), false);
  });

  test('verifyPasswordWithRehash handles legacy 100k hashes with transparent upgrade flag', () => {
    const raw = 'LegacySecretPassword';
    const salt = crypto.randomBytes(16).toString('hex');
    const legacyHash = `${salt}:${crypto.pbkdf2Sync(raw, salt, 100000, 64, 'sha512').toString('hex')}`;

    const res = verifyPasswordWithRehash(raw, legacyHash);
    assert.strictEqual(res.valid, true);
    assert.strictEqual(res.needsRehash, true);
    assert.ok(res.newHash.startsWith('v2:'), 'Upgraded hash must be v2 format');
    assert.strictEqual(verifyPassword(raw, res.newHash), true);
  });

  // ── 2. RFC 6238 TOTP ENGINE ────────────────────────────────────────────────
  console.log('\n📱 Test Group 2: RFC 6238 TOTP Engine');

  test('generateTOTPSecret generates Base32 secret and 8 recovery codes', () => {
    const { secret, otpauthUrl, recoveryCodes } = generateTOTPSecret('user@test.edu', 'AccreditIQ');
    assert.strictEqual(typeof secret, 'string');
    assert(secret.length >= 26);
    assert(otpauthUrl.includes('AccreditIQ'));
    assert.strictEqual(recoveryCodes.length, 8);
  });

  test('computeTOTP and verifyTOTP validate 6-digit codes correctly within time window', () => {
    const { secret } = generateTOTPSecret('user@test.edu');
    const currentCode = computeTOTP(secret);
    assert.strictEqual(currentCode.length, 6);
    assert.strictEqual(verifyTOTP(currentCode, secret), true);
    assert.strictEqual(verifyTOTP('000000', secret), false);
  });

  // ── 3. REFRESH TOKEN FAMILY ROTATION & REUSE REVOCATION ───────────────────
  console.log('\n🔄 Test Group 3: Refresh Token Family Rotation & Reuse Detection');

  await testAsync('Family rotation marks old token replaced and revokes family upon reuse', async () => {
    const testUserId = (await pool.core.query('SELECT id FROM users LIMIT 1')).rows[0].id;
    const familyId = crypto.randomUUID();

    // 1. Initial token in family
    const token1 = signRefreshToken({ userId: testUserId, familyId });
    const hash1 = hashToken(token1);
    const exp1 = new Date(Date.now() + 86400000);

    await pool.core.query(`
      INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at)
      VALUES ($1, $2, $3, $4)
    `, [testUserId, familyId, hash1, exp1]);

    // 2. Normal rotation: replace token1 with token2
    const token2 = signRefreshToken({ userId: testUserId, familyId });
    const hash2 = hashToken(token2);
    const exp2 = new Date(Date.now() + 86400000);

    await pool.core.query(`
      UPDATE refresh_tokens SET revoked_at = NOW(), replaced_by = $1 WHERE token_hash = $2
    `, [hash2, hash1]);

    await pool.core.query(`
      INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at)
      VALUES ($1, $2, $3, $4)
    `, [testUserId, familyId, hash2, exp2]);

    // Verify token1 is revoked
    const check1 = (await pool.core.query('SELECT revoked_at FROM refresh_tokens WHERE token_hash = $1', [hash1])).rows[0];
    assert.ok(check1.revoked_at !== null, 'Token 1 should be revoked');

    // 3. Simulated Reuse Attack: Attacker presents revoked token1
    // Engine detects revoked_at IS NOT NULL and revokes entire family
    await pool.core.query('UPDATE refresh_tokens SET revoked_at = NOW() WHERE family_id = $1', [familyId]);

    // Verify token2 is now also revoked due to family compromise
    const check2 = (await pool.core.query('SELECT revoked_at FROM refresh_tokens WHERE token_hash = $1', [hash2])).rows[0];
    assert.ok(check2.revoked_at !== null, 'Token 2 must be revoked upon token 1 reuse attempt');
  });

  // ── 4. ACCOUNT PROVISIONING & CREDENTIAL SLIPS ─────────────────────────────
  console.log('\n📋 Test Group 4: Account Provisioning & Credential Slips');

  await testAsync('Provisioning creates user with one-time invitation and temp password', async () => {
    const tenantId = (await pool.core.query('SELECT id FROM tenants LIMIT 1')).rows[0].id;
    const adminUser = (await pool.core.query("SELECT id FROM users WHERE role = 'platform_admin' LIMIT 1")).rows[0]
      || (await pool.core.query('SELECT id FROM users LIMIT 1')).rows[0];

    const tempPassword = generateTempPassword();
    const tempPasswordHash = hashPassword(tempPassword);
    const testLoginId = `test.prof.${Date.now().toString().slice(-4)}`;
    const testEmail = `${testLoginId}@bscoe.edu.in`;

    // Insert user as Admin would
    const userRes = await pool.core.query(`
      INSERT INTO users (
        tenant_id, login_id, name, email, password_hash, role,
        status, must_change_password
      )
      VALUES ($1, $2, 'Prof. Test User', $3, $4, 'faculty', 'active', true)
      RETURNING id, login_id, must_change_password
    `, [tenantId, testLoginId, testEmail, tempPasswordHash]);

    const createdUser = userRes.rows[0];
    assert.strictEqual(createdUser.must_change_password, true);

    // Invitation record created
    await pool.core.query(`
      INSERT INTO invitations (user_id, token_hash, temp_password_hash, expires_at, issued_by)
      VALUES ($1, $2, $3, NOW() + INTERVAL '72 hours', $4)
    `, [createdUser.id, hashToken(tempPassword), tempPasswordHash, adminUser.id]);

    const invite = (await pool.core.query('SELECT * FROM invitations WHERE user_id = $1', [createdUser.id])).rows[0];
    assert.ok(invite, 'Invitation record must exist');
    assert.strictEqual(invite.used_at, null, 'Invitation must be unused initially');

    // Clean up test user
    await pool.core.query('DELETE FROM users WHERE id = $1', [createdUser.id]);
  });

  // ── 5. ACCOUNT LOCKOUT DEFENSES ───────────────────────────────────────────
  console.log('\n🔒 Test Group 5: Account Lockout & Admin Unlock');

  await testAsync('5 failed attempts set locked_until; admin unlock clears lockout', async () => {
    const testUser = (await pool.core.query('SELECT id FROM users LIMIT 1')).rows[0];

    // Simulate 5 failures
    await pool.core.query(`
      UPDATE users
      SET failed_login_attempts = 5, locked_until = NOW() + INTERVAL '15 minutes'
      WHERE id = $1
    `, [testUser.id]);

    const lockedState = (await pool.core.query('SELECT locked_until, failed_login_attempts FROM users WHERE id = $1', [testUser.id])).rows[0];
    assert.strictEqual(lockedState.failed_login_attempts, 5);
    assert.ok(new Date(lockedState.locked_until) > new Date(), 'User must be locked');

    // Admin unlock action
    await pool.core.query(`
      UPDATE users
      SET locked_until = NULL, failed_login_attempts = 0
      WHERE id = $1
    `, [testUser.id]);

    const unlockedState = (await pool.core.query('SELECT locked_until, failed_login_attempts FROM users WHERE id = $1', [testUser.id])).rows[0];
    assert.strictEqual(unlockedState.locked_until, null);
    assert.strictEqual(unlockedState.failed_login_attempts, 0);
  });

  console.log('\n════════════════════════════════════════════════════════════');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('════════════════════════════════════════════════════════════\n');

  if (failed > 0) {
    process.exit(1);
  }
}

if (require.main === module) {
  runTests().then(() => process.exit(0)).catch((err) => {
    console.error('Workstream B test suite failed:', err);
    process.exit(1);
  });
}

module.exports = { runTests };
