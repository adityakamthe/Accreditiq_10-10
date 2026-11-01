/**
 * AccreditIQ — Cryptographic Security & Authentication Engine
 * 
 * Provides:
 * 1. Ed25519 Asymmetric JWT Signing & Verification (15-min access tokens)
 * 2. Rotating Refresh Token HMAC & Family Hashing
 * 3. AES-256-GCM Envelope Encryption for Student PII (DPDP Act Compliance)
 * 4. Secure Password Hashing using PBKDF2-SHA512 (210,000 iterations) with transparent rehash
 * 5. RFC 6238 Time-based One-Time Password (TOTP) Generator & Verifier
 * 6. Cryptographically strong temporary password & invite generator
 * 
 * Invariant:
 * Zero external dependencies; powered completely by Node.js native `crypto`.
 */

'use strict';

const crypto = require('crypto');
const path = require('path');
require('dotenv').config();
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });

let JWT_PRIVATE_KEY_B64 = process.env.JWT_PRIVATE_KEY;
let JWT_PUBLIC_KEY_B64 = process.env.JWT_PUBLIC_KEY;

// Fail-safe: Generate ephemeral in-memory Ed25519 keypair for test/CI runners when .env is absent
if (!JWT_PRIVATE_KEY_B64 || !JWT_PUBLIC_KEY_B64) {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  JWT_PRIVATE_KEY_B64 = privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64');
  JWT_PUBLIC_KEY_B64 = publicKey.export({ format: 'der', type: 'spki' }).toString('base64');
}
const REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET || 'fallback_refresh_secret_982347102938';
const DATA_ENCRYPTION_KEY_HEX = process.env.DATA_ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

// Parse AES-256 key (32 bytes)
const AES_KEY = Buffer.from(DATA_ENCRYPTION_KEY_HEX, 'hex');

function base64UrlEncode(strOrBuffer) {
  const buf = Buffer.isBuffer(strOrBuffer) ? strOrBuffer : Buffer.from(strOrBuffer);
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str) {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64');
}

/**
 * Sign a 15-minute Access JWT using Ed25519
 * @param {object} payload - e.g. { userId, tenantId, role, email, memberships, scope }
 */
function signAccessJWT(payload, expiresInSeconds = 900) {
  const header = { alg: 'EdDSA', typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const fullPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds,
  };

  const headerB64 = base64UrlEncode(JSON.stringify(header));
  const payloadB64 = base64UrlEncode(JSON.stringify(fullPayload));
  const dataToSign = `${headerB64}.${payloadB64}`;

  const privateKey = crypto.createPrivateKey({
    key: Buffer.from(JWT_PRIVATE_KEY_B64, 'base64'),
    format: 'der',
    type: 'pkcs8',
  });

  const signature = crypto.sign(null, Buffer.from(dataToSign), privateKey);
  const signatureB64 = base64UrlEncode(signature);

  return `${dataToSign}.${signatureB64}`;
}

/**
 * Verify and decode an Ed25519 Access JWT
 * @param {string} token
 */
function verifyAccessJWT(token) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid JWT format');

  const [headerB64, payloadB64, signatureB64] = parts;
  const dataToVerify = `${headerB64}.${payloadB64}`;
  const signature = base64UrlDecode(signatureB64);

  const publicKey = crypto.createPublicKey({
    key: Buffer.from(JWT_PUBLIC_KEY_B64, 'base64'),
    format: 'der',
    type: 'spki',
  });

  const isValid = crypto.verify(null, Buffer.from(dataToVerify), publicKey, signature);
  if (!isValid) throw new Error('Invalid token signature');

  const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8'));
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < now) {
    throw new Error('Token has expired');
  }

  return payload;
}

/**
 * Sign a rotating HTTP-only refresh token (HMAC-SHA256)
 */
function signRefreshToken(payload, expiresInDays = 7) {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + (expiresInDays * 86400);
  const tokenData = JSON.stringify({ ...payload, iat: now, exp, nonce: crypto.randomBytes(16).toString('hex') });
  const dataB64 = base64UrlEncode(tokenData);
  const hmac = crypto.createHmac('sha256', REFRESH_SECRET).update(dataB64).digest();
  return `${dataB64}.${base64UrlEncode(hmac)}`;
}

function verifyRefreshToken(token) {
  const [dataB64, sigB64] = token.split('.');
  if (!dataB64 || !sigB64) throw new Error('Invalid refresh token format');

  const expectedHmac = crypto.createHmac('sha256', REFRESH_SECRET).update(dataB64).digest();
  const givenHmac = base64UrlDecode(sigB64);

  if (!crypto.timingSafeEqual(expectedHmac, givenHmac)) {
    throw new Error('Refresh token signature mismatch');
  }

  const payload = JSON.parse(base64UrlDecode(dataB64).toString('utf8'));
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp < now) throw new Error('Refresh token expired');

  return payload;
}

/**
 * SHA-256 hash helper for storing tokens safely in database
 */
function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * AES-256-GCM Envelope Encryption for Student PII (DPDP Act)
 */
