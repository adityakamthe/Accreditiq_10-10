/**
 * AccreditIQ — Evidence Vault Storage Service (Backblaze B2)
 * 
 * Provides:
 * - Direct authentication with Backblaze B2
 * - File upload with automated SHA-256 hashing
 * - Secure download URL generation
 * - File listing & metadata retrieval
 * 
 * Invariant:
 * Zero external cloud dependencies; uses native Node.js crypto and fetch.
 */

const crypto = require('crypto');
require('dotenv').config();

let cachedAuth = null;
let tokenExpiresAt = 0;

/**
 * Authenticate with Backblaze B2 (cached for 23 hours)
 */
async function getB2Auth() {
  const now = Date.now();
  if (cachedAuth && now < tokenExpiresAt) {
    return cachedAuth;
  }

  const keyId = process.env.OBJECT_STORE_ACCESS_KEY_ID;
  const appKey = process.env.OBJECT_STORE_SECRET_ACCESS_KEY;
  if (!keyId || !appKey) {
    throw new Error('Missing OBJECT_STORE_ACCESS_KEY_ID or OBJECT_STORE_SECRET_ACCESS_KEY');
  }

  const creds = Buffer.from(`${keyId}:${appKey}`).toString('base64');
  const res = await fetch('https://api.backblazeb2.com/b2api/v3/b2_authorize_account', {
    headers: { 'Authorization': `Basic ${creds}` },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Backblaze B2 Auth Failed (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const storage = data.apiInfo?.storageApi;
  if (!storage) {
    throw new Error('Invalid Backblaze B2 response: missing storageApi info');
  }

  cachedAuth = {
    accountId: data.accountId,
    authorizationToken: data.authorizationToken,
    apiUrl: storage.apiUrl,
    downloadUrl: storage.downloadUrl,
    bucketId: storage.bucketId,
    bucketName: storage.bucketName || process.env.OBJECT_STORE_BUCKET || 'accreditiq',
  };

  // Cache for 23 hours (B2 tokens last 24h)
  tokenExpiresAt = now + 23 * 60 * 60 * 1000;
  return cachedAuth;
}

/**
 * Upload an evidence file buffer to Backblaze B2
 * @param {Buffer} fileBuffer
 * @param {string} fileName - e.g. "evidence/C1/faculty_meeting_minutes_2025.pdf"
 * @param {string} mimeType - e.g. "application/pdf"
 */
async function uploadEvidence(fileBuffer, fileName, mimeType = 'application/octet-stream') {
  const auth = await getB2Auth();

  // 1. Get Upload URL for the bucket
  const getUrlRes = await fetch(`${auth.apiUrl}/b2api/v3/b2_get_upload_url?bucketId=${auth.bucketId}`, {
    headers: { 'Authorization': auth.authorizationToken },
  });

  if (!getUrlRes.ok) {
    const err = await getUrlRes.text();
    throw new Error(`Failed to get B2 upload URL (${getUrlRes.status}): ${err}`);
  }

  const uploadTarget = await getUrlRes.json();

  // 2. Compute SHA-256 hash for Evidence Passport integrity
  const sha256Hash = crypto.createHash('sha256').update(fileBuffer).digest('hex');

  // 3. Upload File
  const uploadRes = await fetch(uploadTarget.uploadUrl, {
    method: 'POST',
    headers: {
      'Authorization': uploadTarget.authorizationToken,
      'X-Bz-File-Name': encodeURIComponent(fileName),
      'Content-Type': mimeType,
      'Content-Length': fileBuffer.length,
      'X-Bz-Content-Sha1': 'do_not_verify', // B2 expects SHA1 or do_not_verify
      'X-Bz-Info-sha256': sha256Hash,
    },
    body: fileBuffer,
  });

  if (!uploadRes.ok) {
    const err = await uploadRes.text();
    throw new Error(`B2 File Upload Failed (${uploadRes.status}): ${err}`);
  }

  const uploadedData = await uploadRes.json();

  return {
    fileId: uploadedData.fileId,
    fileName: uploadedData.fileName,
    contentLength: uploadedData.contentLength,
    sha256: sha256Hash,
    downloadUrl: `${auth.downloadUrl}/file/${auth.bucketName}/${uploadedData.fileName}`,
    uploadedAt: new Date().toISOString(),
  };
}

/**
 * List files in the evidence vault bucket
 */
async function listEvidenceFiles(prefix = '', maxCount = 100) {
  const auth = await getB2Auth();

  const res = await fetch(`${auth.apiUrl}/b2api/v3/b2_list_file_names`, {
    method: 'POST',
    headers: {
      'Authorization': auth.authorizationToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      bucketId: auth.bucketId,
      maxFileCount: maxCount,
      prefix,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`B2 List Files Failed (${res.status}): ${err}`);
  }

  const data = await res.json();
  return data.files.map(f => ({
    fileId: f.fileId,
    fileName: f.fileName,
    contentLength: f.contentLength,
    uploadTimestamp: f.uploadTimestamp,
    downloadUrl: `${auth.downloadUrl}/file/${auth.bucketName}/${f.fileName}`,
  }));
}

module.exports = {
  getB2Auth,
  uploadEvidence,
  listEvidenceFiles,
};
