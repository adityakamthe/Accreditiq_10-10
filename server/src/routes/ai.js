'use strict';
const https = require('https');
const path  = require('path');
const fs    = require('fs');
const { executeTask, generateEmbeddings } = require('../services/aiGateway');
require('dotenv').config();

const MISTRAL_API_KEY = process.env.MISTRAL_KEY_M2 || process.env.MISTRAL_KEY_M1;

const SYSTEM_PROMPT = `You are a strict, expert National Board of Accreditation (NBA) Auditor and SAR Narrative Architect for GAPC V4.0 (Tier-II Undergraduate Engineering Programs).

CRITERIA STRUCTURE (Total: 1000 marks, Tier-II UG Engineering GAPC V4.0):
  C1: Vision, Mission and Program Educational Objectives (60 marks)
  C2: Program Curriculum and Teaching-Learning Processes (120 marks)
  C3: Course Outcomes and Program Outcomes (120 marks)
  C4: Students' Performance (150 marks)
  C5: Faculty Information and Contributions (200 marks)
  C6: Facilities and Technical Support (80 marks)
  C7: Continuous Improvement (50 marks)
  C8: First Year Academics (50 marks)
  C9: Student Support Systems (50 marks)
  C10: Governance, Institutional Support and Financial Resources (120 marks)

DIRECTIVES:
1. Every claim must cite specific evidence IDs or records.
2. Calculations and marks must be deterministic.
3. Keep tone professional, authoritative, and strictly compliant with official NBA Tier-II UG guidelines.`;

// ── Streaming Chat Handler ────────────────────────────────────
async function chatHandler(req, res) {
  const { message, history = [], fileContents = [] } = req.body;
  if (!message && (!fileContents || !fileContents.length)) {
    return res.status(400).json({ error: 'Message required' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.flushHeaders();

  try {
    let fileContext = '';
    if (fileContents.length) {
      fileContext = '\n\n---\n📎 **UPLOADED INSTITUTIONAL DOCUMENTS:**\n' +
        fileContents.map(f => `**File: ${f.name}** (${f.type})\n\`\`\`\n${f.content}\n\`\`\``).join('\n\n');
    }

    const userContent = (message || 'Analyze the uploaded files against NBA GAPC V4.0 requirements.') + fileContext;
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...history.slice(-8).map(m => ({ role: m.role, content: m.content })),
      { role: 'user', content: userContent },
    ];

    // Stream via Mistral API or fallback
    const apiKey = MISTRAL_API_KEY || process.env.MISTRAL_KEY_M1;
    const postData = JSON.stringify({
      model: 'ministral-8b-latest',
      messages,
      max_tokens: 3000,
      temperature: 0.2,
      stream: true,
    });

    const sReq = https.request({
      hostname: 'api.mistral.ai',
      path: '/v1/chat/completions',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'Accept': 'text/event-stream',
        'Content-Length': Buffer.byteLength(postData),
      },
    }, (sRes) => {
      let buf = '';
      sRes.on('data', chunk => {
        buf += chunk.toString();
        const lines = buf.split('\n');
        buf = lines.pop();
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const raw = line.slice(6).trim();
            if (raw === '[DONE]') continue;
            try {
              const d = JSON.parse(raw);
              const text = d.choices?.[0]?.delta?.content;
              if (text) {
                res.write(`data: ${JSON.stringify({ text })}\n\n`);
              }
            } catch {}
          }
        }
      });
      sRes.on('end', () => {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      });
    });

    sReq.on('error', (err) => {
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    });

    sReq.write(postData);
    sReq.end();
  } catch (err) {
    console.error('Chat error:', err.message);
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
}

