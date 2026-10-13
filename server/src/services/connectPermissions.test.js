/**
 * AccreditIQ Connect — Permission Matrix Automated Unit Test Suite
 * 
 * Verifies server-enforced messaging, mentioning, and announcement rules.
 */

'use strict';

const {
  evaluateCanMessage,
  evaluateCanMention,
  evaluateCanBroadcastAnnouncement,
} = require('./connectPermissions');

let passedCount = 0;
let failedCount = 0;

function assert(condition, testName) {
  if (condition) {
    passedCount++;
    console.log(`  ✓ ${testName}`);
  } else {
    failedCount++;
    console.error(`  ✗ FAILED: ${testName}`);
  }
}

console.log('\n🔒 Running AccreditIQ Connect Permission Matrix Tests...\n');

// Mock User Profiles
const tenantA = 'tenant-1111-aaaa';
const tenantB = 'tenant-2222-bbbb';
const college1 = 'college-rscoe';
const college2 = 'college-jscoe';
const deptCS = 'dept-cs';
const deptMech = 'dept-mech';

const director = { id: 'u-dir', tenantId: tenantA, role: 'director' };
const principalCol1 = { id: 'u-prin1', tenantId: tenantA, role: 'principal', collegeId: college1 };
const principalCol2 = { id: 'u-prin2', tenantId: tenantA, role: 'principal', collegeId: college2 };
const coordCol1 = { id: 'u-coord1', tenantId: tenantA, role: 'coordinator', collegeId: college1 };
const hodCS = { id: 'u-hod-cs', tenantId: tenantA, role: 'hod', collegeId: college1, departmentId: deptCS };
const hodMech = { id: 'u-hod-mech', tenantId: tenantA, role: 'hod', collegeId: college1, departmentId: deptMech };

const facultyCS1 = {
  id: 'u-fac-cs1',
  tenantId: tenantA,
  role: 'faculty',
  collegeId: college1,
  departmentId: deptCS,
  criteria: ['C1', 'C2'],
};

const facultyCS2 = {
  id: 'u-fac-cs2',
  tenantId: tenantA,
  role: 'faculty',
  collegeId: college1,
  departmentId: deptCS,
  criteria: ['C3', 'C4'],
};

const facultyMechCriterionC1 = {
  id: 'u-fac-mech1',
  tenantId: tenantA,
  role: 'faculty',
  collegeId: college1,
  departmentId: deptMech,
  criteria: ['C1', 'C5'], // shares C1 with facultyCS1
};

const facultyMechOther = {
  id: 'u-fac-mech2',
  tenantId: tenantA,
  role: 'faculty',
  collegeId: college1,
  departmentId: deptMech,
  criteria: ['C7', 'C8'], // NO shared criteria with CS
};

const facultyCol2 = {
  id: 'u-fac-col2',
  tenantId: tenantA,
  role: 'faculty',
  collegeId: college2,
  departmentId: 'dept-col2-cs',
  criteria: ['C1'],
};

const admin = { id: 'u-admin', tenantId: tenantA, role: 'platform_admin' };
const crossTenantFaculty = { id: 'u-fac-other-tenant', tenantId: tenantB, role: 'faculty' };

// 1. Cross-Tenant Protection
assert(
  !evaluateCanMessage({ sender: director, recipient: crossTenantFaculty }).allowed,
  'Cross-tenant messaging is strictly blocked'
);

// 2. Director Permissions
assert(
  evaluateCanMessage({ sender: director, recipient: facultyCS1 }).allowed,
  'Director may message faculty directly'
);
assert(
  evaluateCanMessage({ sender: director, recipient: principalCol2 }).allowed,
  'Director may message Principal of any college'
);
assert(
  evaluateCanMention({ sender: director, recipient: facultyCol2 }).allowed,
  'Director may mention anyone in the trust'
);
assert(
  evaluateCanBroadcastAnnouncement({ sender: director, targetScope: 'group' }).allowed,
  'Director may broadcast group-wide announcements'
);

