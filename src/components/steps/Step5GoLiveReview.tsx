import React from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Lock,
  Rocket,
} from 'lucide-react';
import { ActiveNavView, Role, StepNumber, TenantWorkspace } from '../../types/onboarding';
import { computeReadiness, isStepRequired } from '../../utils/onboardingMetrics';
import { formatUtcTimestamp } from '../../utils/validation';

interface Step5Props {
  tenant: TenantWorkspace;
  currentRole: Role;
  onBack: () => void;
  onJumpToStep: (step: StepNumber) => void;
  onActivate: () => boolean;
  onExportAuditCsv: () => boolean;
  onNavigateView: (view: ActiveNavView) => void;
}

export const Step5GoLiveReview: React.FC<Step5Props> = ({
  tenant,
  currentRole,
  onBack,
  onJumpToStep,
  onActivate,
  onExportAuditCsv,
  onNavigateView,
}) => {
  const readiness = computeReadiness(tenant);
  const isAdmin = currentRole === 'Admin';

  const gates: Array<{
    step: StepNumber;
    title: string;
    detail: string;
    passed: boolean;
    required: boolean;
  }> = [
    {
      step: 1,
      title: 'Tenant namespace & data residency locked',
      detail: tenant.regionLocked
        ? `${tenant.slug}.vela.io isolated in ${tenant.dataRegion}`
        : 'Subdomain slug and data region not yet provisioned',
      passed: tenant.steps[1].status === 'done' && tenant.regionLocked,
      required: true,
    },
    {
      step: 2,
      title: 'Security, domain verification & MFA policy',
      detail: tenant.steps[2].summary,
      passed: tenant.steps[2].status === 'done',
      required: isStepRequired(2, tenant),
    },
    {
      step: 3,
      title: 'Team invites & Workspace Admin coverage',
      detail: `${readiness.activeAdminsCount} active Admin${readiness.activeAdminsCount === 1 ? '' : 's'} · ${readiness.acceptedCount} accepted · ${readiness.pendingCount} pending`,
      passed:
        readiness.activeAdminsCount >= 1 &&
        (tenant.steps[3].status === 'done' ||
          tenant.steps[3].status === 'skipped' ||
          tenant.members.length >= 2),
      required: true,
    },
    {
      step: 4,
      title: 'Starter workflow templates & integrations',
      detail: tenant.steps[4].summary,
      passed: tenant.steps[4].status === 'done',
      required: false,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E2E8F0] pb-6">
        <p className="text-xs font-medium text-[#64748B]">
          Step 5 of 5 <span aria-hidden="true">·</span> Required for launch{' '}
          <span aria-hidden="true">·</span> Est. ~1 min
        </p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#0F172A]">
          Go-live review & workspace activation
        </h1>
        <p className="mt-1 text-sm text-[#475569] max-w-2xl">
          Review system validation checks, lock your initial onboarding audit snapshot, and
          activate your live tenant workspace.
        </p>
      </div>

      {tenant.isLive && (
        <div className="p-5 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#166534]">
              <CheckCircle2 className="w-4 h-4" />
              {tenant.name} is live at {tenant.slug}.vela.io
            </div>
            <p className="text-xs text-[#15803D] font-mono tabular-nums">
              Activated {tenant.activatedAt ? formatUtcTimestamp(tenant.activatedAt) : 'now'} ·
              Audit snapshot {tenant.auditSnapshotHash}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateView('status')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534] whitespace-nowrap"
          >
            Open Go-Live Status
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* System Validation Engine Gates */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#0F172A]">System validation checklist</h2>
          <span className="text-xs font-mono text-[#64748B] tabular-nums">
            {readiness.allRequiredGatesReadyForLaunch
              ? 'All required launch gates passed'
              : `${readiness.launchBlockers.length} blocker${readiness.launchBlockers.length === 1 ? '' : 's'} remaining`}
          </span>
        </div>

        <div className="border border-[#E2E8F0] rounded-lg bg-white divide-y divide-[#E2E8F0]">
          {gates.map((gate) => (
            <div
              key={gate.step}
              className="p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                {gate.passed ? (
                  <CheckCircle2 className="w-4 h-4 text-[#15803D] mt-0.5 shrink-0" />
                ) : gate.required ? (
                  <AlertCircle className="w-4 h-4 text-[#B91C1C] mt-0.5 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-[#94A3B8] mt-0.5 shrink-0" />
                )}
                <div>
                  <div className="text-sm font-medium text-[#0F172A]">
                    {gate.step}. {gate.title}
                  </div>
                  <div className="mt-0.5 text-xs text-[#64748B]">
                    {gate.detail} <span aria-hidden="true">·</span>{' '}
                    <span
                      className={
                        gate.passed
                          ? 'text-[#15803D] font-medium'
                          : gate.required
                          ? 'text-[#B91C1C] font-medium'
                          : 'text-[#64748B]'
                      }
                    >
                      {gate.passed ? 'Passed' : gate.required ? 'Required blocker' : 'Optional'}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onJumpToStep(gate.step)}
                className="px-3 py-1.5 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] whitespace-nowrap"
              >
                {gate.passed ? 'Review' : 'Configure'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Initial Audit Snapshot Preview */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#0F172A]">Initial compliance audit snapshot</h2>
          <button
            type="button"
            onClick={onExportAuditCsv}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:underline"
          >
            <Download className="w-3.5 h-3.5" />
            Export audit report (CSV)
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E2E8F0] rounded-lg bg-white divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
          <div className="p-4">
            <div className="text-xs text-[#64748B]">Tenant isolation ID</div>
            <div className="mt-1 text-sm font-mono font-semibold text-[#0F172A] truncate">
              {tenant.tenantId}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-[#64748B]">Data residency</div>
            <div className="mt-1 text-sm font-semibold text-[#0F172A] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#64748B]" />
              {tenant.dataRegion}
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-[#64748B]">Immutable audit events</div>
            <div className="mt-1 text-sm font-mono font-semibold text-[#0F172A] tabular-nums">
              {tenant.auditEvents.length} logged
            </div>
          </div>
          <div className="p-4">
            <div className="text-xs text-[#64748B]">Active Workspace Admins</div>
            <div className="mt-1 text-sm font-mono font-semibold text-[#0F172A] tabular-nums">
              {readiness.activeAdminsCount} verified
            </div>
          </div>
        </div>
      </section>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[#E2E8F0]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] whitespace-nowrap"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="flex flex-wrap items-center gap-3">
          {!isAdmin && (
            <span className="text-xs text-[#B91C1C]">
              HTTP 403: Only Workspace Admins can activate a tenant.
            </span>
          )}
          <button
            type="button"
            disabled={!isAdmin || !readiness.allRequiredGatesReadyForLaunch || tenant.isLive}
            onClick={onActivate}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:bg-[#CBD5E1] disabled:text-[#64748B] whitespace-nowrap"
          >
            <Rocket className="w-4 h-4" />
            <span>{tenant.isLive ? 'Workspace Active' : 'Launch Live Workspace'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