// ── POST /api/upload ──────────────────────────────────────────
async function uploadHandler(req, res) {
  try {
    if (!req.files || !req.files.length) {
      return res.status(400).json({ error: 'No files uploaded' });
    }
    const results = req.files.map(file => {
      let content = '';
      try { content = fs.readFileSync(file.path, 'utf-8').substring(0, 50000); } catch {}
      return { name: file.originalname, type: file.mimetype, size: file.size, content };
    });
    res.json({ success: true, files: results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// ── GET /api/health ───────────────────────────────────────────
function healthHandler(req, res) {
  res.json({
    status: 'ok',
    service: 'AccreditIQ AI Service',
    mistral: !!process.env.MISTRAL_KEY_M2,
    groq: !!process.env.GROQ_KEY_G3,
    version: '2.0.0',
  });
}

// ── POST /api/copo-map (Grounded Mapping Studio) ──────────────
async function mapCOPOHandler(req, res) {
  const { cos = [] } = req.body;
  if (!cos.length) return res.status(400).json({ error: 'No COs provided' });

  const prompt = `You are an expert NBA Evaluator. Generate a rigorous CO-PO articulation matrix for these Course Outcomes against NBA Tier-II Program Outcomes (PO1 to PO12).

Correlation Levels:
0 = No correlation
1 = Slight (Low) correlation
2 = Moderate (Medium) correlation
3 = Substantial (High) correlation

Input COs:
${cos.map((co, i) => `CO${i+1}: ${co}`).join('\n')}

Return a strict JSON object with a single "matrix" key:
{
  "matrix": [
    {
      "co": "CO1",
      "mappings": {
        "PO1": { "score": 3, "justification": "Applies fundamental mathematical principles" },
        "PO2": { "score": 2, "justification": "Analyzes circuit problems" }
      }
    }
  ]
}
Output pure JSON.`;

  try {
    const aiResult = await executeTask('copo_justify', [
      { role: 'user', content: prompt }
    ], { temperature: 0.1 });

    let jsonStr = aiResult.content.trim();
    // Strip markdown code fences if wrapped
    if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/^```(json)?\n?/, '').replace(/\n?```$/, '');
    }

    const data = JSON.parse(jsonStr);
    return res.json({
      success: true,
      data,
      run: aiResult.run,
    });
  } catch (err) {
    console.error('CO-PO mapping error:', err.message);
    res.status(500).json({ error: 'Failed to generate mapping: ' + err.message });
  }
}

// ── POST /api/ai/bilingual-draft (SAR-10) ──────────────────────
const { draftFromRegionalText } = require('../services/bilingualDraftingService');

async function bilingualDraftHandler(req, res) {
  try {
    const {
      text,
      regionalText,
      language,
      sourceLanguage,
      criterionId,
      subcriterionCode,
    } = req.body;
    const rawText = text || regionalText;
    if (!rawText || !String(rawText).trim()) {
      return res.status(400).json({ success: false, error: 'Text input is required' });
    }
    const lang = language || sourceLanguage;
    const result = await draftFromRegionalText(rawText, lang, { criterionId, subcriterionCode });

    const detectedKeyMetrics = [
      ...(result.extractedEntities?.quantities || []).map((q) => `Metric Quantity: ${q}`),
      ...(result.extractedEntities?.collaborators || []).map((c) => `Partner: ${c}`),
    ];

    res.json({
      success: true,
      ...result,
      data: {
        formalEnglishDraft: result.formalEnglishDraft,
        detectedKeyMetrics,
        reviewPointers: result.compliancePointers,
      },
    });
  } catch (err) {
    console.error('Bilingual draft error:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
}

const express = require('express');
const router = express.Router();
router.post('/chat', chatHandler);
router.post('/upload', uploadHandler);
router.get('/health', healthHandler);
router.post('/copo-map', mapCOPOHandler);
router.post('/bilingual-draft', bilingualDraftHandler);

router.chatHandler = chatHandler;
router.uploadHandler = uploadHandler;
router.healthHandler = healthHandler;
router.mapCOPOHandler = mapCOPOHandler;
router.bilingualDraftHandler = bilingualDraftHandler;

module.exports = router;