// 3. Principal & Coordinator Permissions
assert(
  evaluateCanMessage({ sender: principalCol1, recipient: director }).allowed,
  'Principal may message the Director'
);
assert(
  evaluateCanMessage({ sender: principalCol1, recipient: facultyCS1 }).allowed,
  'Principal may message faculty within own college'
);
assert(
  !evaluateCanMessage({ sender: principalCol1, recipient: facultyCol2 }).allowed,
  'Principal cannot message faculty of another college'
);
assert(
  evaluateCanMessage({ sender: coordCol1, recipient: director }).allowed,
  'Coordinator may message the Director'
);
assert(
  !evaluateCanBroadcastAnnouncement({ sender: principalCol1, targetScope: 'group' }).allowed,
  'Principal cannot broadcast trust-wide announcements'
);
assert(
  evaluateCanBroadcastAnnouncement({ sender: principalCol1, targetScope: 'college', targetCollegeId: college1 }).allowed,
  'Principal may broadcast to own college'
);

// 4. HOD Permissions
assert(
  evaluateCanMessage({ sender: hodCS, recipient: director }).allowed,
  'HOD may message the Director'
);
assert(
  evaluateCanMessage({ sender: hodCS, recipient: principalCol1 }).allowed,
  'HOD may message own college Principal'
);
assert(
  evaluateCanMessage({ sender: hodCS, recipient: facultyCS1 }).allowed,
  'HOD may message faculty in own department'
);
assert(
  !evaluateCanMessage({ sender: hodCS, recipient: facultyMechOther }).allowed,
  'HOD cannot message faculty of another department'
);
assert(
  evaluateCanMention({ sender: hodCS, recipient: director }).allowed,
  'HOD may mention leadership above (Director)'
);
assert(
  evaluateCanBroadcastAnnouncement({ sender: hodCS, targetScope: 'department', targetDeptId: deptCS }).allowed,
  'HOD may broadcast announcements to own department'
);
assert(
  !evaluateCanBroadcastAnnouncement({ sender: hodCS, targetScope: 'college' }).allowed,
  'HOD cannot broadcast college-wide announcements'
);

// 5. Faculty Permissions
assert(
  evaluateCanMessage({ sender: facultyCS1, recipient: hodCS }).allowed,
  'Faculty may message own HOD'
);
assert(
  evaluateCanMessage({ sender: facultyCS1, recipient: principalCol1 }).allowed,
  'Faculty may message own college Principal'
);
assert(
  evaluateCanMessage({ sender: facultyCS1, recipient: coordCol1 }).allowed,
  'Faculty may message own college Coordinator'
);
assert(
  evaluateCanMessage({ sender: facultyCS1, recipient: facultyCS2 }).allowed,
  'Faculty may message peer in same department'
);
assert(
  evaluateCanMessage({ sender: facultyCS1, recipient: facultyMechCriterionC1 }).allowed,
  'Faculty may message cross-department peer who shares the same Criterion (C1)'
);
assert(
  !evaluateCanMessage({ sender: facultyCS1, recipient: facultyMechOther }).allowed,
  'Faculty cannot message peer with different department and NO shared criterion'
);
assert(
  !evaluateCanMessage({ sender: facultyCS1, recipient: director, isReply: false }).allowed,
  'Faculty cannot initiate unsolicited message to the Director'
);
assert(
  evaluateCanMessage({ sender: facultyCS1, recipient: director, isReply: true }).allowed,
  'Faculty MAY message the Director in direct reply'
);

// 6. Platform Admin Restrictions
assert(
  !evaluateCanMessage({ sender: admin, recipient: facultyCS1, contextType: 'direct' }).allowed,
  'Platform admin CANNOT initiate academic or private DMs'
);
assert(
  evaluateCanMessage({ sender: admin, recipient: facultyCS1, contextType: 'account_notice' }).allowed,
  'Platform admin MAY send account notices'
);
assert(
  !evaluateCanMention({ sender: admin, recipient: facultyCS1 }).allowed,
  'Platform admin CANNOT mention users'
);

console.log(`\n========================================`);
console.log(`Test Results: ${passedCount} passed, ${failedCount} failed`);
console.log(`========================================\n`);

if (failedCount > 0) {
  process.exit(1);
}
