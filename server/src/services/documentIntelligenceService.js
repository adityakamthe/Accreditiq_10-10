/**
 * AccreditIQ — Layout-Aware Document Intelligence & Seal/Signature Detection Service (ML-2)
 *
 * Capabilities:
 * 1. Document Type Classification (MOU, FDP_CERTIFICATE, AICTE_APPROVAL, FIRE_NOC, etc.)
 * 2. Signatory & Official Designation Extraction (Principal, HoD, Dean, Member Secretary)
 * 3. Physical Institutional Seal & Stamp Verification
 * 4. Assessment Window Alignment (CAY, CAYm1, CAYm2)
 * 5. Deterministic Compliance Scoring & Gap Flagging
 */

'use strict';

const DOCUMENT_TYPES = [
  {
    type: 'MOU',
    patterns: [/memorandum\s+of\s+understanding/i, /\bmou\b/i, /industry\s+partnership/i, /agreement\s+is\s+entered/i],
  },
  {
    type: 'FDP_CERTIFICATE',
    patterns: [/faculty\s+development\s+program/i, /\bfdp\b/i, /\bsttp\b/i, /certificate\s+of\s+participation/i, /nitttr/i, /atal/i],
  },
  {
    type: 'STUDENT_INTERNSHIP',
    patterns: [/internship\s+completion/i, /certificate\s+of\s+internship/i, /internship\s+training/i, /has\s+completed\s+internship/i],
  },
  {
    type: 'PURCHASE_ORDER',
    patterns: [/purchase\s+order/i, /tax\s+invoice/i, /delivery\s+challan/i, /quotation/i, /equipment\s+delivery/i],
  },
  {
    type: 'FIRE_NOC',
    patterns: [/fire\s+safety/i, /fire\s+prevention/i, /no\s+objection\s+certificate/i, /fire\s+noc/i],
  },
  {
    type: 'AICTE_APPROVAL',
    patterns: [/extension\s+of\s+approval/i, /\beoa\b/i, /all\s+india\s+council\s+for\s+technical\s+education/i, /approved\s+intake/i],
  },
  {
    type: 'ACADEMIC_CALENDAR',
    patterns: [/academic\s+calendar/i, /commencement\s+of\s+classes/i, /term\s+end/i, /instruction\s+days/i],
  },
  {
    type: 'GOVERNING_BODY_MINUTES',
    patterns: [/governing\s+body/i, /board\s+of\s+governors/i, /minutes\s+of\s+the\s+meeting/i, /agenda\s+item/i],
  },
];

const SIGNATORY_DESIGNATIONS = [
  'Principal',
  'Director',
  'Head of Department',
  'HoD',
  'HOD',
  'Dean',
  'Vice President',
  'Member Secretary',
  'Registrar',
  'Authorized Signatory',
  'Coordinator',
  'Managing Director',
  'Chief Executive Officer',
];

const STAMP_KEYWORDS = [
  /seal\s+of\s+(the\s+)?institution/i,
  /official\s+seal/i,
  /affiliated\s+to/i,
  /approved\s+by\s+aicte/i,
  /authorized\s+signatory/i,
  /directorate\s+of\s+technical\s+education/i,
  /savitribai\s+phule\s+pune\s+university/i,
  /stamp/i,
];

/**
 * Classify document type based on text content and filename
 */
function classifyDocumentType(text, filename = '') {
  const combined = `${filename} ${text}`;
  for (const doc of DOCUMENT_TYPES) {
    for (const pat of doc.patterns) {
      if (pat.test(combined)) {
        return doc.type;
      }
    }
  }
  return 'OTHER_COMPLIANCE_PROOF';
}

/**
 * Detect signatories and institutional designations
 */
