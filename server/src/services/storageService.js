/**
 * AccreditIQ — Evidence Vault Dual Storage Driver (UP-4)
 * 
 * Supports:
 * 1. Backblaze B2 / S3 Object Storage (when configured)
 * 2. Transparent Local Vault Fallback (uploads/vault/<sha256>_<fileName>)
 * 
 * Guarantees:
 * - Zero crashes on missing or invalid cloud credentials
 * - Strict SHA-256 cryptographic hashing for tamper verification
 * - Local streaming download route support
 */

'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const LOCAL_VAULT_DIR = path.resolve(__dirname, '../../../uploads/vault');
if (!fs.existsSync(LOCAL_VAULT_DIR)) {
  fs.mkdirSync(LOCAL_VAULT_DIR, { recursive: true });
}

let cachedAuth = null;
let tokenExpiresAt = 0;

/**
 * Checks if remote object store credentials are present in env
 */
function hasRemoteStoreConfig() {
  const keyId = process.env.OBJECT_STORE_ACCESS_KEY_ID;
  const appKey = process.env.OBJECT_STORE_SECRET_ACCESS_KEY;
  return Boolean(keyId && appKey && keyId.trim() !== '' && appKey.trim() !== '');
}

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

  tokenExpiresAt = now + 23 * 60 * 60 * 1000;
  return cachedAuth;
}

/**
 * Upload an evidence file buffer with dual storage driver:
 * Tries B2 if configured; falls back seamlessly to local vault directory.
 */
async function uploadEvidence(fileBuffer, fileName, mimeType = 'application/octet-stream') {
  // 1. Compute SHA-256 hash first (cryptographic anchor)
  const sha256Hash = crypto.createHash('sha256').update(fileBuffer).digest('hex');
  const safeBaseName = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_');

  // 2. Try remote B2 upload if configured
  if (hasRemoteStoreConfig()) {
    try {
      const auth = await getB2Auth();
      const getUrlRes = await fetch(`${auth.apiUrl}/b2api/v3/b2_get_upload_url?bucketId=${auth.bucketId}`, {
        headers: { 'Authorization': auth.authorizationToken },
      });

      if (getUrlRes.ok) {
        const uploadTarget = await getUrlRes.json();
        const uploadRes = await fetch(uploadTarget.uploadUrl, {
          method: 'POST',
          headers: {
            'Authorization': uploadTarget.authorizationToken,
            'X-Bz-File-Name': encodeURIComponent(fileName),
            'Content-Type': mimeType,
            'Content-Length': fileBuffer.length,
            'X-Bz-Content-Sha1': 'do_not_verify',
            'X-Bz-Info-sha256': sha256Hash,
          },
          body: fileBuffer,
        });

        if (uploadRes.ok) {
          const uploadedData = await uploadRes.json();
          return {
            fileId: uploadedData.fileId,
            fileName: uploadedData.fileName,
            contentLength: uploadedData.contentLength,
            sha256: sha256Hash,
            downloadUrl: `${auth.downloadUrl}/file/${auth.bucketName}/${uploadedData.fileName}`,
            storageProvider: 'b2_remote',
            localPath: null,
            uploadedAt: new Date().toISOString(),
          };
        }
      }
    } catch (remoteErr) {
      console.warn(`[Vault] Remote B2 upload failed (${remoteErr.message}); falling back to local vault.`);
    }
  }

  // 3. Transparent Local File Vault Fallback
  const localFileName = `${sha256Hash}_${safeBaseName}`;
  const localFilePath = path.join(LOCAL_VAULT_DIR, localFileName);
  fs.writeFileSync(localFilePath, fileBuffer);

  return {
    fileId: `local_${sha256Hash.substring(0, 16)}`,
    fileName: safeBaseName,
    contentLength: fileBuffer.length,
    sha256: sha256Hash,
    downloadUrl: `/api/vault/download/${sha256Hash}`,
    storageProvider: 'local_vault',
    localPath: localFilePath,
    uploadedAt: new Date().toISOString(),
  };
}

/**
 * List files from evidence vault
 */
async function listEvidenceFiles(prefix = '', maxCount = 100) {
  if (hasRemoteStoreConfig()) {
    try {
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

      if (res.ok) {
        const data = await res.json();
        return data.files.map(f => ({
          fileId: f.fileId,
          fileName: f.fileName,
          contentLength: f.contentLength,
          uploadTimestamp: f.uploadTimestamp,
          downloadUrl: `${auth.downloadUrl}/file/${auth.bucketName}/${f.fileName}`,
          provider: 'b2_remote',
        }));
      }
    } catch {}
  }

  // Fallback to local files
  if (fs.existsSync(LOCAL_VAULT_DIR)) {
    const files = fs.readdirSync(LOCAL_VAULT_DIR);
    return files.slice(0, maxCount).map(f => {
      const stat = fs.statSync(path.join(LOCAL_VAULT_DIR, f));
      const sha256 = f.split('_')[0] || '';
      return {
        fileId: `local_${sha256.substring(0, 16)}`,
        fileName: f.substring(sha256.length + 1) || f,
        contentLength: stat.size,
        uploadTimestamp: stat.mtimeMs,
        downloadUrl: `/api/vault/download/${sha256}`,
        provider: 'local_vault',
      };
    });
  }

  return [];
}

/**
 * Find local file by SHA-256 hash
 */
function getLocalFilePath(sha256) {
  if (!fs.existsSync(LOCAL_VAULT_DIR)) return null;
  const files = fs.readdirSync(LOCAL_VAULT_DIR);
  const found = files.find(f => f.startsWith(sha256));
  return found ? path.join(LOCAL_VAULT_DIR, found) : null;
}

module.exports = {
  getB2Auth,
  uploadEvidence,
  listEvidenceFiles,
  getLocalFilePath,
  LOCAL_VAULT_DIR,
};
