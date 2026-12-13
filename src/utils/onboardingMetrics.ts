import { AuditEvent, Role, StepNumber, TenantWorkspace } from '../types/onboarding';

export type RbacAction =
  | 'edit_workspace_settings'
  | 'edit_security_policy'
  | 'delegate_step'
  | 'invite_members'
  | 'invite_admins'
  | 'change_roles'
  | 'remove_members'
  | 'configure_templates'
  | 'activate_workspace'
  | 'view_audit_log';

export function isStepRequired(step: StepNumber, tenant: TenantWorkspace): boolean {
  if (step === 1 || step === 3 || step === 5) return true;
  if (step === 2) return tenant.planTier === 'Enterprise';
  return false;
}

export function getStepOwnerLabel(step: StepNumber, tenant: TenantWorkspace): string {
  if (step === 1) return 'You (Admin)';
  if (step === 2) {
    const dlg = tenant.delegations[2];
    if (dlg) return `Delegated: ${dlg.delegateRoleLabel} (${dlg.delegateEmail})`;
    return 'You (Admin)';
  }
  if (step === 3) return 'You + Teammates';
  if (step === 4) {
    const dlg = tenant.delegations[4];
    if (dlg) return `Delegated: ${dlg.delegateRoleLabel} (${dlg.delegateEmail})`;
    return 'Ops Lead (Optional)';
  }
  return 'You + Validation Engine';
}

export interface ReadinessSummary {
  requiredSteps: StepNumber[];
  completedRequiredCount: number;
  totalRequiredCount: number;
  readinessPercent: number;
  estMinutesRemaining: number;
  remainingStepsCount: number;
  allRequiredGatesReadyForLaunch: boolean;
  launchBlockers: string[];
  acceptedCount: number;
  pendingCount: number;
  bouncedCount: number;
  totalMembersCount: number;
  activeAdminsCount: number;
}

export function computeReadiness(tenant: TenantWorkspace): ReadinessSummary {
  const allSteps: StepNumber[] = [1, 2, 3, 4, 5];
  const requiredSteps = allSteps.filter((s) => isStepRequired(s, tenant));

  const acceptedCount = tenant.members.filter((m) => m.inviteStatus === 'Accepted').length;
  const pendingCount = tenant.members.filter((m) => m.inviteStatus === 'Pending').length;
  const bouncedCount = tenant.members.filter((m) => m.inviteStatus === 'Bounced').length;
  const activeAdminsCount = tenant.members.filter(
    (m) => m.role === 'Admin' && m.inviteStatus === 'Accepted'
  ).length;

  // Step 3 is satisfied if at least 1 active Admin exists AND either Step 3 is done/skipped or teammates are already invited
  const step1Done = tenant.steps[1].status === 'done' && tenant.regionLocked && Boolean(tenant.slug);
  const step2Satisfied =
    !isStepRequired(2, tenant) || tenant.steps[2].status === 'done';
  const step3Satisfied =
    activeAdminsCount >= 1 &&
    (tenant.steps[3].status === 'done' ||
      tenant.steps[3].status === 'skipped' ||
      tenant.members.length >= 2);

  const launchBlockers: string[] = [];
  if (!step1Done) {
    launchBlockers.push('Complete Step 1: Reserve subdomain slug and lock data residency region.');
  }
  if (!step2Satisfied) {
    launchBlockers.push('Complete Step 2: Enterprise tier requires verified domain and security policy.');
  }
  if (!step3Satisfied) {
    launchBlockers.push('Complete Step 3: Ensure at least one active Workspace Admin and finalize team invites.');
  }

  // Required launch gates completed (Step 1, Step 2 if Enterprise, Step 3, Step 5)
  const effectiveCompletedReq = requiredSteps.filter((s) => {
    if (s === 1) return step1Done;
    if (s === 2) return tenant.steps[2].status === 'done';
    if (s === 3) return step3Satisfied;
    if (s === 5) return tenant.isLive || tenant.steps[5].status === 'done';
    return false;
  }).length;

  const readinessPercent = tenant.isLive
    ? 100
    : Math.round((effectiveCompletedReq / requiredSteps.length) * 100);

  // Dynamically compute remaining estimated minutes for unfinished non-skipped steps
  let estMinutesRemaining = 0;
  let remainingStepsCount = 0;
  for (const s of allSteps) {
    const meta = tenant.steps[s];
    if (meta.status === 'done' || meta.status === 'skipped') continue;
    if (s === 3 && tenant.members.length > 1) {
      estMinutesRemaining += 3;
      remainingStepsCount += 1;
      continue;
    }
    estMinutesRemaining += meta.estMinutes;
    remainingStepsCount += 1;
  }

  if (tenant.isLive) {
    estMinutesRemaining = 0;
    remainingStepsCount = 0;
  }

  return {
    requiredSteps,
    completedRequiredCount: effectiveCompletedReq,
    totalRequiredCount: requiredSteps.length,
    readinessPercent,
    estMinutesRemaining,
    remainingStepsCount,
    allRequiredGatesReadyForLaunch: launchBlockers.length === 0,
    launchBlockers,
    acceptedCount,
    pendingCount,
    bouncedCount,
    totalMembersCount: tenant.members.length,
    activeAdminsCount,
  };
}

