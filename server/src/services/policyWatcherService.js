/**
 * AccreditIQ — Phase 4 Automated Accreditation Policy Watcher
 *
 * Scans regulatory announcement pages/RSS feeds (NBA, NAAC, NIRF, AICTE) or
 * ad-hoc circular text, extracts structured policy notices, deduplicates by SHA-256,
 * classifies impacted NBA criteria (C1-C10), synthesizes pack_diff advisories,
 * and persists updates to aiq_ops.policy_updates.
 */

'use strict';

const crypto = require('crypto');
const pool = require('../db/pool');

const DEFAULT_REGULATORY_FEEDS = [
  { sourceName: 'NBA Notices', url: 'https://www.nbaind.org/NewsEvents' },
  { sourceName: 'NAAC Notifications', url: 'https://naac.gov.in/index.php/en/announcements' },
  { sourceName: 'NIRF Announcements', url: 'https://www.nirfindia.org/Home' },
  { sourceName: 'AICTE Circulars', url: 'https://www.aicte-india.org/bulletins' },
];

const CRITERION_KEYWORDS = [
  { criterion: 'C1', regex: /\b(vision|mission|peo|program educational objective|pac|dab)\b/i, action: 'Re-verify Vision/Mission dissemination & PEO consistency table (C1).' },
  { criterion: 'C2', regex: /\b(curriculum|syllabus|pedagogy|teaching-learning|ict|project rubric)\b/i, action: 'Audit curriculum gap compliance & project evaluation rubrics (C2).' },
  { criterion: 'C3', regex: /\b(co-po|attainment|assessment|course outcome|program outcome|bloom|indirect survey)\b/i, action: 'Recalculate direct+indirect CO-PO attainment targets against updated norm (C3).' },
  { criterion: 'C4', regex: /\b(placement|internship|enrolment|progression|median salary|higher studies)\b/i, action: 'Update placement payroll proofs & 3-year progression ledgers (C4).' },
  { criterion: 'C5', regex: /\b(faculty|cadre|sfr|fsr|faculty-student|phd|qualification|retention)\b/i, action: 'Recompute Faculty-Student Ratio (FSR) and cadre compliance matrix (C5).' },
  { criterion: 'C6', regex: /\b(laboratory|lab|facility|maintenance|calibration|equipment|safety)\b/i, action: 'Verify laboratory maintenance logs and equipment readiness certificates (C6).' },
  { criterion: 'C7', regex: /\b(cqi|continuous improvement|atr|action taken|audit|deficiency)\b/i, action: 'Log corrective actions and attainment deltas in Criterion 7 ATR register (C7).' },
  { criterion: 'C8', regex: /\b(first year|fe|freshman|induction)\b/i, action: 'Update First Year engineering SFR & attainment compliance (C8).' },
  { criterion: 'C9', regex: /\b(mentoring|scholarship|grievance|hostel|governance|student support)\b/i, action: 'Update mentoring & grievance redressal records under Criterion 9 (C9).' },
  { criterion: 'C10', regex: /\b(budget|finance|transparency|disclosure|mandatory disclosure|audit statement)\b/i, action: 'Refresh audited financial disclosure & utilization ledger (C10).' },
];

const RELEVANCE_REGEX = /(nba|naac|nirf|aicte|gapc|ssr|sar|accreditation|circular|notification|guideline|manual|ratio|attainment|faculty|outcome|criterion|criteria)/i;

function decodeHtmlEntities(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyAffectedCriteria(text = '') {
  const matched = [];
  const recommendedActions = [];
  for (const rule of CRITERION_KEYWORDS) {
    if (rule.regex.test(text)) {
      matched.push(rule.criterion);
      recommendedActions.push(rule.action);
    }
  }
  if (matched.length === 0) {
    matched.push('C10');
    recommendedActions.push('Review general institutional compliance & mandatory disclosure impact (C10).');
  }
  return { affectedCriteria: matched, recommendedActions };
}

function computeCircularHash(sourceName, title, sourceUrl = '') {
  return crypto
    .createHash('sha256')
    .update(`${sourceName}|${String(title).trim().toLowerCase()}|${String(sourceUrl).trim()}`)
    .digest('hex');
}

function analyzePolicyCircularText({ title, summary = '', bodyText = '', sourceName = 'Manual Advisory', sourceUrl = '' }) {
  if (!title || String(title).trim().length < 4) {
    throw new Error('Circular title is required for policy analysis.');
  }
  const combined = `${title} ${summary} ${bodyText}`;
  const { affectedCriteria, recommendedActions } = classifyAffectedCriteria(combined);
  const contentHash = computeCircularHash(sourceName, title, sourceUrl);

  return {
    source_name: sourceName,
    source_url: sourceUrl || null,
    title: String(title).trim(),
    summary: String(summary || bodyText || title).trim().slice(0, 1000),
    affected_criteria: affectedCriteria,
    content_hash: contentHash,
    pack_diff: {
      impactedCriteriaCount: affectedCriteria.length,
      severity: affectedCriteria.includes('C3') || affectedCriteria.includes('C5') ? 'HIGH' : 'MEDIUM',
      recommendedActions,
      analyzedAt: new Date().toISOString(),
    },
    status: 'NEW',
  };
}

function extractCircularsFromHtml(html = '', sourceName = 'Regulatory Feed', baseUrl = '') {
  const discovered = [];
  const seenHashes = new Set();

  // Match HTML anchors <a href="...">Title</a>
  const anchorRegex = /<a\s+[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchorRegex.exec(html)) !== null) {
    const rawHref = match[1];
    const cleanTitle = decodeHtmlEntities(match[2]);
    if (cleanTitle.length < 12) continue;
    const isPdfOrNotice = /\.(pdf|docx?)($|\?)|circular|notice|notification|guideline/i.test(rawHref);
    if (!RELEVANCE_REGEX.test(cleanTitle) && !isPdfOrNotice) continue;

    let resolvedUrl = rawHref;
    try {
      if (baseUrl) resolvedUrl = new URL(rawHref, baseUrl).toString();
    } catch {
      resolvedUrl = rawHref;
    }

    const analysis = analyzePolicyCircularText({
      title: cleanTitle,
      summary: `Detected on ${sourceName}`,
      sourceName,
      sourceUrl: resolvedUrl,
    });
    if (!seenHashes.has(analysis.content_hash)) {
      seenHashes.add(analysis.content_hash);
      discovered.push(analysis);
    }
  }

  // Also support RSS <item><title>...</title><link>...</link></item>
  const rssRegex = /<item>[\s\S]*?<title>([\s\S]*?)<\/title>[\s\S]*?(?:<link>([\s\S]*?)<\/link>)?[\s\S]*?<\/item>/gi;
  while ((match = rssRegex.exec(html)) !== null) {
    const cleanTitle = decodeHtmlEntities(match[1]);
    const cleanLink = decodeHtmlEntities(match[2] || baseUrl);
    if (cleanTitle.length < 10) continue;
    const analysis = analyzePolicyCircularText({
      title: cleanTitle,
      summary: `RSS item from ${sourceName}`,
      sourceName,
      sourceUrl: cleanLink,
    });
    if (!seenHashes.has(analysis.content_hash)) {
      seenHashes.add(analysis.content_hash);
      discovered.push(analysis);
    }
  }

  return discovered;
}

