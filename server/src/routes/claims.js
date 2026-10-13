'use strict';
const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const { executeTask } = require('../services/aiGateway');

// ── POST /api/claims/verify ─────────────────────────────────────────────────
router.post('/verify', async (req, res) => {
  const { claimText, evidenceText, evidenceFileId } = req.body;

  if (!claimText || !evidenceText) {
    return res.status(400).json({ success: false, error: 'Both claimText and evidenceText are required' });
  }

  const prompt = `You are a strict NBA Accreditation NLI (Natural Language Inference) Entailment Verifier.
Evaluate whether the Hypothesis (institutional claim) is directly supported by the Premise (official audit evidence text).

Premise (Evidence):
"""
${evidenceText.substring(0, 4000)}
"""

Hypothesis (Claim):
"""
${claimText}
"""

Classify the relationship into one of three strict categories:
- "ENTAILMENT": The claim is directly, factually supported by the evidence with no assumption.
- "CONTRADICTION": The claim contradicts the factual data or numbers in the evidence.
- "NEUTRAL": The evidence neither confirms nor contradicts the claim (unsupported assertion).

Respond in STRICT JSON with this exact structure:
{
  "verdict": "ENTAILMENT",
  "confidence": 0.95,
  "explanation": "Brief 1-sentence rationale citing specific values.",
  "evidenceExcerpt": "The exact sentence or phrase from the premise that proves or disproves the claim."
}
Output pure JSON with no markdown wrapping.`;

  try {
    const aiResult = await executeTask('nli_claim_verify', [
      { role: 'user', content: prompt }
    ], { temperature: 0.0 });

    let jsonStr = aiResult.content.trim();
    if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/^```(json)?\n?/, '').replace(/\n?```$/, '');
    }

    const parsed = JSON.parse(jsonStr);

    // Persist into aiq_ai.claim_verifications
    try {
      await pool.ai.query(`
        INSERT INTO claim_verifications (ai_run_id, claim_text, evidence_file_id, verdict, confidence)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT DO NOTHING;
      `, [aiResult.run?.ai_run_id || null, claimText, evidenceFileId || null, parsed.verdict, parsed.confidence]);
    } catch (dbErr) {
      console.warn('Could not persist claim verification to DB:', dbErr.message);
    }

    res.json({
      success: true,
      data: parsed,
      ai_run: aiResult.run,
    });
  } catch (err) {
    console.error('Claim verification error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── POST /api/claims/verify-narrative ───────────────────────────────────────
// Extracts statements from an entire narrative block and tests entailment
router.post('/verify-narrative', async (req, res) => {
  const { narrativeText, criterionId } = req.body;

  if (!narrativeText) {
    return res.status(400).json({ success: false, error: 'narrativeText is required' });
  }

  // 1. Fetch relevant evidence text chunks from aiq_evidence for this criterion
  let evidenceContext = '';
  try {
    const evRes = await pool.evidence.query(`
      SELECT kc.content
      FROM knowledge_chunks kc
      JOIN evidence_links el ON el.evidence_file_id = kc.evidence_file_id
      WHERE el.criterion_id = $1
      LIMIT 6;
    `, [criterionId || 'C1']);

    evidenceContext = evRes.rows.map(r => r.content).join('\n---\n');
  } catch (e) {
    console.warn('Could not fetch evidence chunks:', e.message);
  }

  if (!evidenceContext) {
    evidenceContext = 'No institutional evidence repository documents uploaded for this criterion.';
  }

  const prompt = `You are a strict NBA Accreditation NLI Claim Verifier.
Extract 3 to 5 key factual assertions (numbers, ratios, dates, student counts, achievements) from the provided SAR narrative.
For each claim, verify its entailment status against the institutional evidence context.

Evidence Context:
"""
${evidenceContext.substring(0, 3000)}
"""

SAR Narrative:
"""
${narrativeText.substring(0, 3000)}
"""

Verdict Categories:
- "ENTAILMENT": Backed by evidence context.
- "CONTRADICTION": Factually in conflict with evidence numbers.
- "NEUTRAL": Unsupported claim (evidence does not mention or confirm).

Return a STRICT JSON object:
{
  "summary": {
    "totalClaims": 4,
    "entailedCount": 3,
    "unverifiedCount": 1,
    "contradictionCount": 0,
    "verificationScorePct": 75
  },
  "claims": [
    {
      "claim": "The student faculty ratio is 15:1.",
      "verdict": "ENTAILMENT",
      "confidence": 0.98,
      "sourceExcerpt": "maintains Student-Faculty Ratio of 15:1"
    }
  ]
}
Output pure JSON with no markdown wrapping.`;

  try {
    const aiResult = await executeTask('nli_claim_verify', [
      { role: 'user', content: prompt }
    ], { temperature: 0.1 });

    let jsonStr = aiResult.content.trim();
    if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/^```(json)?\n?/, '').replace(/\n?```$/, '');
    }

    const parsed = JSON.parse(jsonStr);
    res.json({
      success: true,
      data: parsed,
      ai_run: aiResult.run,
    });
  } catch (err) {
    console.error('Narrative verification error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
