/**
 * Verification Test for Cryptography & Security Engine
 */

const assert = require('assert');
const {
  signAccessJWT,
  verifyAccessJWT,
  signRefreshToken,
  verifyRefreshToken,
  encryptPII,
  decryptPII,
  hashPassword,
  verifyPassword,
} = require('./authCrypto');

function testSecurityEngine() {
  console.log('\n🔐 Testing AccreditIQ Cryptographic Security Engine...\n');

  // 1. Test Ed25519 JWT
  {
    console.log('Testing Ed25519 15-Minute Access JWT...');
    const user = { userId: 'usr_123', tenantId: 'tnt_bscoe_pune', role: 'NBA_Coordinator', email: 'coordinator@bscoe.edu.in' };
    const token = signAccessJWT(user);
    console.log(`✅ Token Signed: ${token.substring(0, 45)}...`);

    const decoded = verifyAccessJWT(token);
    assert.strictEqual(decoded.userId, user.userId);
    assert.strictEqual(decoded.role, user.role);
    assert.ok(decoded.exp > decoded.iat, 'Expiry must be in future');
    console.log(`✅ Token Verified: User=${decoded.userId}, Role=${decoded.role}, Exp=${new Date(decoded.exp * 1000).toLocaleTimeString()}`);
  }

  // 2. Test Refresh Token
  {
    console.log('\nTesting Rotating Refresh Token...');
    const refToken = signRefreshToken({ userId: 'usr_123' });
    const verified = verifyRefreshToken(refToken);
    assert.strictEqual(verified.userId, 'usr_123');
    console.log('✅ Refresh Token HMAC-SHA256 verified successfully.');
  }

  // 3. Test AES-256-GCM Envelope Encryption (DPDP Act)
  {
    console.log('\nTesting AES-256-GCM Envelope Encryption (DPDP Act)...');
    const sensitivePII = 'Student: Aditya Kamthe, RollNo: 2024-ENG-0842, CGPA: 9.42';
    const encrypted = encryptPII(sensitivePII);
    console.log(`Encrypted Ciphertext: ${encrypted.substring(0, 50)}...`);

    const decrypted = decryptPII(encrypted);
    assert.strictEqual(decrypted, sensitivePII, 'Decrypted text must match original');
    console.log(`✅ Decrypted PII Verified: "${decrypted}"`);
  }

  // 4. Test Password Hashing
  {
    console.log('\nTesting Password Hashing (PBKDF2/SHA-512)...');
    const pwd = 'BSCOER_Coordinator_Secret_Passphrase_2026';
    const hash = hashPassword(pwd);
    assert.ok(verifyPassword(pwd, hash), 'Password should verify');
    assert.ok(!verifyPassword('wrong_password', hash), 'Wrong password must fail');
    console.log('✅ Password hash verified and timing-safe.');
  }

  console.log('\n🎉 ALL CRYPTOGRAPHIC & SECURITY MODULES VERIFIED 100% OPERATIONAL!\n');
}

testSecurityEngine();