async function defaultHttpFetcher(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'AccreditIQ-PolicyWatcher/1.0' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function persistPolicyUpdate(update, tenantId = null) {
  const opsPool = pool.ops || pool.core;
  if (!opsPool) return { ...update, persisted: false };

  const { rows } = await opsPool.query(
    `
    INSERT INTO policy_updates (
      tenant_id, source_name, source_url, title, summary, affected_criteria, content_hash, pack_diff, status
    )
    VALUES ($1::uuid, $2, $3, $4, $5, $6::jsonb, $7, $8::jsonb, $9)
    ON CONFLICT (content_hash) DO UPDATE SET
      affected_criteria = EXCLUDED.affected_criteria,
      pack_diff = EXCLUDED.pack_diff
    RETURNING *;
    `,
    [
      tenantId || null,
      update.source_name,
      update.source_url,
      update.title,
      update.summary,
      JSON.stringify(update.affected_criteria),
      update.content_hash,
      JSON.stringify(update.pack_diff || {}),
      update.status || 'NEW',
    ],
  );
  return rows[0] ? { ...rows[0], persisted: true } : update;
}

async function scanPolicyFeeds({ feeds = DEFAULT_REGULATORY_FEEDS, fetcher = defaultHttpFetcher, tenantId = null, persist = true } = {}) {
  const allUpdates = new Map();
  const feedErrors = [];
  let insertedCount = 0;

  for (const feed of feeds) {
    try {
      const html = await fetcher(feed.url);
      const items = extractCircularsFromHtml(html, feed.sourceName, feed.url).slice(0, 15);
      for (const item of items) {
        if (!allUpdates.has(item.content_hash)) {
          const saved = persist ? await persistPolicyUpdate(item, tenantId) : item;
          allUpdates.set(item.content_hash, saved);
          if (persist) insertedCount += 1;
        }
      }
    } catch (err) {
      feedErrors.push({ sourceName: feed.sourceName, url: feed.url, error: err.message });
    }
  }

  return {
    scannedFeeds: feeds.length,
    discoveredCount: allUpdates.size,
    insertedCount,
    updates: Array.from(allUpdates.values()),
    feedErrors,
  };
}

async function listPolicyUpdates(tenantId = null, status = null) {
  const opsPool = pool.ops || pool.core;
  if (!opsPool) return [];
  try {
    let query = `
      SELECT id, source_name, source_url, title, summary, affected_criteria, content_hash, pack_diff, status, published_at, detected_at
      FROM policy_updates
      WHERE (tenant_id IS NULL OR tenant_id = $1::uuid)
    `;
    const params = [tenantId || null];
    if (status) {
      params.push(status);
      query += ` AND status = $${params.length}`;
    }
    query += ' ORDER BY detected_at DESC LIMIT 100;';
    const { rows } = await opsPool.query(query, params);
    return rows;
  } catch {
    return [];
  }
}

async function updatePolicyStatus(id, status, tenantId = null) {
  if (!['NEW', 'REVIEWED', 'APPLIED'].includes(status)) {
    throw new Error('Status must be NEW, REVIEWED, or APPLIED.');
  }
  const opsPool = pool.ops || pool.core;
  if (!opsPool) throw new Error('Operations database not available.');
  const { rows } = await opsPool.query(
    `
    UPDATE policy_updates
    SET status = $1
    WHERE id = $2 AND (tenant_id IS NULL OR tenant_id = $3::uuid)
    RETURNING *;
    `,
    [status, id, tenantId || null],
  );
  return rows[0] || null;
}

module.exports = {
  DEFAULT_REGULATORY_FEEDS,
  classifyAffectedCriteria,
  analyzePolicyCircularText,
  extractCircularsFromHtml,
  scanPolicyFeeds,
  persistPolicyUpdate,
  listPolicyUpdates,
  updatePolicyStatus,
};
