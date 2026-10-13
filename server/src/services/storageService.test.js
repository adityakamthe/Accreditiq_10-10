/**
 * Verification Test for Backblaze B2 Evidence Vault
 */

const { uploadEvidence, listEvidenceFiles, getB2Auth } = require('./storageService');

async function testStorage() {
  console.log('\n🗄️ Testing Backblaze B2 Evidence Vault Storage...\n');

  try {
    const auth = await getB2Auth();
    console.log(`✅ Authenticated with Bucket: "${auth.bucketName}" (ID: ${auth.bucketId})`);

    const testBuffer = Buffer.from('AccreditIQ Evidence Vault Integrity Test - ' + new Date().toISOString());
    const testFileName = `test-artifacts/vault-test-${Date.now()}.txt`;

    console.log(`Uploading test artifact: ${testFileName}...`);
    const uploadRes = await uploadEvidence(testBuffer, testFileName, 'text/plain');
    console.log('✅ Upload Successful!');
    console.log(`   File ID: ${uploadRes.fileId}`);
    console.log(`   SHA-256 Hash: ${uploadRes.sha256}`);
    console.log(`   Download URL: ${uploadRes.downloadUrl}`);

    console.log('\nListing files in bucket...');
    const files = await listEvidenceFiles('test-artifacts/', 5);
    console.log(`✅ Found ${files.length} file(s) in "test-artifacts/":`);
    files.forEach(f => console.log(`   - ${f.fileName} (${f.contentLength} bytes)`));

    console.log('\n🎉 BACKBLAZE B2 EVIDENCE VAULT VERIFIED 100% OPERATIONAL!\n');
  } catch (err) {
    console.error('❌ Storage Test Failed:', err.message);
  }
}

testStorage();
