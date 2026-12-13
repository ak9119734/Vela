import { useCallback, useEffect, useState } from 'react';
import {
  ActorIdentity,
  AuditEvent,
  AuditEventType,
  DataRegion,
  PlanTier,
  PrimaryWorkflow,
  Role,
  SecurityPolicy,
  StagedInviteRow,
  StepNumber,
  TeamSizeBand,
  TenantMember,
  TenantWorkspace,
} from '../types/onboarding';
import {
  ADMIN_AVATAR,
  createBlankTenant,
  createInitialAcmeTenant,
  WORKFLOW_TEMPLATES,
} from '../data/seedTenants';
import {
  canPerformRbacAction,
  computeReadiness,
  exportAuditEventsToCsv,
  RbacAction,
} from '../utils/onboardingMetrics';
import {
  createAuditId,
  isValidEmailStrict,
  revalidateStagingList,
} from '../utils/validation';

const STORAGE_KEY = 'vela_onboarding_portal_v1';

interface PersistedState {
  tenants: TenantWorkspace[];
  activeTenantId: string;
}

function isValidPersistedTenant(t: unknown): t is TenantWorkspace {
  if (!t || typeof t !== 'object') return false;
  const candidate = t as Record<string, unknown>;
  if (
    typeof candidate.tenantId !== 'string' ||
    typeof candidate.steps !== 'object' ||
    candidate.steps === null ||
    !Array.isArray(candidate.members) ||
    !Array.isArray(candidate.auditEvents) ||
    !Array.isArray(candidate.stagedInvites) ||
    !Array.isArray(candidate.quarantinedInvites) ||
    typeof candidate.security !== 'object' ||
    candidate.security === null ||
    typeof candidate.starter !== 'object' ||
    candidate.starter === null ||
    typeof candidate.delegations !== 'object' ||
    candidate.delegations === null
  ) {
    return false;
  }

  const steps = candidate.steps as Record<string, unknown>;
  const hasAllSteps = [1, 2, 3, 4, 5].every((n) => {
    const stepObj = steps[n] as Record<string, unknown> | undefined;
    return stepObj && typeof stepObj === 'object' && typeof stepObj.title === 'string';
  });

  const validCurrentStep =
    candidate.currentStep === 1 ||
    candidate.currentStep === 2 ||
    candidate.currentStep === 3 ||
    candidate.currentStep === 4 ||
    candidate.currentStep === 5;

  return hasAllSteps && validCurrentStep;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      if (
        Array.isArray(parsed.tenants) &&
        parsed.tenants.length > 0 &&
        parsed.tenants.every(isValidPersistedTenant)
      ) {
        const hasActive = parsed.tenants.some((t) => t.tenantId === parsed.activeTenantId);
        return {
          tenants: parsed.tenants,
          activeTenantId: hasActive ? parsed.activeTenantId : parsed.tenants[0].tenantId,
        };
      }
    }
  } catch {
    // Fallback to seeded workspace
  }
  const acme = createInitialAcmeTenant();
  return {
    tenants: [acme],
    activeTenantId: acme.tenantId,
  };
}

export interface ActionFeedback {
  type: 'success' | 'error' | 'warning';
  message: string;
}

