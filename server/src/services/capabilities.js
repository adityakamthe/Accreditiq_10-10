/**
 * AccreditIQ — Capability & Authorization Matrix
 * 
 * Defines capabilities and scope limits across the 6 personas:
 * - director: Group-wide oversight, messaging, AI assistant, read-only audit simulation
 * - coordinator: College-wide oversight, criterion editing, task management, coordinator-tier approvals
 * - principal: College-wide oversight (same as coordinator) + principal-tier approvals & Part D signing
 * - hod: Department-scoped oversight, approval, faculty task management, department Part D co-signing
 * - faculty: Assigned criteria only, personal tasks, workspace editing
 * - platform_admin: User provisioning, credential issuance, system health; strictly shielded from academic content
 */

'use strict';

const CAPABILITIES = {
  // Executive Dashboard Oversight Capabilities (exec.*)
  'exec:dashboard:view': ['director', 'principal'],
  'exec:compare:colleges': ['director'],
  'exec:compare:departments': ['director', 'principal'],
  'exec:faculty:drilldown': ['director', 'principal'],
  'exec:intervene:message': ['director', 'principal'],
  'exec:intervene:appreciate': ['director', 'principal'],
  'exec:intervene:request_update': ['director', 'principal'],
  'exec:targets:set': ['director', 'principal'],
  'exec:decision_queue:act': ['principal'],
  'exec:briefing:export': ['director', 'principal'],

  // Scope selection
  'scope:select:group': ['director'],
  'scope:select:college': ['director', 'coordinator', 'principal'],
  'scope:select:department': ['director', 'coordinator', 'principal', 'hod'],

  // Oversight & Monitoring
  'oversight:view:group': ['director'],
  'oversight:view:college': ['coordinator', 'principal'],
  'oversight:view:department': ['director', 'coordinator', 'principal', 'hod'],
  'oversight:view:faculty_assigned': ['faculty'],

  // Messaging & Interventions
  'message:send:group': ['director'],
  'message:send:college': ['coordinator', 'principal'],
  'message:send:department': ['hod'],
  'message:send:peer': ['faculty'],

  // AccreditIQ Connect Capabilities
  'connect:message': ['director', 'principal', 'coordinator', 'hod', 'faculty', 'platform_admin'],
  'connect:announcement:group': ['director'],
  'connect:announcement:college': ['director', 'principal', 'coordinator'],
  'connect:announcement:department': ['director', 'principal', 'coordinator', 'hod'],
  'connect:call': ['director', 'principal', 'coordinator', 'hod', 'faculty'],
  'connect:huddle': ['director', 'principal', 'coordinator', 'hod', 'faculty'],
  'connect:meeting:schedule': ['director', 'principal', 'coordinator', 'hod'],
  'connect:legal_hold': ['director', 'principal'],

  // Task Management (Authoring)
  'task:create:college': ['coordinator'], // Principal only when principal_can_author = true
  'task:create:department': ['hod'],
  'task:create:self': ['faculty'],
  'task:reassign': ['coordinator', 'hod'], // Principal only when principal_can_author = true

  // Academic Content (Narratives, Evidence Authoring)
  'criterion:edit': ['coordinator', 'hod', 'faculty'], // Principal only when principal_can_author = true
  'evidence:upload': ['coordinator', 'hod', 'faculty'], // Principal only when principal_can_author = true
  'academic:read': ['director', 'coordinator', 'principal', 'hod', 'faculty'],
  'academic:read:aggregates_only': ['director'],

  // Approval Gates (Decisions, not authoring)
  'approval:tier:hod': ['hod'],
  'approval:tier:coordinator': ['coordinator'],
  'approval:tier:principal': ['principal'],
  'part_d:sign:principal': ['principal'],
  'part_d:cosign:coordinator': ['coordinator'],
  'part_d:cosign:hod': ['hod'],

  // Audits & Reports (Authoring vs View)
  'audit:run': ['coordinator', 'hod', 'faculty'], // Principal only when principal_can_author = true
  'sar:export': ['coordinator', 'principal', 'hod', 'faculty'],

  // AI Assistant & Voice
  'ai:assistant:group': ['director'],
  'ai:assistant:college': ['coordinator', 'principal'],
  'ai:assistant:department': ['hod'],
  'ai:assistant:faculty': ['faculty'],

  // User Management & Security Administration
  'users:manage': ['platform_admin'],
  'users:create': ['platform_admin'],
  'users:reset_password': ['platform_admin'],
  'users:revoke_session': ['platform_admin'],
  'users:deactivate': ['platform_admin'],
  'admin:action_log:view': ['platform_admin'],
  'system:health:view': ['platform_admin'],
};

// Capabilities granted to Principal when tenant setting principal_can_author is true
const PRINCIPAL_AUTHORING_CAPABILITIES = [
  'criterion:edit',
  'evidence:upload',
  'task:create:college',
  'task:reassign',
  'audit:run',
];

/**
 * Normalize role string to standard lowercase identifier
 */
function normalizeRole(role) {
  if (!role) return 'faculty';
  const r = role.toLowerCase().trim();
  if (r === 'admin') return 'platform_admin';
  if (r === 'nba_coordinator') return 'coordinator';
  if (r === 'modulecoord' || r === 'modulecoordinator') return 'faculty';
  if (r === 'viewer') return 'faculty';
  return r;
}

/**
 * Returns list of capability keys held by a given role
 * @param {string} rawRole
 * @param {object} [context] - { principalCanAuthor: boolean }
 */
function getRoleCapabilities(rawRole, context = {}) {
  const role = normalizeRole(rawRole);
  const caps = [];

  for (const [capability, allowedRoles] of Object.entries(CAPABILITIES)) {
    if (allowedRoles.includes(role)) {
      caps.push(capability);
    }
  }

  // Grant authoring capabilities to principal if tenant allows
  if (role === 'principal' && context.principalCanAuthor) {
    for (const c of PRINCIPAL_AUTHORING_CAPABILITIES) {
      if (!caps.includes(c)) caps.push(c);
    }
  }

  return caps;
}

/**
 * Check if a role possesses a specific capability
 * @param {string} rawRole
 * @param {string} capability
 * @param {object} [context] - { principalCanAuthor: boolean }
 */
function hasCapability(rawRole, capability, context = {}) {
  const role = normalizeRole(rawRole);
  if (role === 'principal' && context.principalCanAuthor && PRINCIPAL_AUTHORING_CAPABILITIES.includes(capability)) {
    return true;
  }
  const allowed = CAPABILITIES[capability];
  if (!allowed) return false;
  return allowed.includes(role);
}

/**
 * Scope resolution helper: returns the maximum permitted org scope level for a role
 */
function getRoleScopeLevel(rawRole) {
  const role = normalizeRole(rawRole);
  switch (role) {
    case 'director':
      return 'group';
    case 'coordinator':
    case 'principal':
      return 'college';
    case 'hod':
      return 'department';
    case 'faculty':
      return 'assigned_criteria';
    case 'platform_admin':
      return 'tenant_admin';
    default:
      return 'none';
  }
}

module.exports = {
  CAPABILITIES,
  normalizeRole,
  getRoleCapabilities,
  hasCapability,
  getRoleScopeLevel,
};
