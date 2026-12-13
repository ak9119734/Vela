import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Mail,
  Rocket,
  Send,
  UserCheck,
} from 'lucide-react';
import { ActiveNavView, Role, StepNumber, TenantWorkspace } from '../../types/onboarding';
import {
  computeReadiness,
  getStepOwnerLabel,
  isStepRequired,
} from '../../utils/onboardingMetrics';
import { formatUtcTimestamp, isValidEmailStrict } from '../../utils/validation';

interface GoLiveStatusViewProps {
  tenant: TenantWorkspace;
  currentRole: Role;
  onEditStep: (step: StepNumber) => void;
  onNavigateView: (view: ActiveNavView) => void;
  onResendAllPending: () => boolean;
  onFixBounced: (memberId: string, newEmail: string) => boolean;
  onSimulateAccept: (memberId: string) => void;
  onExportAuditCsv: () => boolean;
  onActivateWorkspace: () => boolean;
}

export const GoLiveStatusView: React.FC<GoLiveStatusViewProps> = ({
  tenant,
  currentRole,
  onEditStep,
  onNavigateView,
  onResendAllPending,
  onFixBounced,
  onSimulateAccept,
  onExportAuditCsv,
  onActivateWorkspace,
}) => {
  const readiness = computeReadiness(tenant);
  const [fixingMemberId, setFixingMemberId] = useState<string | null>(null);
  const [correctedEmail, setCorrectedEmail] = useState('');

  const bouncedMembers = tenant.members.filter((m) => m.inviteStatus === 'Bounced');
  const pendingMembers = tenant.members.filter((m) => m.inviteStatus === 'Pending');

  const checklistSteps: StepNumber[] = [1, 2, 3, 4];

  const startFixBounce = (id: string, currentEmail: string) => {
    setFixingMemberId(id);
    // Suggest smart correction if .co typo on .com domain
    const corpDomain = tenant.security.verifiedDomain;
    if (corpDomain && currentEmail.includes('@') && !currentEmail.endsWith(`@${corpDomain}`)) {
      const local = currentEmail.split('@')[0];
      setCorrectedEmail(`${local}@${corpDomain}`);
    } else {
      setCorrectedEmail(currentEmail);
    }
  };

  const submitFixBounce = (id: string) => {
    if (!isValidEmailStrict(correctedEmail)) return;
    const ok = onFixBounced(id, correctedEmail);
    if (ok) {
      setFixingMemberId(null);
      setCorrectedEmail('');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header matching Wireframe Screen 2 */}
      <div className="border-b border-[#E2E8F0] pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#64748B]">
            Onboarding & Go-Live Status <span aria-hidden="true">·</span> {tenant.planTier} Tier{' '}
            <span aria-hidden="true">·</span> {tenant.dataRegion}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#0F172A]">
            {tenant.name || 'Untitled Workspace'}
          </h1>
        </div>
        <div className="text-right">
          <div className="text-xs text-[#64748B]">Workspace URL</div>
          <div className="mt-0.5 text-sm font-mono font-medium text-[#0F172A]">
            {tenant.slug ? `${tenant.slug}.vela.io` : 'Pending reservation'}
          </div>
        </div>
      </div>

      {tenant.isLive && (
        <div className="p-4 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2.5 text-[#166534] font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Live workspace activated{' '}
              {tenant.activatedAt ? `on ${formatUtcTimestamp(tenant.activatedAt)}` : ''}.
            </span>
          </div>
          <span className="font-mono text-xs text-[#15803D]">{tenant.auditSnapshotHash}</span>
        </div>
      )}

      {/* 4-Column Flat KPI Strip */}
      <section
        aria-label="Go-live readiness metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-[#E2E8F0] rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E2E8F0]"
      >
        <div className="p-5">
          <div className="text-xs font-medium text-[#64748B]">Overall readiness</div>
          <div className="mt-2 text-2xl font-semibold text-[#0F172A] font-mono tabular-nums">
            {readiness.readinessPercent}% Ready
          </div>
          <div className="mt-1 text-xs text-[#475569] tabular-nums">
            {readiness.completedRequiredCount} of {readiness.totalRequiredCount} req. steps
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#64748B]">Est. time remaining</div>
          <div className="mt-2 text-2xl font-semibold text-[#0F172A] font-mono tabular-nums">
            {readiness.estMinutesRemaining === 0
              ? '0 mins'
              : `~${readiness.estMinutesRemaining} mins`}
          </div>
          <div className="mt-1 text-xs text-[#475569] tabular-nums">
            {readiness.remainingStepsCount === 0
              ? 'All launch steps complete'
              : `${readiness.remainingStepsCount} step${readiness.remainingStepsCount === 1 ? '' : 's'} remaining`}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#64748B]">Team activation</div>
          <div className="mt-2 text-2xl font-semibold text-[#0F172A] font-mono tabular-nums">
            {readiness.acceptedCount} / {readiness.totalMembersCount} Joined
          </div>
          <div className="mt-1 text-xs text-[#475569] tabular-nums">
            {readiness.pendingCount} Pending
            {readiness.bouncedCount > 0 && (
              <>
                {' '}
                <span aria-hidden="true">·</span>{' '}
                <span className="text-[#B91C1C] font-medium">
                  {readiness.bouncedCount} Bounced
                </span>
              </>
            )}
          </div>
        </div>

        <div className="p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-[#64748B]">Audit events</div>
            <div className="mt-2 text-2xl font-semibold text-[#0F172A] font-mono tabular-nums">
              {tenant.auditEvents.length} Logged
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateView('audit')}
            className="mt-1 text-left text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
          >
            View full audit log
          </button>
        </div>
      </section>

      {/* Setup Checklist & Ownership Table */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0F172A]">Setup checklist & ownership</h2>
          <span className="text-xs text-[#64748B]">
            Required gates dynamically reflect your {tenant.planTier} tier
          </span>
        </div>

        <div className="border border-[#E2E8F0] rounded-lg bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
                <tr className="text-[11px] font-semibold text-[#475569]">
                  <th className="py-3 px-4 w-28">Status</th>
                  <th className="py-3 px-4">Setup Step</th>
                  <th className="py-3 px-4">Owner</th>
                  <th className="py-3 px-4 w-24 text-right">Est.</th>
                  <th className="py-3 px-4 w-28 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {checklistSteps.map((stepNum) => {
                  const meta = tenant.steps[stepNum];
                  const required = isStepRequired(stepNum, tenant);
                  const owner = getStepOwnerLabel(stepNum, tenant);
                  const actionLabel =
                    stepNum === 1
                      ? 'Edit'
                      : stepNum === 2
                      ? meta.status === 'done'
                        ? 'View'
                        : 'Configure'
                      : stepNum === 3
                      ? 'Manage'
                      : 'Configure';

                  return (
                    <tr key={stepNum} className="hover:bg-[#F8FAFC]">
                      <td className="py-3.5 px-4 align-top">
                        {meta.status === 'done' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D]">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Done
                          </span>
                        )}
                        {meta.status === 'active' && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8]">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            Active
                          </span>
                        )}
                        {meta.status === 'skipped' && (
                          <span className="text-xs font-medium text-[#64748B]">
                            {required ? 'Skipped' : 'Optional'}
                          </span>
                        )}
                        {meta.status === 'pending' && (
                          <span className="text-xs font-medium text-[#B45309]">Pending</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 align-top">
                        <div className="font-medium text-[#0F172A]">
                          {stepNum}. {meta.title}
                          {stepNum === 1 && tenant.regionLocked ? ` (${tenant.dataRegion})` : ''}
                        </div>
                        <div className="mt-0.5 text-xs text-[#64748B]">
                          {meta.summary}
                          {meta.completedAt && (
                            <>
                              {' '}
                              <span aria-hidden="true">·</span> Completed{' '}
                              <span className="font-mono tabular-nums">
                                {formatUtcTimestamp(meta.completedAt)}
                              </span>
                            </>
                          )}
                          {!meta.completedAt && (
                            <>
                              {' '}
                              <span aria-hidden="true">·</span>{' '}
                              {meta.status === 'skipped'
                                ? 'Skipped for now'
                                : required
                                ? 'Required for launch'
                                : 'Optional'}
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 align-top text-xs text-[#334155]">{owner}</td>
                      <td className="py-3.5 px-4 align-top text-right text-xs font-mono text-[#475569] tabular-nums whitespace-nowrap">
                        {meta.estMinutes} mins
                      </td>
                      <td className="py-3.5 px-4 align-top text-right">
                        <button
                          type="button"
                          onClick={() => onEditStep(stepNum)}
                          className="px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] whitespace-nowrap"
                        >
                          {actionLabel}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Team Invite Tracker (Quick Actions) */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#0F172A]">Team invite tracker</h2>
          <button
            type="button"
            onClick={() => onNavigateView('team')}
            className="text-xs font-medium text-[#1D4ED8] hover:underline"
          >
            Open full Team & RBAC directory
          </button>
        </div>

        <div className="border border-[#E2E8F0] rounded-lg bg-white divide-y divide-[#E2E8F0]">
          {/* Bounced Row(s) */}
          {bouncedMembers.length > 0 ? (
            bouncedMembers.map((member) => (
              <div
                key={member.id}
                className="p-4 bg-[#FEF2F2]/40 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#B91C1C]">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>Bounced — Check Email</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#0F172A]">{member.email}</span>
                  </div>
                  <p className="text-xs text-[#7F1D1D]">
                    {member.bounceReason || 'Delivery bounce detected via SMTP webhook.'}
                  </p>
                </div>

                {fixingMemberId === member.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      submitFixBounce(member.id);
                    }}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <input
                      type="email"
                      aria-label="Corrected email address"
                      value={correctedEmail}
                      onChange={(e) => setCorrectedEmail(e.target.value)}
                      className="h-9 px-3 text-xs font-mono bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] w-56"
                    />
                    <button
                      type="submit"
                      disabled={!isValidEmailStrict(correctedEmail)}
                      className="h-9 px-3.5 text-xs font-medium text-white bg-[#1D4ED8] rounded-md hover:bg-[#1E40AF] disabled:bg-[#CBD5E1] whitespace-nowrap"
                    >
                      Save & Resend
                    </button>
                    <button
                      type="button"
                      onClick={() => setFixingMemberId(null)}
                      className="h-9 px-2.5 text-xs text-[#475569] hover:text-[#0F172A]"
                    >
                      Cancel
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => startFixBounce(member.id, member.email)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#991B1B] bg-white border border-[#FCA5A5] rounded-lg hover:bg-[#FEF2F2] whitespace-nowrap"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    Fix Email & Resend
                  </button>
                )}
              </div>
            ))
          ) : (
            <div className="px-4 py-3 text-xs text-[#15803D] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              Zero bounced invites — all dispatched emails delivered cleanly.
            </div>
          )}

          {/* Pending Row */}
          <div className="p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="text-xs font-semibold text-[#0F172A] tabular-nums">
                Pending ({pendingMembers.length})
              </div>
              {pendingMembers.length > 0 ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#475569]">
                  {pendingMembers.map((m) => (
                    <span key={m.id} className="inline-flex items-center gap-1.5">
                      <span className="font-mono text-[#334155]">{m.email}</span>
                      <button
                        type="button"
                        onClick={() => onSimulateAccept(m.id)}
                        title="Simulate teammate accepting invite"
                        className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#1D4ED8] hover:underline"
                      >
                        <UserCheck className="w-3 h-3" />
                        Accept
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#64748B]">
                  All invited teammates have accepted their workspace invitations.
                </p>
              )}
            </div>

            {pendingMembers.length > 0 && (
              <button
                type="button"
                onClick={onResendAllPending}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Resend All Reminders
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Launch Bar matching Wireframe Screen 2 */}
      <div className="pt-6 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onExportAuditCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Download Setup Audit Report (CSV)
        </button>

        <div className="flex flex-col items-end gap-1">
          <button
            type="button"
            disabled={
              currentRole !== 'Admin' || !readiness.allRequiredGatesReadyForLaunch || tenant.isLive
            }
            onClick={onActivateWorkspace}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:bg-[#CBD5E1] disabled:text-[#64748B] whitespace-nowrap"
          >
            <Rocket className="w-4 h-4" />
            <span>{tenant.isLive ? 'Workspace Live' : 'Launch Live Workspace'}</span>
            {!tenant.isLive && <ArrowRight className="w-4 h-4" />}
          </button>
          <span className="text-[11px] text-[#64748B]">
            {tenant.isLive
              ? 'Initial audit snapshot locked and tenant is active.'
              : currentRole !== 'Admin'
              ? 'Blocked (HTTP 403): Workspace Admin role required to launch.'
              : readiness.allRequiredGatesReadyForLaunch
              ? 'Enabled: All required launch steps met.'
              : readiness.launchBlockers[0]}
          </span>
        </div>
      </div>
    </div>
  );
};
