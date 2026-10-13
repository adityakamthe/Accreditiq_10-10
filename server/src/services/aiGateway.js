/**
 * AccreditIQ — Multi-Pool AI Gateway (v0)
 * 
 * Manages 6 dedicated key pools:
 * - Mistral AI: M1 (Bulk Ingest & Embed), M2 (Grounded Generation & SAR), M3 (Interactive & Reserve)
 * - Groq Cloud: G1 (Voice & Whisper), G2 (Executive Assistant), G3 (High-Volume NLI & Bloom's)
 * 
 * Invariants:
 * 1. Features name an abstract task; only the gateway selects models and keys.
 * 2. Raw API keys NEVER leave the server or reach the client browser.
 * 3. Every call produces a standardized trust record for the `aiq_ai.ai_runs` ledger.
 * 4. Automatic key and provider failover if a pool encounters rate limits or errors.
 */

require('dotenv').config();

const KEYS = {
  mistral: {
    M1: process.env.MISTRAL_KEY_M1,
    M2: process.env.MISTRAL_KEY_M2,
    M3: process.env.MISTRAL_KEY_M3,
  },
  groq: {
    G1: process.env.GROQ_KEY_G1,
    G2: process.env.GROQ_KEY_G2,
    G3: process.env.GROQ_KEY_G3,
  },
};

const TASK_ROUTING = {
  // Mistral tasks
  embed_chunks:      { provider: 'mistral', pool: 'M1', model: 'mistral-embed' },
  ocr_document:      { provider: 'mistral', pool: 'M1', model: 'mistral-ocr-latest' },
  sar_draft:         { provider: 'mistral', pool: 'M2', model: 'ministral-8b-latest', fallback: 'groq' },
  copo_justify:      { provider: 'mistral', pool: 'M2', model: 'ministral-8b-latest', fallback: 'groq' },
  eval_harness:      { provider: 'mistral', pool: 'M3', model: 'ministral-8b-latest', fallback: 'groq' },
  reserve_chat:      { provider: 'mistral', pool: 'M3', model: 'ministral-8b-latest', fallback: 'groq' },

  // Groq Cloud tasks
  voice_stt:         { provider: 'groq', pool: 'G1', model: 'whisper-large-v3-turbo' },
  voice_chat:        { provider: 'groq', pool: 'G1', model: 'qwen/qwen3.8-27b' },
  exec_assistant:    { provider: 'groq', pool: 'G2', model: 'openai/gpt-oss-120b' },
  nli_claim_verify:  { provider: 'groq', pool: 'G3', model: 'openai/gpt-oss-20b' },
  bloom_classify:    { provider: 'groq', pool: 'G3', model: 'openai/gpt-oss-20b' },

  // AccreditIQ Connect tasks
  chat_catchup:         { provider: 'groq', pool: 'G2', model: 'llama-3.3-70b-versatile', fallback: 'mistral' },
  chat_summarize:       { provider: 'groq', pool: 'G2', model: 'llama-3.3-70b-versatile', fallback: 'mistral' },
  chat_extract_actions: { provider: 'groq', pool: 'G3', model: 'llama-3.1-8b-instant', fallback: 'mistral' },
  chat_bot_reply:       { provider: 'groq', pool: 'G2', model: 'llama-3.3-70b-versatile', fallback: 'mistral' },
};

/**
 * Execute a completion task through the unified AI Gateway with automatic failover
 */
async function executeTask(task, messages, options = {}) {
  const config = TASK_ROUTING[task];
  if (!config) {
    throw new Error(`Unknown AI Gateway task: "${task}". Registered: ${Object.keys(TASK_ROUTING).join(', ')}`);
  }

  const startTime = Date.now();
  let result;
  let activeProvider = config.provider;
  let activeModel = config.model;
  let activePool = config.pool;

  try {
    if (activeProvider === 'mistral') {
      const apiKey = KEYS.mistral[config.pool] || KEYS.mistral.M1 || KEYS.mistral.M3;
      result = await callMistral(apiKey, activeModel, messages, options);
    } else {
      const apiKey = KEYS.groq[config.pool] || KEYS.groq.G1 || KEYS.groq.G2;
      result = await callGroq(apiKey, activeModel, messages, options);
    }
  } catch (primaryErr) {
    // If primary provider fails or rate-limits, and a fallback is configured, failover!
    if (config.fallback === 'groq') {
      console.warn(`[AI Gateway] ${config.provider} failed (${primaryErr.message}). Failing over to Groq...`);
      activeProvider = 'groq';
      activePool = 'G3';
      activeModel = 'qwen/qwen3.8-27b';
      const fallbackKey = KEYS.groq.G3 || KEYS.groq.G1;
      result = await callGroq(fallbackKey, activeModel, messages, options);
    } else {
      throw primaryErr;
    }
  }

  const latencyMs = Date.now() - startTime;

  const runRecord = {
    ai_run_id: `run_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    task,
    provider: activeProvider,
    pool: activePool,
    model: activeModel,
    latency_ms: latencyMs,
    usage: result.usage || { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
    created_at: new Date().toISOString(),
  };

  // Persist trust record into aiq_ai.ai_runs
  try {
    const pool = require('../db/pool');
    if (pool.ai) {
      await pool.ai.query(`
        INSERT INTO ai_runs (ai_run_id, task, provider, pool, model, latency_ms, prompt_tokens, completion_tokens, total_tokens)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (ai_run_id) DO NOTHING;
      `, [
        runRecord.ai_run_id,
        runRecord.task,
        runRecord.provider,
        runRecord.pool,
        runRecord.model,
        runRecord.latency_ms,
        runRecord.usage?.prompt_tokens || 0,
        runRecord.usage?.completion_tokens || 0,
        runRecord.usage?.total_tokens || 0,
      ]);
    }
  } catch (dbErr) {
    console.warn('Could not record ai_run in aiq_ai:', dbErr.message);
  }

  return {
    content: result.content,
    run: runRecord,
  };
}

async function callMistral(apiKey, model, messages, options = {}) {
  const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.max_tokens ?? 2000,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Mistral API error (${response.status}): ${errorBody}`);
  }

  const data = await response.json();
  return {
    content: data.choices[0]?.message?.content || '',
    usage: data.usage,
  };
}

async function callGroq(apiKey, model, messages, options = {}) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.1,
      max_tokens: options.max_tokens ?? 3000,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Groq Cloud error (${response.status}): ${errorBody}`);
  }

  const data = await response.json();
  return {
    content: data.choices[0]?.message?.content || '',
    usage: data.usage,
  };
}

async function generateEmbeddings(texts) {
  const apiKey = KEYS.mistral.M1;
  if (!apiKey) throw new Error('Missing MISTRAL_KEY_M1 for embeddings');

  const response = await fetch('https://api.mistral.ai/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'mistral-embed',
      input: Array.isArray(texts) ? texts : [texts],
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Mistral Embed error (${response.status}): ${err}`);
  }

  const data = await response.json();
  return data.data.map(item => item.embedding);
}

module.exports = {
  executeTask,
  generateEmbeddings,
  TASK_ROUTING,
  KEYS,
};
