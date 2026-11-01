/**
 * AccreditIQ — Post-Audit Deficiency Parser into CQI Action Taken Reports (AUD-07)
 *
 * Implements:
 * 1. Semantic parsing of Peer Reviewer exit statements & Visiting Team inspection reports
 * 2. Automated categorization into Deficiencies (D), Weaknesses (W), and Concerns (C)
 * 3. Extraction of affected Criterion, required remediation, and suggested deadline
 */

'use strict';

/**
 * Parse raw exit statement / audit text into categorized deficiencies and weaknesses
 */
function parseAuditDeficiencies(reportText = '') {
  const deficiencies = [];
  const weaknesses = [];
  const concerns = [];

  const lines = reportText.split('\n').map(l => l.trim()).filter(Boolean);

  for (const line of lines) {
    if (/deficiency/i.test(line)) {
      const cleanText = line.replace(/^(?:deficiency\s*\d*[\s:\-]+)/i, '').trim();
      let criterion = 'C5';
      if (/lab|equipment|facility/i.test(cleanText)) criterion = 'C6';
      else if (/placement|student|success/i.test(cleanText)) criterion = 'C4';
      else if (/curriculum|course|outcome|attainment/i.test(cleanText)) criterion = 'C3';

      deficiencies.push({
        severity: 'DEFICIENCY',
        criterion,
        remark: cleanText || line,
        remediationTargetDays: 180, // 6 months mandatory
        complianceDeadline: '6 Months (Mandatory Before Final NBA Accreditation Gazette)',
      });
    } else if (/weakness/i.test(line)) {
      const cleanText = line.replace(/^(?:weakness\s*\d*[\s:\-]+)/i, '').trim();
      let criterion = 'C6';
      if (/cadre|faculty/i.test(cleanText)) criterion = 'C5';
      else if (/attainment|co-po/i.test(cleanText)) criterion = 'C3';

      weaknesses.push({
        severity: 'WEAKNESS',
        criterion,
        remark: cleanText || line,
        remediationTargetDays: 90,
        complianceDeadline: '90 Days (Internal Continuous Quality Improvement)',
      });
    } else if (/concern/i.test(line)) {
      const cleanText = line.replace(/^(?:concern\s*\d*[\s:\-]+)/i, '').trim();
      let criterion = 'C1';
      if (/dab|advisory|stakeholder/i.test(cleanText)) criterion = 'C1';
      else if (/library|support/i.test(cleanText)) criterion = 'C9';

      concerns.push({
        severity: 'CONCERN',
        criterion,
        remark: cleanText || line,
        remediationTargetDays: 60,
        complianceDeadline: '60 Days (Department Advisory Board Review)',
      });
    }
  }

  const totalActionItems = deficiencies.length + weaknesses.length + concerns.length;

  return {
    deficiencies,
    weaknesses,
    concerns,
    totalActionItems,
    parsedAt: new Date().toISOString(),
  };
}

module.exports = {
  parseAuditDeficiencies,
};