export function useOnboardingStore() {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [simulatedRole, setSimulatedRole] = useState<Role>('Admin');
  const [feedback, setFeedback] = useState<ActionFeedback | null>(null);
  const [resetVersion, setResetVersion] = useState(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      setFeedback({
        type: 'warning',
        message:
          'Browser storage limit reached — latest changes are active in this session but could not be saved locally. Try using a smaller brand logo.',
      });
    }
  }, [state]);

  const activeTenant =
    state.tenants.find((t) => t.tenantId === state.activeTenantId) || state.tenants[0];

  const actor: ActorIdentity =
    simulatedRole === 'Admin'
      ? {
          userId: 'usr_arjun_01',
          name: 'Arjun Kapoor',
          email: activeTenant.slug ? `arjun@${activeTenant.security.verifiedDomain || `${activeTenant.slug}.com`}` : 'arjun@company.com',
          role: 'Admin',
          avatarUrl: ADMIN_AVATAR,
        }
      : simulatedRole === 'Member'
      ? {
          userId: 'usr_elena_03',
          name: 'Elena Ross',
          email: activeTenant.security.verifiedDomain ? `elena.ross@${activeTenant.security.verifiedDomain}` : 'elena.ross@acme.com',
          role: 'Member',
        }
      : {
          userId: 'usr_claire_07',
          name: 'Claire Bell',
          email: activeTenant.security.verifiedDomain ? `claire.bell@${activeTenant.security.verifiedDomain}` : 'claire.bell@acme.com',
          role: 'Viewer',
        };

  const notify = useCallback((type: ActionFeedback['type'], message: string) => {
    setFeedback({ type, message });
  }, []);

  const clearFeedback = useCallback(() => setFeedback(null), []);

  const makeAuditEvent = useCallback(
    (
      tenantId: string,
      eventType: AuditEventType,
      targetResourceId: string,
      previousValue: string,
      newValue: string,
      overrideActor?: Partial<ActorIdentity>
    ): AuditEvent => ({
      event_id: createAuditId(),
      tenant_id: tenantId,
      actor_user_id: overrideActor?.userId || actor.userId,
      actor_email: overrideActor?.email || actor.email,
      actor_role: overrideActor?.role || actor.role,
      event_type: eventType,
      target_resource_id: targetResourceId,
      previous_value: previousValue,
      new_value: newValue,
      ip_address: '198.51.100.42',
      user_agent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 72) : 'Vela-Client/1.0',
      UTC_timestamp: new Date().toISOString(),
    }),
    [actor]
  );

  const updateActiveTenant = useCallback(
    (updater: (tenant: TenantWorkspace) => TenantWorkspace) => {
      setState((prev) => ({
        ...prev,
        tenants: prev.tenants.map((t) =>
          t.tenantId === prev.activeTenantId ? updater(t) : t
        ),
      }));
    },
    []
  );

  const enforceRbac = useCallback(
    (action: RbacAction, targetResourceId: string): boolean => {
      const check = canPerformRbacAction(actor.role, action, activeTenant);
      if (!check.allowed) {
        const denyEvt = makeAuditEvent(
          activeTenant.tenantId,
          'RBAC_ACCESS_DENIED',
          targetResourceId,
          `attempted_action=${action}`,
          check.reason || 'HTTP 403 Forbidden'
        );
        updateActiveTenant((t) => ({
          ...t,
          auditEvents: [denyEvt, ...t.auditEvents],
        }));
        notify('error', check.reason || 'HTTP 403: Insufficient permissions.');
        return false;
      }
      return true;
    },
    [actor.role, activeTenant, makeAuditEvent, notify, updateActiveTenant]
  );

  const switchTenant = useCallback((tenantId: string) => {
    setState((prev) => ({ ...prev, activeTenantId: tenantId }));
    setFeedback(null);
  }, []);

  const createNewTenant = useCallback(() => {
    const suffix = Math.random().toString(36).slice(2, 7);
    const fresh = createBlankTenant(suffix);
    setState((prev) => ({
      tenants: [fresh, ...prev.tenants],
      activeTenantId: fresh.tenantId,
    }));
    setSimulatedRole('Admin');
    notify('success', 'New isolated tenant workspace initialized. Start at Step 1.');
  }, [notify]);

  const resetDemoWorkspace = useCallback(() => {
    const acme = createInitialAcmeTenant();
    setState({
      tenants: [acme],
      activeTenantId: acme.tenantId,
    });
    setSimulatedRole('Admin');
    setResetVersion((v) => v + 1);
    notify('success', 'Demo workspace reset to initial Acme Corp state.');
  }, [notify]);

  const setCurrentStep = useCallback(
    (step: StepNumber) => {
      updateActiveTenant((t) => ({ ...t, currentStep: step }));
    },
    [updateActiveTenant]
  );

  // Step 1: Provision Tenant & Lock Data Region
  const completeStep1 = useCallback(
    (payload: {
      name: string;
      slug: string;
      dataRegion: DataRegion;
      planTier: PlanTier;
      teamSizeBand: TeamSizeBand;
      primaryWorkflow: PrimaryWorkflow;
      brandAccent: string;
      brandLogoUrl?: string;
    }) => {
      if (!enforceRbac('edit_workspace_settings', activeTenant.tenantId)) return false;
      const now = new Date().toISOString();
      const initials = payload.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('') || 'WS';

      const effectiveSlug = activeTenant.regionLocked
        ? activeTenant.slug
        : payload.slug.trim().toLowerCase();
      const inferredDomain = `${effectiveSlug}.com`;

      updateActiveTenant((t) => {
        const lockedSlug = t.regionLocked ? t.slug : payload.slug.trim().toLowerCase();
        const lockedRegion = t.regionLocked ? t.dataRegion : payload.dataRegion;
        const events: AuditEvent[] = [];
        if (!t.regionLocked) {
          events.push(
            makeAuditEvent(
              t.tenantId,
              'WORKSPACE_UPDATED',
              t.tenantId,
              `slug=${t.slug || 'unset'}, region=${t.dataRegion}`,
              `name=${payload.name.trim()}, slug=${lockedSlug}.vela.io, region=${lockedRegion} (locked), tier=${payload.planTier}`
            )
          );
        } else {
          events.push(
            makeAuditEvent(
              t.tenantId,
              'WORKSPACE_UPDATED',
              t.tenantId,
              `name=${t.name}, tier=${t.planTier}`,
              `name=${payload.name.trim()}, tier=${payload.planTier}, workflow=${payload.primaryWorkflow}`
            )
          );
        }

        const nextSteps = {
          ...t.steps,
          1: {
            ...t.steps[1],
            status: 'done' as const,
            completedAt: t.steps[1].completedAt || now,
            summary: `Provisioned ${lockedSlug}.vela.io in ${lockedRegion} (locked)`,
          },
          2: {
            ...t.steps[2],
            status: t.steps[2].status === 'pending' ? ('active' as const) : t.steps[2].status,
          },
        };

        const syncedMembers = t.members.map((m) =>
          m.isCurrentUser && m.email === 'arjun@company.com'
            ? { ...m, email: `arjun@${t.security.verifiedDomain || inferredDomain}` }
            : m
        );

        const matchedTemplate =
          WORKFLOW_TEMPLATES.find((tpl) => tpl.workflow === payload.primaryWorkflow)?.id ||
          WORKFLOW_TEMPLATES[0].id;

        return {
          ...t,
          name: payload.name.trim(),
          slug: lockedSlug,
          dataRegion: lockedRegion,
          regionLocked: true,
          regionLockedAt: t.regionLockedAt || now,
          planTier: payload.planTier,
          teamSizeBand: payload.teamSizeBand,
          primaryWorkflow: payload.primaryWorkflow,
          brandInitials: initials,
          brandAccent: payload.brandAccent,
          brandLogoUrl: payload.brandLogoUrl,
          members: syncedMembers,
          starter: {
            ...t.starter,
            selectedTemplateId:
              t.steps[4].status === 'done' && t.starter.selectedTemplateId
                ? t.starter.selectedTemplateId
                : matchedTemplate,
          },
          security: {
            ...t.security,
            verifiedDomain: t.security.verifiedDomain || inferredDomain,
          },
          currentStep: 2,
          steps: nextSteps,
          auditEvents: [...events, ...t.auditEvents],
        };
      });

      notify(
        'success',
        activeTenant.regionLocked
          ? `Workspace profile updated for ${effectiveSlug}.vela.io.`
          : `Tenant namespace ${effectiveSlug}.vela.io provisioned and isolated.`
      );
      return true;
    },
    [
      activeTenant.regionLocked,
      activeTenant.slug,
      activeTenant.tenantId,
      enforceRbac,
      makeAuditEvent,
      notify,
      updateActiveTenant,
    ]
  );

  // Step 2: Update Security & Access Policy
  const saveSecurityPolicy = useCallback(
    (
      nextPolicy: SecurityPolicy,
      options?: { markComplete?: boolean; asDelegate?: { name: string; email: string } }
    ) => {
      if (!options?.asDelegate && !enforceRbac('edit_security_policy', 'security_policy')) {
        return false;
      }
      const sanitizedPolicy: SecurityPolicy = {
        ...nextPolicy,
        verifiedDomain: nextPolicy.verifiedDomain.trim().toLowerCase().replace(/^@/, ''),
        domainAutoJoin: nextPolicy.domainVerified ? nextPolicy.domainAutoJoin : false,
      };
      const now = new Date().toISOString();
      updateActiveTenant((t) => {
        const events: AuditEvent[] = [];
        const overrideActor = options?.asDelegate
          ? {
              userId: `dlg_${options.asDelegate.email.split('@')[0]}`,
              email: options.asDelegate.email,
              role: 'Admin' as Role,
            }
          : undefined;

        if (sanitizedPolicy.domainVerified && !t.security.domainVerified) {
          events.push(
            makeAuditEvent(
              t.tenantId,
              'DOMAIN_VERIFIED',
              `domain_${sanitizedPolicy.verifiedDomain}`,
              'verified=false',
              `verified=true, autoJoin=${sanitizedPolicy.domainAutoJoin ? sanitizedPolicy.autoJoinRole : 'disabled'}`,
              overrideActor
            )
          );
        }

        if (
          sanitizedPolicy.ssoEnabled &&
          (!t.security.ssoEnabled || sanitizedPolicy.ssoProvider !== t.security.ssoProvider)
        ) {
          events.push(
            makeAuditEvent(
              t.tenantId,
              'SSO_CONFIGURED',
              `sso_${sanitizedPolicy.ssoProvider || 'custom'}`,
              `ssoEnabled=${t.security.ssoEnabled}`,
              `ssoEnabled=true, provider=${sanitizedPolicy.ssoProvider}`,
              overrideActor
            )
          );
        }

        events.push(
          makeAuditEvent(
            t.tenantId,
            options?.asDelegate ? 'DELEGATED_STEP_COMPLETED' : 'SECURITY_POLICY_UPDATED',
            'step_2_security',
            `mfa=${t.security.mfaPolicy}, autoJoin=${t.security.domainAutoJoin}`,
            `mfa=${sanitizedPolicy.mfaPolicy}, domain=@${sanitizedPolicy.verifiedDomain || 'unverified'}, autoJoin=${sanitizedPolicy.domainAutoJoin}`,
            overrideActor
          )
        );

        const updatedDelegations = { ...t.delegations };
        if (options?.asDelegate && updatedDelegations[2]) {
          updatedDelegations[2] = {
            ...updatedDelegations[2],
            completedByDelegate: true,
            completedAt: now,
          };
        }

        const summaryParts: string[] = [];
        if (sanitizedPolicy.domainVerified && sanitizedPolicy.verifiedDomain) {
          summaryParts.push(`Verified @${sanitizedPolicy.verifiedDomain}`);
        }
        summaryParts.push(
          sanitizedPolicy.mfaPolicy === 'all_members'
            ? 'MFA for all'
            : sanitizedPolicy.mfaPolicy === 'admins_only'
            ? 'MFA for Admins'
            : 'MFA optional'
        );
        if (sanitizedPolicy.ssoEnabled && sanitizedPolicy.ssoProvider) {
          summaryParts.push(`${sanitizedPolicy.ssoProvider} SAML`);
        }

        const markDone = options?.markComplete ?? true;
        return {
          ...t,
          security: sanitizedPolicy,
          delegations: updatedDelegations,
          stagedInvites: revalidateStagingList(
            t.stagedInvites,
            sanitizedPolicy.verifiedDomain,
            t.members
          ),
          quarantinedInvites: revalidateStagingList(
            t.quarantinedInvites,
            sanitizedPolicy.verifiedDomain,
            t.members
          ),
          currentStep: markDone && !options?.asDelegate ? 3 : t.currentStep,
          steps: {
            ...t.steps,
            2: {
              ...t.steps[2],
              status: markDone ? 'done' : t.steps[2].status,
              completedAt: markDone ? now : t.steps[2].completedAt,
              summary: summaryParts.join(' + '),
            },
            3: {
              ...t.steps[3],
              status: markDone && t.steps[3].status === 'pending' ? 'active' : t.steps[3].status,
            },
          },
          auditEvents: [...events, ...t.auditEvents],
        };
      });

      notify(
        'success',
        options?.asDelegate
          ? `Delegated security setup completed by ${options.asDelegate.name}.`
          : 'Security & access policy saved and audited.'
      );
      return true;
    },
    [enforceRbac, makeAuditEvent, notify, updateActiveTenant]
  );

  // Delegate Step 2 or Step 4
  const delegateStep = useCallback(
    (step: 2 | 4, delegateName: string, delegateEmail: string, delegateRoleLabel: string) => {
      if (!enforceRbac('delegate_step', `step_${step}`)) return false;
      if (!delegateName.trim() || !isValidEmailStrict(delegateEmail)) {
        notify('error', 'Enter a valid colleague name and work email to delegate this step.');
        return false;
      }
      const now = new Date().toISOString();
      const token = `dlg_s${step}_${Math.random().toString(36).slice(2, 10)}`;

      updateActiveTenant((t) => {
        const evt = makeAuditEvent(
          t.tenantId,
          'STEP_DELEGATED',
          `step_${step}`,
          `owner=${actor.email}`,
          `delegate=${delegateEmail} (${delegateRoleLabel}), scope=step_${step}`
        );

        return {
          ...t,
          delegations: {
            ...t.delegations,
            [step]: {
              step,
              delegateName: delegateName.trim(),
              delegateEmail: delegateEmail.trim().toLowerCase(),
              delegateRoleLabel: delegateRoleLabel.trim() || (step === 2 ? 'IT / Security Lead' : 'Ops Lead'),
              magicLinkToken: token,
              delegatedAt: now,
              completedByDelegate: false,
            },
          },
          auditEvents: [evt, ...t.auditEvents],
        };
      });

      notify('success', `Scoped magic-link sent to ${delegateEmail} for Step ${step}.`);
      return true;
    },
    [actor.email, enforceRbac, makeAuditEvent, notify, updateActiveTenant]
  );

  // Step 3: Stage, Edit, Dispatch, Quarantine
  const setStagedInvites = useCallback(
    (rows: StagedInviteRow[]) => {
      updateActiveTenant((t) => ({
        ...t,
        stagedInvites: revalidateStagingList(rows, t.security.verifiedDomain, t.members),
      }));
    },
    [updateActiveTenant]
  );

  const dispatchValidStagedInvites = useCallback(
    (continueToNextStep: boolean) => {
      // Freshly revalidate against current members to guarantee zero duplicate dispatches
      const freshlyValidated = revalidateStagingList(
        activeTenant.stagedInvites,
        activeTenant.security.verifiedDomain,
        activeTenant.members
      );
      const dispatchable = freshlyValidated.filter(
        (r) => r.status === 'valid' || r.status === 'warning'
      );
      const invalidRows = freshlyValidated.filter((r) => r.status === 'error');

      const hasAdminInvite = dispatchable.some((r) => r.role === 'Admin');
      if (hasAdminInvite && !enforceRbac('invite_admins', 'invite_batch')) return false;
      if (!enforceRbac('invite_members', 'invite_batch')) return false;

      if (dispatchable.length === 0) {
        notify('warning', 'No valid staged invites to send. Fix invalid rows or add teammates first.');
        return false;
      }

      const now = new Date().toISOString();
      const batchNonce = Math.random().toString(36).slice(2, 6);
      const newMembers: TenantMember[] = dispatchable.map((row, idx) => ({
        id: `mem_${Date.now()}_${batchNonce}_${idx}`,
        tenantId: activeTenant.tenantId,
        email: row.email.toLowerCase(),
        fullName: row.fullName || row.email.split('@')[0],
        role: row.role,
        inviteStatus: 'Pending',
        invitedAt: now,
      }));

      updateActiveTenant((t) => {
        const mergedMembers = [...t.members, ...newMembers];
        const accepted = mergedMembers.filter((m) => m.inviteStatus === 'Accepted').length;
        const pending = mergedMembers.filter((m) => m.inviteStatus === 'Pending').length;
        const bounced = mergedMembers.filter((m) => m.inviteStatus === 'Bounced').length;

        const roleCounts = newMembers.reduce<Record<Role, number>>(
          (acc, m) => {
            acc[m.role] += 1;
            return acc;
          },
          { Admin: 0, Member: 0, Viewer: 0 }
        );

        const evt = makeAuditEvent(
          t.tenantId,
          'INVITE_BATCH_SENT',
          `batch_${Date.now().toString(36)}`,
          `members=${t.members.length}`,
          `dispatched=${newMembers.length} (${roleCounts.Admin} Admin, ${roleCounts.Member} Member, ${roleCounts.Viewer} Viewer); quarantined=${invalidRows.length}`
        );

        return {
          ...t,
          members: mergedMembers,
          stagedInvites: [],
          quarantinedInvites: revalidateStagingList(
            [...invalidRows, ...t.quarantinedInvites],
            t.security.verifiedDomain,
            mergedMembers
          ),
          currentStep: continueToNextStep && invalidRows.length === 0 ? 4 : t.currentStep,
          steps: {
            ...t.steps,
            3: {
              ...t.steps[3],
              status: 'done',
              completedAt: now,
              summary: `${accepted} Accepted · ${pending} Pending · ${bounced} Bounced`,
            },
            4: {
              ...t.steps[4],
              status:
                continueToNextStep && t.steps[4].status === 'pending'
                  ? 'active'
                  : t.steps[4].status,
            },
          },
          auditEvents: [evt, ...t.auditEvents],
        };
      });

      if (invalidRows.length > 0) {
        notify(
          'warning',
          `Sent ${newMembers.length} valid invite${newMembers.length === 1 ? '' : 's'}. ${invalidRows.length} invalid row${invalidRows.length === 1 ? '' : 's'} moved to the Quarantine Drawer.`
        );
      } else {
        notify(
          'success',
          `Dispatched ${newMembers.length} invite${newMembers.length === 1 ? '' : 's'} with assigned RBAC roles.`
        );
      }
      return true;
    },
    [
      activeTenant.members,
      activeTenant.security.verifiedDomain,
      activeTenant.stagedInvites,
      activeTenant.tenantId,
      enforceRbac,
      makeAuditEvent,
      notify,
      updateActiveTenant,
    ]
  );

  const updateQuarantinedInvites = useCallback(
    (rows: StagedInviteRow[]) => {
      updateActiveTenant((t) => ({
        ...t,
        quarantinedInvites: revalidateStagingList(rows, t.security.verifiedDomain, t.members),
      }));
    },
    [updateActiveTenant]
  );

  const dispatchFixedQuarantined = useCallback(() => {
    const freshlyValidated = revalidateStagingList(
      activeTenant.quarantinedInvites,
      activeTenant.security.verifiedDomain,
      activeTenant.members
    );
    const fixed = freshlyValidated.filter(
      (r) => r.status === 'valid' || r.status === 'warning'
    );
    const remaining = freshlyValidated.filter((r) => r.status === 'error');
    if (fixed.length === 0) {
      notify('warning', 'Fix at least one quarantined row before dispatching.');
      return false;
    }
    const hasAdminInvite = fixed.some((r) => r.role === 'Admin');
    if (hasAdminInvite && !enforceRbac('invite_admins', 'quarantine_dispatch')) return false;
    if (!enforceRbac('invite_members', 'quarantine_dispatch')) return false;

    const now = new Date().toISOString();
    const batchNonce = Math.random().toString(36).slice(2, 6);
    const newMembers: TenantMember[] = fixed.map((row, idx) => ({
      id: `mem_q_${Date.now()}_${batchNonce}_${idx}`,
      tenantId: activeTenant.tenantId,
      email: row.email.toLowerCase(),
      fullName: row.fullName || row.email.split('@')[0],
      role: row.role,
      inviteStatus: 'Pending',
      invitedAt: now,
    }));

    updateActiveTenant((t) => {
      const merged = [...t.members, ...newMembers];
      const accepted = merged.filter((m) => m.inviteStatus === 'Accepted').length;
      const pending = merged.filter((m) => m.inviteStatus === 'Pending').length;
      const bounced = merged.filter((m) => m.inviteStatus === 'Bounced').length;
      const evt = makeAuditEvent(
        t.tenantId,
        'INVITE_BATCH_SENT',
        'quarantine_retry',
        `quarantined=${t.quarantinedInvites.length}`,
        `dispatched_fixed=${newMembers.length}, remaining_quarantined=${remaining.length}`
      );
      return {
        ...t,
        members: merged,
        stagedInvites: revalidateStagingList(
          t.stagedInvites,
          t.security.verifiedDomain,
          merged
        ),
        quarantinedInvites: revalidateStagingList(
          remaining,
          t.security.verifiedDomain,
          merged
        ),
        steps: {
          ...t.steps,
          3: {
            ...t.steps[3],
            summary: `${accepted} Accepted · ${pending} Pending · ${bounced} Bounced`,
          },
        },
        auditEvents: [evt, ...t.auditEvents],
      };
    });

    notify('success', `Dispatched ${fixed.length} fixed invite${fixed.length === 1 ? '' : 's'} from Quarantine.`);
    return true;
  }, [
    activeTenant.members,
    activeTenant.quarantinedInvites,
    activeTenant.security.verifiedDomain,
    activeTenant.tenantId,
    enforceRbac,
    makeAuditEvent,
    notify,
    updateActiveTenant,
  ]);

  const skipOrContinueStep3 = useCallback(() => {
    const now = new Date().toISOString();
    updateActiveTenant((t) => {
      const hasMultipleMembers = t.members.length > 1;
      const nextStep3Status =
        t.steps[3].status === 'done'
          ? ('done' as const)
          : hasMultipleMembers
          ? ('done' as const)
          : ('skipped' as const);

      const accepted = t.members.filter((m) => m.inviteStatus === 'Accepted').length;
      const pending = t.members.filter((m) => m.inviteStatus === 'Pending').length;
      const bounced = t.members.filter((m) => m.inviteStatus === 'Bounced').length;

      return {
        ...t,
        currentStep: 4,
        steps: {
          ...t.steps,
          3: {
            ...t.steps[3],
            status: nextStep3Status,
            completedAt: nextStep3Status === 'done' ? t.steps[3].completedAt || now : undefined,
            summary: hasMultipleMembers
              ? `${accepted} Accepted · ${pending} Pending · ${bounced} Bounced`
              : 'Solo Admin active — invite teammates anytime from Team & RBAC',
          },
          4: {
            ...t.steps[4],
            status: t.steps[4].status === 'pending' ? ('active' as const) : t.steps[4].status,
          },
        },
      };
    });
  }, [updateActiveTenant]);

  // Step 4: Starter Templates & Integrations
  const saveStarterConfig = useCallback(
    (payload: {
      selectedTemplateId: string;
      connectedIntegrations: string[];
      slackChannel: string;
      skip?: boolean;
      asDelegate?: { name: string; email: string };
    }) => {
      if (!payload.asDelegate && !enforceRbac('configure_templates', 'step_4_starter')) {
        return false;
      }
      const now = new Date().toISOString();

      updateActiveTenant((t) => {
        const overrideActor = payload.asDelegate
          ? {
              userId: `dlg_${payload.asDelegate.email.split('@')[0]}`,
              email: payload.asDelegate.email,
              role: 'Admin' as Role,
            }
          : undefined;

        const evt = makeAuditEvent(
          t.tenantId,
          payload.asDelegate
            ? 'DELEGATED_STEP_COMPLETED'
            : payload.connectedIntegrations.length > t.starter.connectedIntegrations.length
            ? 'INTEGRATION_CONNECTED'
            : 'TEMPLATE_APPLIED',
          payload.selectedTemplateId || 'step_4',
          `template=${t.starter.selectedTemplateId || 'none'}, integrations=[${t.starter.connectedIntegrations.join(',')}]`,
          payload.skip
            ? 'skippedForLaunch=true'
            : `template=${payload.selectedTemplateId}, integrations=[${payload.connectedIntegrations.join(',')}]`,
          overrideActor
        );

        const updatedDelegations = { ...t.delegations };
        if (payload.asDelegate && updatedDelegations[4]) {
          updatedDelegations[4] = {
            ...updatedDelegations[4],
            completedByDelegate: true,
            completedAt: now,
          };
        }

        return {
          ...t,
          delegations: updatedDelegations,
          starter: {
            selectedTemplateId: payload.selectedTemplateId,
            connectedIntegrations: payload.connectedIntegrations,
            slackChannel: payload.slackChannel,
            skippedForLaunch: Boolean(payload.skip),
          },
          currentStep: payload.asDelegate ? t.currentStep : 5,
          steps: {
            ...t.steps,
            4: {
              ...t.steps[4],
              status: payload.skip ? 'skipped' : 'done',
              completedAt: payload.skip ? undefined : now,
              summary: payload.skip
                ? 'Skipped for launch (can set later)'
                : `${payload.connectedIntegrations.length} integration${payload.connectedIntegrations.length === 1 ? '' : 's'} connected · Starter template seeded`,
            },
            5: {
              ...t.steps[5],
              status: t.steps[5].status === 'pending' ? 'active' : t.steps[5].status,
            },
          },
          auditEvents: [evt, ...t.auditEvents],
        };
      });

      notify(
        'success',
        payload.asDelegate
          ? `Delegated starter configuration completed by ${payload.asDelegate.name}.`
          : payload.skip
          ? 'Step 4 skipped for launch — you can configure integrations anytime from Settings.'
          : 'Starter workflow template and integrations applied.'
      );
      return true;
    },
    [enforceRbac, makeAuditEvent, notify, updateActiveTenant]
  );

  const exportAuditCsvAuthorized = useCallback(() => {
    if (!enforceRbac('view_audit_log', 'audit_csv_export')) return false;
    exportAuditEventsToCsv(activeTenant.auditEvents, activeTenant.slug);
    return true;
  }, [activeTenant.auditEvents, activeTenant.slug, enforceRbac]);

  // Step 5: Go-Live Activation
  const activateWorkspace = useCallback(() => {
    if (!enforceRbac('activate_workspace', activeTenant.tenantId)) return false;
    if (activeTenant.isLive) return false;
    const readiness = computeReadiness(activeTenant);
    if (!readiness.allRequiredGatesReadyForLaunch) {
      notify(
        'error',
        readiness.launchBlockers[0] || 'Complete all required launch gates before activating.'
      );
      return false;
    }
    const now = new Date().toISOString();
    const snapshotHash = `sha256:${Math.random().toString(16).slice(2, 10)}${Date.now().toString(16)}`;

    updateActiveTenant((t) => {
      const evt = makeAuditEvent(
        t.tenantId,
        'WORKSPACE_ACTIVATED',
        t.tenantId,
        'isLive=false',
        `isLive=true, auditSnapshot=${snapshotHash}, members=${t.members.length}`
      );
      return {
        ...t,
        isLive: true,
        activatedAt: now,
        auditSnapshotHash: snapshotHash,
        steps: {
          ...t.steps,
          5: {
            ...t.steps[5],
            status: 'done',
            completedAt: now,
            summary: `Live workspace activated · Snapshot ${snapshotHash.slice(0, 15)}`,
          },
        },
        auditEvents: [evt, ...t.auditEvents],
      };
    });

    notify('success', `${activeTenant.name || 'Workspace'} is now live! Initial onboarding audit snapshot locked.`);
    return true;
  }, [activeTenant, enforceRbac, makeAuditEvent, notify, updateActiveTenant]);

  // Member & Invite Actions (Resend, Fix Bounced, Simulate Accept, Simulate Bounce, Role Update w/ Last-Admin Protection, Remove)
  const resendPendingInvites = useCallback(
    (memberId?: string) => {
      if (!enforceRbac('invite_members', memberId || 'pending_reminders')) return false;
      const now = new Date().toISOString();
      const targetIds = memberId
        ? [memberId]
        : activeTenant.members.filter((m) => m.inviteStatus === 'Pending').map((m) => m.id);

      if (targetIds.length === 0) {
        notify('warning', 'No pending invites to remind.');
        return false;
      }

      updateActiveTenant((t) => {
        const evt = makeAuditEvent(
          t.tenantId,
          'INVITE_RESENT',
          memberId || `batch_remind_${targetIds.length}`,
          'reminder=pending',
          `resent=${targetIds.length} invite(s)`
        );
        return {
          ...t,
          members: t.members.map((m) =>
            targetIds.includes(m.id) ? { ...m, lastRemindedAt: now } : m
          ),
          auditEvents: [evt, ...t.auditEvents],
        };
      });

      notify('success', `Sent invite reminder to ${targetIds.length} pending teammate${targetIds.length === 1 ? '' : 's'}.`);
      return true;
    },
    [activeTenant.members, enforceRbac, makeAuditEvent, notify, updateActiveTenant]
  );

  const fixAndResendBounced = useCallback(
    (memberId: string, correctedEmail: string) => {
      if (!enforceRbac('invite_members', memberId)) return false;
      const target = activeTenant.members.find((m) => m.id === memberId);
      if (!target) return false;
      const normalizedEmail = correctedEmail.trim().toLowerCase();
      if (!isValidEmailStrict(normalizedEmail)) {
        notify('error', 'Enter a valid email address before re-sending.');
        return false;
      }
      const duplicate = activeTenant.members.find(
        (m) => m.id !== memberId && m.email.toLowerCase() === normalizedEmail
      );
      if (duplicate) {
        notify('error', `"${normalizedEmail}" already belongs to ${duplicate.fullName} in this workspace.`);
        return false;
      }
      const now = new Date().toISOString();

      updateActiveTenant((t) => {
        const updatedMembers = t.members.map((m) =>
          m.id === memberId
            ? {
                ...m,
                email: normalizedEmail,
                inviteStatus: 'Pending' as const,
                bounceReason: undefined,
                lastRemindedAt: now,
              }
            : m
        );
        const accepted = updatedMembers.filter((m) => m.inviteStatus === 'Accepted').length;
        const pending = updatedMembers.filter((m) => m.inviteStatus === 'Pending').length;
        const bounced = updatedMembers.filter((m) => m.inviteStatus === 'Bounced').length;

        const evt = makeAuditEvent(
          t.tenantId,
          'INVITE_FIXED_RESENT',
          memberId,
          `email=${target.email}, status=Bounced`,
          `email=${normalizedEmail}, status=Pending`
        );

        return {
          ...t,
          members: updatedMembers,
          stagedInvites: revalidateStagingList(
            t.stagedInvites,
            t.security.verifiedDomain,
            updatedMembers
          ),
          quarantinedInvites: revalidateStagingList(
            t.quarantinedInvites,
            t.security.verifiedDomain,
            updatedMembers
          ),
          steps: {
            ...t.steps,
            3: {
              ...t.steps[3],
              summary: `${accepted} Accepted · ${pending} Pending · ${bounced} Bounced`,
            },
          },
          auditEvents: [evt, ...t.auditEvents],
        };
      });

      notify('success', `Updated email to ${normalizedEmail} and re-sent invite.`);
      return true;
    },
    [activeTenant.members, enforceRbac, makeAuditEvent, notify, updateActiveTenant]
  );

  const simulateMemberAcceptance = useCallback(
    (memberId: string) => {
      const target = activeTenant.members.find((m) => m.id === memberId);
      if (!target || target.inviteStatus !== 'Pending') return;
      const now = new Date().toISOString();

      updateActiveTenant((t) => {
        const updatedMembers = t.members.map((m) =>
          m.id === memberId ? { ...m, inviteStatus: 'Accepted' as const, acceptedAt: now } : m
        );
        const accepted = updatedMembers.filter((m) => m.inviteStatus === 'Accepted').length;
        const pending = updatedMembers.filter((m) => m.inviteStatus === 'Pending').length;
        const bounced = updatedMembers.filter((m) => m.inviteStatus === 'Bounced').length;

        const evt = makeAuditEvent(
          t.tenantId,
          'INVITE_ACCEPTED',
          memberId,
          'status=Pending',
          `status=Accepted (${target.email})`,
          { userId: memberId, email: target.email, role: target.role }
        );

        return {
          ...t,
          members: updatedMembers,
          steps: {
            ...t.steps,
            3: {
              ...t.steps[3],
              summary: `${accepted} Accepted · ${pending} Pending · ${bounced} Bounced`,
            },
          },
          auditEvents: [evt, ...t.auditEvents],
        };
      });
      notify('success', `${target.fullName} accepted their invite and joined as ${target.role}.`);
    },
    [activeTenant.members, makeAuditEvent, notify, updateActiveTenant]
  );

  const simulateBounceWebhook = useCallback(
    (memberId: string) => {
      const target = activeTenant.members.find((m) => m.id === memberId);
      if (!target || target.inviteStatus !== 'Pending') return;

      updateActiveTenant((t) => {
        const updatedMembers = t.members.map((m) =>
          m.id === memberId
            ? {
                ...m,
                inviteStatus: 'Bounced' as const,
                bounceReason: '550 5.1.1 Delivery bounce webhook: recipient address rejected',
              }
            : m
        );
        const accepted = updatedMembers.filter((m) => m.inviteStatus === 'Accepted').length;
        const pending = updatedMembers.filter((m) => m.inviteStatus === 'Pending').length;
        const bounced = updatedMembers.filter((m) => m.inviteStatus === 'Bounced').length;

        const evt = makeAuditEvent(
          t.tenantId,
          'INVITE_BOUNCED',
          memberId,
          'status=Pending',
          `status=Bounced (${target.email})`,
          { userId: 'sys_webhook', email: 'mailer-daemon@vela.io', role: 'Admin' }
        );

        return {
          ...t,
          members: updatedMembers,
          steps: {
            ...t.steps,
            3: {
              ...t.steps[3],
              summary: `${accepted} Accepted · ${pending} Pending · ${bounced} Bounced`,
            },
          },
          auditEvents: [evt, ...t.auditEvents],
        };
      });
      notify('warning', `SMTP webhook flagged ${target.email} as Bounced — Check Email.`);
    },
    [activeTenant.members, makeAuditEvent, notify, updateActiveTenant]
  );

  const updateMemberRole = useCallback(
    (memberId: string, newRole: Role) => {
      if (!enforceRbac('change_roles', memberId)) return false;
      const target = activeTenant.members.find((m) => m.id === memberId);
      if (!target || target.role === newRole) return false;

      // NFR 3.3: Last-Admin Lockout Protection
      const activeAdmins = activeTenant.members.filter(
        (m) => m.role === 'Admin' && m.inviteStatus === 'Accepted'
      );
      if (
        target.role === 'Admin' &&
        target.inviteStatus === 'Accepted' &&
        newRole !== 'Admin' &&
        activeAdmins.length <= 1
      ) {
        notify(
          'error',
          'Last-Admin Lockout Protection: Promote another active teammate to Admin before downgrading the sole Workspace Admin.'
        );
        return false;
      }

      updateActiveTenant((t) => {
        const evt = makeAuditEvent(
          t.tenantId,
          'ROLE_UPDATED',
          memberId,
          `role=${target.role}`,
          `role=${newRole} (${target.email})`
        );
        return {
          ...t,
          members: t.members.map((m) => (m.id === memberId ? { ...m, role: newRole } : m)),
          auditEvents: [evt, ...t.auditEvents],
        };
      });

      notify('success', `Updated ${target.fullName}'s role from ${target.role} to ${newRole}.`);
      return true;
    },
    [activeTenant.members, enforceRbac, makeAuditEvent, notify, updateActiveTenant]
  );

  const removeMember = useCallback(
    (memberId: string) => {
      if (!enforceRbac('remove_members', memberId)) return false;
      const target = activeTenant.members.find((m) => m.id === memberId);
      if (!target) return false;

      const activeAdmins = activeTenant.members.filter(
        (m) => m.role === 'Admin' && m.inviteStatus === 'Accepted'
      );
      if (
        target.role === 'Admin' &&
        target.inviteStatus === 'Accepted' &&
        activeAdmins.length <= 1
      ) {
        notify(
          'error',
          'Last-Admin Lockout Protection: Cannot remove the sole active Workspace Admin.'
        );
        return false;
      }

      updateActiveTenant((t) => {
        const remaining = t.members.filter((m) => m.id !== memberId);
        const accepted = remaining.filter((m) => m.inviteStatus === 'Accepted').length;
        const pending = remaining.filter((m) => m.inviteStatus === 'Pending').length;
        const bounced = remaining.filter((m) => m.inviteStatus === 'Bounced').length;
        const evt = makeAuditEvent(
          t.tenantId,
          'MEMBER_REMOVED',
          memberId,
          `email=${target.email}, role=${target.role}`,
          'removed=true'
        );
        return {
          ...t,
          members: remaining,
          stagedInvites: revalidateStagingList(
            t.stagedInvites,
            t.security.verifiedDomain,
            remaining
          ),
          quarantinedInvites: revalidateStagingList(
            t.quarantinedInvites,
            t.security.verifiedDomain,
            remaining
          ),
          steps: {
            ...t.steps,
            3: {
              ...t.steps[3],
              summary: `${accepted} Accepted · ${pending} Pending · ${bounced} Bounced`,
            },
          },
          auditEvents: [evt, ...t.auditEvents],
        };
      });

      notify('success', `Removed ${target.email} from ${activeTenant.name || 'workspace'}.`);
      return true;
    },
    [activeTenant.members, activeTenant.name, enforceRbac, makeAuditEvent, notify, updateActiveTenant]
  );

  const toggleOpenMemberInvites = useCallback(
    (enabled: boolean) => {
      if (!enforceRbac('edit_security_policy', 'open_member_invites')) return false;
      updateActiveTenant((t) => {
        const evt = makeAuditEvent(
          t.tenantId,
          'SECURITY_POLICY_UPDATED',
          'open_member_invites',
          `openMemberInvites=${t.security.openMemberInvites}`,
          `openMemberInvites=${enabled}`
        );
        return {
          ...t,
          security: { ...t.security, openMemberInvites: enabled },
          auditEvents: [evt, ...t.auditEvents],
        };
      });
      notify(
        'success',
        enabled
          ? 'Standard Members can now invite other Standard Members.'
          : 'Restricted team invites to Workspace Admins only.'
      );
      return true;
    },
    [enforceRbac, makeAuditEvent, notify, updateActiveTenant]
  );

  const toggleDomainAutoJoinQuick = useCallback(
    (enabled: boolean, autoJoinRole: 'Member' | 'Viewer') => {
      if (!enforceRbac('edit_security_policy', 'domain_auto_join')) return false;
      updateActiveTenant((t) => {
        const evt = makeAuditEvent(
          t.tenantId,
          'SECURITY_POLICY_UPDATED',
          'domain_auto_join',
          `domainAutoJoin=${t.security.domainAutoJoin}, role=${t.security.autoJoinRole}`,
          `domainAutoJoin=${enabled}, role=${autoJoinRole}`
        );
        return {
          ...t,
          security: {
            ...t.security,
            domainAutoJoin: enabled,
            autoJoinRole,
          },
          auditEvents: [evt, ...t.auditEvents],
        };
      });
      notify(
        'success',
        enabled
          ? `Verified domain auto-join enabled (default role: ${autoJoinRole}).`
          : 'Verified domain auto-join disabled.'
      );
      return true;
    },
    [enforceRbac, makeAuditEvent, notify, updateActiveTenant]
  );

  return {
    tenants: state.tenants,
    activeTenant,
    actor,
    simulatedRole,
    setSimulatedRole,
    feedback,
    clearFeedback,
    notify,
    resetVersion,
    switchTenant,
    createNewTenant,
    resetDemoWorkspace,
    setCurrentStep,
    completeStep1,
    saveSecurityPolicy,
    delegateStep,
    setStagedInvites,
    dispatchValidStagedInvites,
    updateQuarantinedInvites,
    dispatchFixedQuarantined,
    skipOrContinueStep3,
    saveStarterConfig,
    exportAuditCsvAuthorized,
    activateWorkspace,
    resendPendingInvites,
    fixAndResendBounced,
    simulateMemberAcceptance,
    simulateBounceWebhook,
    updateMemberRole,
    removeMember,
    toggleOpenMemberInvites,
    toggleDomainAutoJoinQuick,
  };
}
