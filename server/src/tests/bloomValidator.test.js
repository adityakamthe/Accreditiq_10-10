/**
 * AccreditIQ — Bloom Validator Unit Tests (UP-3)
 */

'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const {
  classifyBloomVerb,
  normalizeCOList,
  computeAttainmentAverages,
} = require('../services/bloomValidator');

describe('Bloom Taxonomy Deterministic Validator', () => {
  test('correctly identifies L1: Remember verbs', () => {
    const res = classifyBloomVerb('Define the basic components of a power transmission grid');
    assert.equal(res.level, 'L1');
    assert.equal(res.verb, 'define');
    assert.equal(res.valid, true);
  });

  test('correctly identifies L3: Apply verbs', () => {
    const res = classifyBloomVerb('Calculate the fault current in a 3-phase unbalanced network');
    assert.equal(res.level, 'L3');
    assert.equal(res.verb, 'calculate');
    assert.equal(res.valid, true);
  });

  test('correctly identifies L4: Analyze verbs with prefix', () => {
    const res = classifyBloomVerb('CO3: Analyze frequency response using Bode and Nyquist plots');
    assert.equal(res.level, 'L4');
    assert.equal(res.verb, 'analyze');
    assert.equal(res.valid, true);
  });

  test('correctly identifies L6: Create verbs', () => {
    const res = classifyBloomVerb('Design a microcontroller-based embedded system for temperature monitoring');
    assert.equal(res.level, 'L6');
    assert.equal(res.verb, 'design');
    assert.equal(res.valid, true);
  });

  test('normalizes an array of CO statements', () => {
    const raw = [
      { coNumber: 'CO1', statement: 'List standard network protocols' },
      { coNumber: 'CO2', statement: 'Explain packet switching techniques' },
      { coNumber: 'CO3', statement: 'Implement TCP socket client-server program' },
      { coNumber: 'CO4', statement: 'Design an IP subnet routing scheme' },
    ];
    const normalized = normalizeCOList(raw);
    assert.equal(normalized.length, 4);
    assert.equal(normalized[0].bloomLevel, 'L1: Remember');
    assert.equal(normalized[1].bloomLevel, 'L2: Understand');
    assert.equal(normalized[2].bloomLevel, 'L3: Apply');
    assert.equal(normalized[3].bloomLevel, 'L6: Create');
  });

  test('computes deterministic average attainment mapping levels in code', () => {
    const matrixRows = [
      { co_id: 'co-1', target_code: 'PO1', mapping_level: 3 },
      { co_id: 'co-2', target_code: 'PO1', mapping_level: 2 },
      { co_id: 'co-3', target_code: 'PO1', mapping_level: 3 },
      { co_id: 'co-1', target_code: 'PO2', mapping_level: 2 },
      { co_id: 'co-2', target_code: 'PO2', mapping_level: 0 }, // 0 must be excluded from average
    ];
    const avgs = computeAttainmentAverages(matrixRows);
    assert.equal(avgs.PO1, 2.67); // (3 + 2 + 3) / 3 = 2.6666... -> 2.67
    assert.equal(avgs.PO2, 2.0);  // 2 / 1 = 2.0
  });
});
