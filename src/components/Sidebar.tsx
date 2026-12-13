import React, { useEffect } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  MinusCircle,
  RotateCcw,
  Shield,
  X,
} from 'lucide-react';
import {
  ActiveNavView,
  ActorIdentity,
  Role,
  StepNumber,
  TenantWorkspace,
} from '../types/onboarding';
import {
  computeReadiness,
  getStepOwnerLabel,
  isStepRequired,
} from '../utils/onboardingMetrics';

interface SidebarProps {
  tenants: TenantWorkspace[];
  activeTenant: TenantWorkspace;
  actor: ActorIdentity;
  simulatedRole: Role;
  activeView: ActiveNavView;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSwitchTenant: (tenantId: string) => void;
  onSelectStep: (step: StepNumber) => void;
  onSelectRole: (role: Role) => void;
  onResetDemo: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  tenants,
  activeTenant,
  actor,
  simulatedRole,
  activeView,
  mobileOpen,
  onCloseMobile,
  onSwitchTenant,
  onSelectStep,
  onSelectRole,
  onResetDemo,
}) => {
  const readiness = computeReadiness(activeTenant);
  const stepsList: StepNumber[] = [1, 2, 3, 4, 5];

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-[#E2E8F0]">
      {/* Tenant Switcher */}
      <div className="p-4 border-b border-[#E2E8F0] space-y-2.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="tenant-switcher"
            className="text-[11px] font-semibold text-[#64748B]"
          >
            Active tenant workspace
          </label>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden p-1 text-[#64748B] hover:text-[#0F172A]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          {activeTenant.brandLogoUrl ? (
            <img
              src={activeTenant.brandLogoUrl}
              alt={activeTenant.name || 'Workspace'}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-md object-cover border border-[#E2E8F0] shrink-0"
            />
          ) : (
            <div
              className="w-8 h-8 rounded-md flex items-center justify-center text-white text-xs font-semibold shrink-0"
              style={{ backgroundColor: activeTenant.brandAccent }}
            >
              {activeTenant.brandInitials}
            </div>
          )}
          <select
            id="tenant-switcher"
            value={activeTenant.tenantId}
            onChange={(e) => onSwitchTenant(e.target.value)}
            className="flex-1 min-w-0 h-8 px-2 text-xs font-semibold bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#0F172A] truncate"
          >
            {tenants.map((t) => (
              <option key={t.tenantId} value={t.tenantId}>
                {t.name || 'New Draft Tenant'} ({t.slug ? `${t.slug}.vela.io` : 'unassigned'})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#64748B] font-mono tabular-nums">
          <span className="truncate">{activeTenant.tenantId}</span>
          <span>{activeTenant.dataRegion}</span>
        </div>
      </div>

      {/* Persistent First-Mile Progress Tracker */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        <div className="space-y-2">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-semibold text-[#0F172A]">Setup progress</span>
            <span className="text-xs font-mono font-semibold text-[#1D4ED8] tabular-nums">
              {readiness.readinessPercent}%
            </span>
          </div>
          <div className="w-full h-1.5 bg-[#E2E8F0] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1D4ED8] transition-all duration-200"
              style={{ width: `${readiness.readinessPercent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#64748B] tabular-nums">
            <span>
              {activeTenant.isLive
                ? 'Workspace live'
                : readiness.estMinutesRemaining === 0
                ? 'Ready to launch'
                : `Est. time left: ~${readiness.estMinutesRemaining} mins`}
            </span>
            <span>{activeTenant.planTier}</span>
          </div>
        </div>

        {/* 5-Step Checklist */}
        <nav aria-label="Onboarding setup steps" className="space-y-1">
          {stepsList.map((num) => {
            const meta = activeTenant.steps[num];
            const required = isStepRequired(num, activeTenant);
            const isSelected = activeView === 'onboarding' && activeTenant.currentStep === num;
            const ownerShort = getStepOwnerLabel(num, activeTenant).split(' (')[0];

            return (
              <button
                key={num}
                type="button"
                onClick={() => {
                  onSelectStep(num);
                  onCloseMobile();
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors flex items-start gap-2.5 ${
                  isSelected
                    ? 'bg-[#EFF6FF] text-[#0F172A]'
                    : 'hover:bg-[#F8FAFC] text-[#334155]'
                }`}
              >
                <span className="mt-0.5 shrink-0">
                  {meta.status === 'done' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
                  ) : meta.status === 'skipped' ? (
                    <MinusCircle className="w-4 h-4 text-[#94A3B8]" />
                  ) : isSelected || meta.status === 'active' ? (
                    <Clock className="w-4 h-4 text-[#1D4ED8]" />
                  ) : (
                    <Circle className="w-4 h-4 text-[#CBD5E1]" />
                  )}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs truncate ${
                        isSelected ? 'font-semibold text-[#1E3A8A]' : 'font-medium text-[#0F172A]'
                      }`}
                    >
                      {num}. {meta.shortTitle}
                    </span>
                    <span className="text-[11px] font-mono text-[#64748B] tabular-nums shrink-0">
                      ~{meta.estMinutes}m
                    </span>
                  </span>
                  <span className="mt-0.5 block text-[11px] text-[#64748B] truncate">
                    {ownerShort} <span aria-hidden="true">·</span>{' '}
                    {required ? 'Required' : 'Optional'}
                  </span>
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* RBAC Role Enforcement Switcher */}
      <div className="p-4 border-t border-[#E2E8F0] bg-[#F8FAFC] space-y-3">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#334155]">
            <Shield className="w-3.5 h-3.5 text-[#1D4ED8]" />
            RBAC Role View
          </span>
          <button
            type="button"
            onClick={onResetDemo}
            title="Reset Acme Corp demo state"
            className="inline-flex items-center gap-1 text-[11px] text-[#64748B] hover:text-[#0F172A]"
          >
            <RotateCcw className="w-3 h-3" />
            Reset
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 bg-[#E2E8F0]/70 rounded-lg">
          {(['Admin', 'Member', 'Viewer'] as Role[]).map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => onSelectRole(role)}
              className={`py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                simulatedRole === role
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {role}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 pt-1">
          {actor.avatarUrl ? (
            <img
              src={actor.avatarUrl}
              alt={actor.name}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover border border-[#CBD5E1] shrink-0"
            />
          ) : (
            <div className="w-7 h-7 rounded-full bg-white border border-[#CBD5E1] flex items-center justify-center text-[11px] font-semibold text-[#334155] shrink-0">
              {actor.name
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase())
                .join('') || 'U'}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#0F172A] truncate">{actor.name}</div>
            <div className="text-[11px] font-mono text-[#64748B] truncate">{actor.email}</div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[272px] shrink-0 sticky top-14 h-[calc(100vh-3.5rem)]">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-[280px] max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