function encryptPII(plainText) {
  if (!plainText) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', AES_KEY, iv);

  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

function decryptPII(cipherString) {
  if (!cipherString) return null;
  const [ivHex, authTagHex, encryptedHex] = cipherString.split(':');
  if (!ivHex || !authTagHex || !encryptedHex) throw new Error('Invalid encrypted PII format');

  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = crypto.createDecipheriv('aes-256-gcm', AES_KEY, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

/**
 * Password Hashing (PBKDF2 with 210,000 iterations & SHA-512)
 * Format: v2:{salt}:{iterations}:{hash}
 */
const DEFAULT_ITERATIONS = 210000;

function hashPassword(password, iterations = DEFAULT_ITERATIONS) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, iterations, 64, 'sha512').toString('hex');
  return `v2:${salt}:${iterations}:${hash}`;
}

/**
 * Verify password with transparent rehash detection
 * Supports both v2 (210k) and legacy (100k) hashes
 */
function verifyPasswordWithRehash(password, storedHash) {
  if (!password || !storedHash) return { valid: false, needsRehash: false, newHash: null };

  const parts = storedHash.split(':');

  if (parts.length === 4 && parts[0] === 'v2') {
    // Modern v2 format: v2:salt:iterations:hash
    const [, salt, itersStr, expectedHash] = parts;
    const iters = parseInt(itersStr, 10);
    const computed = crypto.pbkdf2Sync(password, salt, iters, 64, 'sha512').toString('hex');
    const valid = crypto.timingSafeEqual(Buffer.from(expectedHash, 'hex'), Buffer.from(computed, 'hex'));
    const needsRehash = iters < DEFAULT_ITERATIONS;
    return {
      valid,
      needsRehash,
      newHash: valid && needsRehash ? hashPassword(password) : null,
    };
  } else if (parts.length === 2) {
    // Legacy format: salt:hash (100,000 iterations)
    const [salt, expectedHash] = parts;
    const computed = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
    const valid = crypto.timingSafeEqual(Buffer.from(expectedHash, 'hex'), Buffer.from(computed, 'hex'));
    return {
      valid,
      needsRehash: valid,
      newHash: valid ? hashPassword(password) : null,
    };
  }

  return { valid: false, needsRehash: false, newHash: null };
}

function verifyPassword(password, storedHash) {
  return verifyPasswordWithRehash(password, storedHash).valid;
}

/**
 * Generates a strong temporary one-time password (14 characters, mixed case, numbers, special symbol)
 */
function generateTempPassword() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%^&*';

  const pick = (chars) => chars[crypto.randomInt(0, chars.length)];

  const pwdChars = [
    pick(upper),
    pick(lower),
    pick(digits),
    pick(symbols),
  ];

  const all = upper + lower + digits + symbols;
  for (let i = 0; i < 10; i++) {
    pwdChars.push(pick(all));
  }

  // Shuffle array using Fisher-Yates
  for (let i = pwdChars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [pwdChars[i], pwdChars[j]] = [pwdChars[j], pwdChars[i]];
  }

  return pwdChars.join('');
}

// ── Base32 Alphabet for RFC 6238 TOTP ─────────────────────────────────────────
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

function base32Decode(str) {
  const clean = str.toUpperCase().replace(/=+$/, '');
  let bits = 0;
  let value = 0;
  const bytes = [];

  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

/**
 * Generate a new TOTP secret (Base32, 20 bytes) and 8 recovery codes
 */
function generateTOTPSecret(label = 'AccreditIQ', issuer = 'AccreditIQ') {
  const secretBytes = crypto.randomBytes(20);
  const secret = base32Encode(secretBytes);
  const otpauthUrl = `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(label)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

  const recoveryCodes = [];
  for (let i = 0; i < 8; i++) {
    recoveryCodes.push(crypto.randomBytes(4).toString('hex').toUpperCase());
  }

  return { secret, otpauthUrl, recoveryCodes };
}

/**
 * Compute 6-digit TOTP code for a secret and timestamp
 */
function computeTOTP(secret, timeSeconds = Math.floor(Date.now() / 1000), timeStep = 30) {
  const key = base32Decode(secret);
  const counter = Math.floor(timeSeconds / timeStep);

  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigInt64BE(BigInt(counter));

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binaryCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const code = binaryCode % 1000000;
  return code.toString().padStart(6, '0');
}

/**
 * Verify a 6-digit TOTP code against secret (window of ±1 step = 90 seconds)
 */
function verifyTOTP(token, secret) {
  if (!token || !secret) return false;
  const now = Math.floor(Date.now() / 1000);

  for (let offset = -1; offset <= 1; offset++) {
    const expected = computeTOTP(secret, now + offset * 30);
    if (crypto.timingSafeEqual(Buffer.from(token.trim()), Buffer.from(expected))) {
      return true;
    }
  }

  return false;
}

module.exports = {
  signAccessJWT,
  verifyAccessJWT,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  encryptPII,
  decryptPII,
  hashPassword,
  verifyPassword,
  verifyPasswordWithRehash,
  generateTempPassword,
  generateTOTPSecret,
  computeTOTP,
  verifyTOTP,
};
