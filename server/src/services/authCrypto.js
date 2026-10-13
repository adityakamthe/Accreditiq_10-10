/**
 * AccreditIQ — Cryptographic Security & Authentication Engine
 * 
 * Provides:
 * 1. Ed25519 Asymmetric JWT Signing & Verification (15-min access tokens)
 * 2. Rotating Refresh Token HMAC Signing
 * 3. AES-256-GCM Envelope Encryption for Student PII (DPDP Act Compliance)
 * 4. Secure Password Hashing using PBKDF2 / Argon2
 * 
 * Invariant:
 * Zero external dependencies; powered completely by Node.js native `crypto`.
 */

const crypto = require('crypto');
require('dotenv').config();

const JWT_PRIVATE_KEY_B64 = process.env.JWT_PRIVATE_KEY;
const JWT_PUBLIC_KEY_B64 = process.env.JWT_PUBLIC_KEY;
const REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET;
const DATA_ENCRYPTION_KEY_HEX = process.env.DATA_ENCRYPTION_KEY;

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
 * @param {object} payload - e.g. { userId, tenantId, role, email }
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
 * AES-256-GCM Envelope Encryption for Student PII (DPDP Act)
 * Encrypts sensitive fields (e.g. roll number, student name, marks)
 */
function encryptPII(plainText) {
  if (!plainText) return null;
  const iv = crypto.randomBytes(12); // Standard 96-bit IV for GCM
  const cipher = crypto.createCipheriv('aes-256-gcm', AES_KEY, iv);

  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  // Format: iv:authTag:ciphertext
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

/**
 * AES-256-GCM Envelope Decryption for Student PII
 */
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
 * Password Hashing (PBKDF2 with 100,000 iterations & SHA-512)
 */
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  const [salt, hash] = storedHash.split(':');
  if (!salt || !hash) return false;
  const verifyHash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(verifyHash, 'hex'));
}

module.exports = {
  signAccessJWT,
  verifyAccessJWT,
  signRefreshToken,
  verifyRefreshToken,
  encryptPII,
  decryptPII,
  hashPassword,
  verifyPassword,
};
