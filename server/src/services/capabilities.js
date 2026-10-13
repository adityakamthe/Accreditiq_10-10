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

  // Task Management
  'task:create:college': ['coordinator', 'principal'],
  'task:create:department': ['hod'],
  'task:create:self': ['faculty'],
  'task:reassign': ['coordinator', 'principal', 'hod'],

  // Academic Content (Narratives, Evidence)
  'criterion:edit': ['coordinator', 'principal', 'hod', 'faculty'],
  'evidence:upload': ['coordinator', 'principal', 'hod', 'faculty'],
  'academic:read': ['director', 'coordinator', 'principal', 'hod', 'faculty'],
  'academic:read:aggregates_only': ['director'],

  // Approval Gates
  'approval:tier:hod': ['hod'],
  'approval:tier:coordinator': ['coordinator'],
  'approval:tier:principal': ['principal'],
  'part_d:sign:principal': ['principal'],
  'part_d:cosign:coordinator': ['coordinator'],
  'part_d:cosign:hod': ['hod'],

  // Audits & Reports
  'audit:run': ['director', 'coordinator', 'principal', 'hod', 'faculty'],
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
 */
function getRoleCapabilities(rawRole) {
  const role = normalizeRole(rawRole);
  const caps = [];

  for (const [capability, allowedRoles] of Object.entries(CAPABILITIES)) {
    if (allowedRoles.includes(role)) {
      caps.push(capability);
    }
  }

  return caps;
}

/**
 * Check if a role possesses a specific capability
 */
function hasCapability(rawRole, capability) {
  const role = normalizeRole(rawRole);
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
