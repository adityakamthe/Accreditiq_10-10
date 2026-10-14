/**
 * AccreditIQ — Deterministic Bloom's Taxonomy Validator (UP-3)
 * 
 * Strict "Math is Code, Language is Model" validation of Course Outcomes:
 * Ensures all CO statements:
 * 1. Begin with an accredited Bloom's Revised Taxonomy action verb.
 * 2. Are deterministically classified into Levels L1 through L6.
 * 3. Have normalized level codes (e.g., 'L3: Apply', 'L4: Analyze').
 */

'use strict';

const BLOOM_VERB_MAP = {
  // L1: Remember
  define: 'L1', describe: 'L1', identify: 'L1', list: 'L1', name: 'L1',
  recall: 'L1', recognize: 'L1', state: 'L1', match: 'L1', label: 'L1',
  select: 'L1', quote: 'L1', reproduce: 'L1',

  // L2: Understand
  explain: 'L2', summarize: 'L2', interpret: 'L2', classify: 'L2',
  discuss: 'L2', distinguish: 'L2', predict: 'L2', translate: 'L2',
  paraphrase: 'L2', illustrate: 'L2', demonstrate: 'L2', outline: 'L2',

  // L3: Apply
  calculate: 'L3', compute: 'L3', solve: 'L3', implement: 'L3',
  execute: 'L3', utilize: 'L3', use: 'L3', determine: 'L3',
  model: 'L3', operate: 'L3', employ: 'L3', modify: 'L3', produce: 'L3',

  // L4: Analyze
  analyze: 'L4', compare: 'L4', contrast: 'L4', differentiate: 'L4',
  distinguish: 'L4', inspect: 'L4', categorize: 'L4', investigate: 'L4',
  troubleshoot: 'L4', test: 'L4', examine: 'L4', separate: 'L4',

  // L5: Evaluate
  evaluate: 'L5', assess: 'L5', justify: 'L5', judge: 'L5',
  critique: 'L5', validate: 'L5', verify: 'L5', defend: 'L5',
  prioritize: 'L5', estimate: 'L5', appraise: 'L5', recommend: 'L5',

  // L6: Create
  design: 'L6', develop: 'L6', formulate: 'L6', construct: 'L6',
  compose: 'L6', build: 'L6', generate: 'L6', plan: 'L6',
  synthesize: 'L6', integrate: 'L6', devise: 'L6', invent: 'L6',
};

const BLOOM_NAMES = {
  L1: 'L1: Remember',
  L2: 'L2: Understand',
  L3: 'L3: Apply',
  L4: 'L4: Analyze',
  L5: 'L5: Evaluate',
  L6: 'L6: Create',
};

/**
 * Extracts leading action verb and validates against Bloom's taxonomy
 */
function classifyBloomVerb(statement) {
  if (!statement || typeof statement !== 'string') {
    return { level: 'L2', verb: 'understand', name: BLOOM_NAMES.L2, valid: false };
  }

  // Strip leading numbering e.g. "CO1:", "1.", "Students should be able to"
  const cleaned = statement
    .replace(/^CO\d+[\s:.-]*/i, '')
    .replace(/^\d+[\s:.-]*/, '')
    .replace(/^students\s+(should|will)\s+be\s+able\s+to\s+/i, '')
    .replace(/^ability\s+to\s+/i, '')
    .trim();

  const words = cleaned.toLowerCase().split(/\s+/);
  const firstWord = words[0]?.replace(/[^a-z]/g, '') || '';

  // Look for match in verb map
  if (BLOOM_VERB_MAP[firstWord]) {
    const lvl = BLOOM_VERB_MAP[firstWord];
    return {
      level: lvl,
      verb: firstWord,
      name: BLOOM_NAMES[lvl],
      valid: true,
    };
  }

  // Check second word if first is an adverb (e.g. "effectively design")
  const secondWord = words[1]?.replace(/[^a-z]/g, '') || '';
  if (BLOOM_VERB_MAP[secondWord]) {
    const lvl = BLOOM_VERB_MAP[secondWord];
    return {
      level: lvl,
      verb: secondWord,
      name: BLOOM_NAMES[lvl],
      valid: true,
    };
  }

  // Default fallback with flag
  return {
    level: 'L3',
    verb: firstWord || 'apply',
    name: BLOOM_NAMES.L3,
    valid: false,
  };
}

/**
 * Normalizes an array of raw CO objects
 */
function normalizeCOList(rawList) {
  if (!Array.isArray(rawList)) return [];

  return rawList.map((item, idx) => {
    const coNum = item.coNumber || item.co_number || `CO${idx + 1}`;
    const rawStmt = (item.statement || item.title || item.description || '').trim();
    const classification = classifyBloomVerb(rawStmt);

    // Prefer classified level if valid, else fallback to passed level
    let finalLevel = classification.name;
    if (!classification.valid && item.bloomLevel) {
      const match = String(item.bloomLevel).match(/L[1-6]/i);
      if (match) {
        finalLevel = BLOOM_NAMES[match[0].toUpperCase()] || classification.name;
      }
    }

    return {
      coNumber: coNum.toUpperCase(),
      statement: rawStmt,
      bloomLevel: finalLevel,
      actionVerb: classification.verb,
      isValidVerb: classification.valid,
    };
  });
}

/**
 * Deterministically computes average PO mapping levels from articulation rows
 */
function computeAttainmentAverages(matrixRows) {
  const totals = {};
  const counts = {};

  for (const r of matrixRows) {
    const lvl = parseInt(r.mapping_level, 10);
    const target = r.target_code;
    if (isNaN(lvl) || lvl <= 0) continue;

    totals[target] = (totals[target] || 0) + lvl;
    counts[target] = (counts[target] || 0) + 1;
  }

  const averages = {};
  for (const target of Object.keys(totals)) {
    averages[target] = Number((totals[target] / counts[target]).toFixed(2));
  }
  return averages;
}

module.exports = {
  classifyBloomVerb,
  normalizeCOList,
  computeAttainmentAverages,
  BLOOM_VERB_MAP,
  BLOOM_NAMES,
};
