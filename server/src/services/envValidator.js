/**
 * AccreditIQ — Boot-Time Environment Validation
 * 
 * Validates operational configurations:
 * - JWT encryption keys / secrets
 * - Neon database connection strings
 * - AI Gateway provider keys (optional warnings)
 * - Object storage driver configuration
 */

'use strict';

function validateEnv() {
  const issues = [];
  const warnings = [];

  // 1. Port
  const port = process.env.PORT || 3001;
  if (isNaN(Number(port))) {
    issues.push(`Invalid PORT configuration: "${process.env.PORT}". Must be a number.`);
  }

  // 2. JWT Configuration
  const jwtSecret = process.env.JWT_SECRET || process.env.ACCESS_TOKEN_SECRET;
  if (!jwtSecret && !process.env.ED25519_PRIVATE_KEY) {
    warnings.push('No JWT_SECRET or ED25519_PRIVATE_KEY specified; falling back to ephemeral session secret.');
  }

  // 3. Databases
  const coreUrl = process.env.DATABASE_URL_CORE || process.env.DATABASE_URL;
  if (!coreUrl) {
    warnings.push('DATABASE_URL_CORE is missing; core queries may fail in production.');
  }

  // 4. Object Store Provider
  const storageProvider = process.env.OBJECT_STORE_PROVIDER || 'local';
  if (!['local', 's3', 'b2', 'supabase'].includes(storageProvider.toLowerCase())) {
    issues.push(`Unknown OBJECT_STORE_PROVIDER: "${storageProvider}". Supported: local, s3, b2, supabase.`);
  }

  // 5. AI Keys (Graceful operational mode)
  const hasMistral = !!(process.env.MISTRAL_KEY_M1 || process.env.MISTRAL_KEY_M2 || process.env.MISTRAL_KEY_M3 || process.env.MISTRAL_API_KEY);
  const hasGroq = !!(process.env.GROQ_KEY_G1 || process.env.GROQ_KEY_G2 || process.env.GROQ_KEY_G3 || process.env.GROQ_API_KEY);

  if (!hasMistral && !hasGroq) {
    warnings.push('No Mistral or Groq AI keys configured; AI features will operate in rule-based baseline mode.');
  }

  if (warnings.length > 0) {
    console.log('⚠️ Environment Warnings:');
    warnings.forEach((w) => console.log(`   - ${w}`));
  }

  if (issues.length > 0) {
    console.error('❌ Critical Environment Errors:');
    issues.forEach((i) => console.error(`   - ${i}`));
    throw new Error(`Environment validation failed with ${issues.length} critical errors.`);
  }

  return {
    valid: true,
    port: Number(port),
    storageProvider,
    hasMistral,
    hasGroq,
    warningsCount: warnings.length,
  };
}

module.exports = { validateEnv };