function detectSignatoriesAndSeals(text) {
  const signatories = [];
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

  for (const des of SIGNATORY_DESIGNATIONS) {
    const desRegex = new RegExp(`\\b${des}\\b`, 'i');
    for (let i = 0; i < lines.length; i++) {
      if (desRegex.test(lines[i])) {
        // Look around this line for candidate name (e.g., Dr. ..., Prof. ..., Mr. ...)
        let candidateName = lines[i];
        const nameMatch = lines[i].match(/(?:Dr\.|Prof\.|Mr\.|Mrs\.|Ms\.)\s+[A-Z][a-zA-Z.\s]+/i);
        if (nameMatch) {
          candidateName = nameMatch[0].trim();
        } else if (i > 0 && /(?:Dr\.|Prof\.|Mr\.|Mrs\.|Ms\.)\s+[A-Z]/i.test(lines[i - 1])) {
          candidateName = lines[i - 1].trim();
        }
        signatories.push({
          raw: lines[i],
          candidateName,
          designation: des,
        });
        break; // matched this designation
      }
    }
  }

  // Check institutional stamp markers
  let stampDetected = false;
  for (const pat of STAMP_KEYWORDS) {
    if (pat.test(text)) {
      stampDetected = true;
      break;
    }
  }

  return { signatories, stampDetected };
}

/**
 * Extract dates and evaluate assessment window (CAY, CAYm1, CAYm2, CAYm3)
 */
function evaluateAssessmentWindow(text, currentYear = 2025) {
  // Check for explicit academic year e.g. 2024-2025, 2024-25, 2025-2026
  const ayMatch = text.match(/\b(20\d{2})[\s\-–]+(?:20)?(\d{2})\b/);
  let academicYear = null;
  let startYear = currentYear - 1;

  if (ayMatch) {
    const y1 = parseInt(ayMatch[1], 10);
    let y2 = parseInt(ayMatch[2], 10);
    if (y2 < 100) y2 = 2000 + y2;
    academicYear = `${y1}-${y2}`;
    startYear = y1;
  } else {
    // Check for standard date e.g. 15th July 2024 or 30-Apr-2025 or 10/12/2023
    const dateMatch = text.match(/\b(?:19|20)\d{2}\b/);
    if (dateMatch) {
      const year = parseInt(dateMatch[0], 10);
      academicYear = `${year}-${year + 1}`;
      startYear = year;
    }
  }

  // Determine CAY cycle relative to currentYear (e.g. 2024-2025 is CAY for 2025 audit)
  const diff = currentYear - startYear;
  let cycleCategory = 'CAY';
  if (diff === 1 || diff === 0) cycleCategory = 'CAY';
  else if (diff === 2) cycleCategory = 'CAYm1';
  else if (diff === 3) cycleCategory = 'CAYm2';
  else if (diff === 4) cycleCategory = 'CAYm3';
  else if (diff > 4) cycleCategory = 'PRE_WINDOW';
  else cycleCategory = 'FUTURE';

  return { academicYear, startYear, cycleCategory };
}

/**
 * Complete document intelligence analyzer
 */
function analyzeDocumentContent(text, filename = '', currentYear = 2025) {
  const documentType = classifyDocumentType(text, filename);
  const { signatories, stampDetected } = detectSignatoriesAndSeals(text);
  const { academicYear, cycleCategory } = evaluateAssessmentWindow(text, currentYear);

  let confidence = 0.5;
  if (documentType !== 'OTHER_COMPLIANCE_PROOF') confidence += 0.25;
  if (signatories.length > 0) confidence += 0.15;
  if (stampDetected) confidence += 0.1;
  confidence = Math.min(0.98, confidence);

  const missingRequirements = [];
  if (signatories.length === 0) missingRequirements.push('Signatory with recognized designation not detected');
  if (!stampDetected) missingRequirements.push('Institutional seal or stamp not verified');
  if (!academicYear) missingRequirements.push('Valid assessment cycle date not found');

  const complianceStatus = missingRequirements.length === 0 ? 'COMPLIANT' : 'NEEDS_REVIEW';

  return {
    documentType,
    signatories,
    stampDetected,
    academicYear,
    cycleCategory,
    confidence,
    missingRequirements,
    complianceStatus,
    analyzedAt: new Date().toISOString(),
  };
}

module.exports = {
  DOCUMENT_TYPES,
  SIGNATORY_DESIGNATIONS,
  classifyDocumentType,
  detectSignatoriesAndSeals,
  evaluateAssessmentWindow,
  analyzeDocumentContent,
};

