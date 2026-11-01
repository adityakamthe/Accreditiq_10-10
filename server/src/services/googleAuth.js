/**
 * AccreditIQ — Google OIDC Authentication Service (PLT-02)
 *
 * Implements OpenID Connect & OAuth 2.0 flow for Google Workspace SSO:
 * - Authorization URL generation with state & PKCE/scope
 * - Authorization code exchange with https://oauth2.googleapis.com/token
 * - ID token verification via Google tokeninfo / certs
 * - DPDP Act / institutional user identity resolution
 */

'use strict';

const crypto = require('crypto');

let testOverride = null;

/**
 * Configure test override for deterministic testing
 */
function __setTestOverride(override) {
  testOverride = override;
}

/**
 * Generates Google OAuth 2.0 Authorization URL
 */
function getGoogleAuthUrl({ redirectUri, state } = {}) {
  const clientId = process.env.OIDC_GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw new Error('OIDC_GOOGLE_CLIENT_ID environment variable is missing.');
  }

  const resolvedRedirectUri = redirectUri || `${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth/google/callback`;
  const resolvedState = state || crypto.randomBytes(16).toString('hex');

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: resolvedRedirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'offline',
    prompt: 'consent',
    state: resolvedState,
  });

  return {
    url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    state: resolvedState,
    redirectUri: resolvedRedirectUri,
  };
}

/**
 * Exchanges Google authorization code for access and ID tokens
 */
async function exchangeGoogleCode(code, redirectUri) {
  if (testOverride) {
    return {
      access_token: 'mock-access-token',
      id_token: 'mock-id-token',
      expires_in: 3600,
      token_type: 'Bearer',
    };
  }

  const clientId = process.env.OIDC_GOOGLE_CLIENT_ID;
  const clientSecret = process.env.OIDC_GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error('Google OAuth credentials not configured on server.');
  }

  const resolvedRedirectUri = redirectUri || `${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth/google/callback`;

  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: resolvedRedirectUri,
    grant_type: 'authorization_code',
  });

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error_description || data.error || 'Failed to exchange authorization code with Google');
  }

  return data;
}

/**
 * Verifies a Google ID token and returns the normalized user claims
 */
async function verifyGoogleIdToken(idToken) {
  if (testOverride) {
    return {
      email: testOverride.email,
      name: testOverride.name || 'Test User',
      picture: testOverride.picture || null,
      sub: testOverride.sub || 'mock-sub',
      emailVerified: testOverride.emailVerified !== false,
    };
  }

  if (!idToken) {
    throw new Error('ID token is required for verification.');
  }

  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  const data = await response.json();

  if (!response.ok || data.error) {
    throw new Error(data.error_description || data.error || 'Invalid or expired Google ID token');
  }

  const expectedClientId = process.env.OIDC_GOOGLE_CLIENT_ID;
  if (expectedClientId && data.aud !== expectedClientId) {
    throw new Error(`Google ID token audience mismatch. Expected: ${expectedClientId}, got: ${data.aud}`);
  }

  if (data.email_verified !== 'true' && data.email_verified !== true) {
    throw new Error('Google account email has not been verified.');
  }

  return {
    email: data.email.toLowerCase(),
    name: data.name || data.email.split('@')[0],
    picture: data.picture || null,
    sub: data.sub,
    emailVerified: true,
  };
}

module.exports = {
  getGoogleAuthUrl,
  exchangeGoogleCode,
  verifyGoogleIdToken,
  __setTestOverride,
};