export function canPerformRbacAction(
  role: Role,
  action: RbacAction,
  tenant: TenantWorkspace
): { allowed: boolean; reason?: string } {
  if (role === 'Admin') {
    return { allowed: true };
  }

  if (role === 'Member') {
    if (action === 'invite_members' && tenant.security.openMemberInvites) {
      return { allowed: true };
    }
    if (action === 'configure_templates') {
      return { allowed: true };
    }
    if (action === 'invite_members') {
      return {
        allowed: false,
        reason: 'HTTP 403: Open member invites are disabled by Workspace Admin policy.',
      };
    }
    return {
      allowed: false,
      reason: `HTTP 403: Standard Members cannot perform "${action.replace(/_/g, ' ')}". Workspace Admin role required.`,
    };
  }

  // Viewer / Guest
  return {
    allowed: false,
    reason: `HTTP 403: Read-only Viewers are blocked from all administrative and invite actions.`,
  };
}

export function exportAuditEventsToCsv(events: AuditEvent[], tenantSlug: string): void {
  const headers = [
    'event_id',
    'tenant_id',
    'UTC_timestamp',
    'event_type',
    'actor_user_id',
    'actor_email',
    'actor_role',
    'target_resource_id',
    'previous_value',
    'new_value',
    'ip_address',
    'user_agent',
  ];

  const escapeCell = (val: string) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = [
    headers.join(','),
    ...events.map((e) =>
      [
        e.event_id,
        e.tenant_id,
        e.UTC_timestamp,
        e.event_type,
        e.actor_user_id,
        e.actor_email,
        e.actor_role,
        e.target_resource_id,
        e.previous_value,
        e.new_value,
        e.ip_address,
        e.user_agent,
      ]
        .map(escapeCell)
        .join(',')
    ),
  ];

  const safeSlug = sanitizeFilenameSlug(tenantSlug);
  triggerFileDownload(
    rows.join('\n'),
    `${safeSlug}-onboarding-audit-log.csv`,
    'text/csv;charset=utf-8;'
  );
}

export function exportAuditEventsToJson(events: AuditEvent[], tenantSlug: string): void {
  const safeSlug = sanitizeFilenameSlug(tenantSlug);
  triggerFileDownload(
    JSON.stringify(events, null, 2),
    `${safeSlug}-onboarding-audit-log.json`,
    'application/json;charset=utf-8;'
  );
}

export function downloadSampleInvitesCsv(corporateDomain: string): void {
  const domain = corporateDomain.replace(/^@/, '') || 'acme.com';
  const content = [
    'email,full_name,role',
    `nina.patel@${domain},Nina Patel,Admin`,
    `lucas.meyer@${domain},Lucas Meyer,Member`,
    `chloe.santos@${domain},Chloe Santos,Viewer`,
    `contractor@external-agency.io,External Consultant,Viewer`,
    `malformed-address@,Typo User,Member`,
  ].join('\n');

  triggerFileDownload(content, 'sample-team-invites.csv', 'text/csv;charset=utf-8;');
}

function sanitizeFilenameSlug(slug: string): string {
  const cleaned = (slug || '').trim().toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'workspace';
}

function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
