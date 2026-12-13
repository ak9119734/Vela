import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Menu,
  X,
} from 'lucide-react';
import { ActiveNavView, StepNumber } from './types/onboarding';
import { useOnboardingStore } from './hooks/useOnboardingStore';
import { computeReadiness } from './utils/onboardingMetrics';
import { Sidebar } from './components/Sidebar';
import { Step1WorkspaceInit } from './components/steps/Step1WorkspaceInit';
import { Step2SecurityPolicy } from './components/steps/Step2SecurityPolicy';
import { Step3TeamInvites } from './components/steps/Step3TeamInvites';
import { Step4StarterConfig } from './components/steps/Step4StarterConfig';
import { Step5GoLiveReview } from './components/steps/Step5GoLiveReview';
import { GoLiveStatusView } from './components/views/GoLiveStatusView';
import { TeamRbacView } from './components/views/TeamRbacView';
import { AuditLogView } from './components/views/AuditLogView';

export default function App() {
  const store = useOnboardingStore();
  const [activeView, setActiveView] = useState<ActiveNavView>('onboarding');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const { activeTenant, actor, simulatedRole, feedback } = store;
  const readiness = computeReadiness(activeTenant);
  const existingSlugs = store.tenants.map((t) => t.slug).filter(Boolean);

  const handleSelectStep = (step: StepNumber) => {
    store.setCurrentStep(step);
    setActiveView('onboarding');
  };

  const handleCreateNewTenant = () => {
    store.createNewTenant();
    setActiveView('onboarding');
  };

  const navItems: Array<{ id: ActiveNavView; label: string }> = [
    { id: 'onboarding', label: 'Onboarding' },
    { id: 'status', label: 'Go-Live Status' },
    { id: 'team', label: 'Team & RBAC' },
    { id: 'audit', label: 'Audit Log' },
  ];

  const currentBreadcrumbLabel =
    activeView === 'onboarding'
      ? `Step ${activeTenant.currentStep} of 5: ${activeTenant.steps[activeTenant.currentStep].title}`
      : activeView === 'status'
      ? 'Onboarding Progress & Go-Live Status'
      : activeView === 'team'
      ? 'Team Directory & RBAC'
      : 'Security & Audit Log';

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 bg-white border-b border-[#E2E8F0] px-4 lg:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => setActiveView('onboarding')}
          className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Vela
        </button>

        {/* Zone 2: 4 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`h-14 inline-flex items-center border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#1D4ED8] text-[#0F172A]'
                    : 'border-transparent text-[#64748B] hover:text-[#0F172A] hover:border-[#CBD5E1]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleCreateNewTenant}
            className="px-4 py-2 text-xs font-medium text-white bg-[#0F172A] rounded-lg hover:bg-[#1E293B] transition-colors whitespace-nowrap shrink-0"
          >
            New Tenant
          </button>
        </div>
      </header>

      {/* Workspace Canvas: Left Sidebar + Main Viewport */}
      <div className="flex-1 flex min-h-0">
        <Sidebar
          tenants={store.tenants}
          activeTenant={activeTenant}
          actor={actor}
          simulatedRole={simulatedRole}
          activeView={activeView}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onSwitchTenant={(id) => {
            store.switchTenant(id);
            setActiveView('onboarding');
          }}
          onSelectStep={handleSelectStep}
          onSelectRole={store.setSimulatedRole}
          onResetDemo={() => {
            store.resetDemoWorkspace();
            setActiveView('onboarding');
          }}
        />

        <main className="flex-1 min-w-0 flex flex-col">
          {/* Contextual Workspace Toolbar (Breadcrumbs, Est. Time, Save & Exit, Help) */}
          <div className="bg-white border-b border-[#E2E8F0] px-4 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                aria-label="Open setup checklist"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-1.5 -ml-1.5 text-[#475569] hover:text-[#0F172A]"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 text-xs text-[#64748B] min-w-0 truncate">
                <span className="font-semibold text-[#0F172A] truncate">
                  {activeTenant.name || 'New Workspace'}
                </span>
                <span aria-hidden="true">/</span>
                <span className="truncate">{currentBreadcrumbLabel}</span>
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0 text-xs">
              <span className="hidden sm:inline font-mono text-[#475569] tabular-nums">
                {readiness.estMinutesRemaining === 0
                  ? 'Setup complete'
                  : `Est. Time Left: ~${readiness.estMinutesRemaining} mins`}
              </span>
              {activeView === 'onboarding' && (
                <button
                  type="button"
                  onClick={() => setActiveView('status')}
                  className="px-3 py-1.5 font-medium text-[#334155] bg-[#F8FAFC] border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] whitespace-nowrap"
                >
                  Save & Exit
                </button>
              )}
              <button
                type="button"
                onClick={() => setHelpOpen((v) => !v)}
                className="inline-flex items-center gap-1 font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                Help
              </button>
            </div>
          </div>

          {/* Mobile Secondary Nav Tabs */}
          <div className="md:hidden bg-white border-b border-[#E2E8F0] px-4 py-2 flex items-center gap-1 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  activeView === item.id
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#64748B]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Inline Action Feedback & RBAC Banner */}
          <div className="max-w-5xl w-full mx-auto px-4 lg:px-8 pt-6 space-y-4">
            {simulatedRole !== 'Admin' && (
              <div className="px-4 py-2.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex flex-wrap items-center justify-between gap-2 text-xs text-[#78350F]">
                <span>
                  RBAC Simulation active: viewing as{' '}
                  <strong className="font-semibold">{simulatedRole}</strong> ({actor.email}).
                  Admin-only mutations will return HTTP 403 and log to the audit trail.
                </span>
                <button
                  type="button"
                  onClick={() => store.setSimulatedRole('Admin')}
                  className="font-semibold text-[#92400E] hover:underline whitespace-nowrap"
                >
                  Return to Admin view
                </button>
              </div>
            )}

            {feedback && (
              <div
                role="status"
                className={`px-4 py-3 rounded-lg border flex items-center justify-between gap-3 text-xs font-medium ${
                  feedback.type === 'success'
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                    : feedback.type === 'warning'
                    ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                <div className="flex items-center gap-2">
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : feedback.type === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{feedback.message}</span>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={store.clearFeedback}
                  className="p-0.5 opacity-70 hover:opacity-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {helpOpen && (
              <div className="p-5 rounded-lg bg-white border border-[#CBD5E1] space-y-3 text-xs text-[#475569]">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    Self-Serve Onboarding Quick Reference
                  </h2>
                  <button
                    type="button"
                    aria-label="Close help panel"
                    onClick={() => setHelpOpen(false)}
                    className="p-1 text-[#64748B] hover:text-[#0F172A]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 leading-relaxed">
                  <div>
                    <div className="font-semibold text-[#0F172A]">Under 15-Min Go-Live</div>
                    <p className="mt-1">
                      Complete Steps 1, 2 (required on Enterprise), and 3 to unlock live workspace
                      activation. Step 4 templates & integrations can be deferred post-launch.
                    </p>
                  </div>
                  <div>
                    <div className="font-semibold text-[#0F172A]">Bulk CSV & Quarantine</div>
                    <p className="mt-1">
                      Upload CSV files with <span className="font-mono">email,full_name,role</span>{' '}
                      headers. Valid invites dispatch immediately while invalid rows isolate into
                      the inline Quarantine Drawer.
                    </p>
                  </div>
                  <div>
                    <div className="font-semibold text-[#0F172A]">RBAC & Audit Compliance</div>
                    <p className="mt-1">
                      Use the sidebar RBAC Role View to test Member/Viewer 403 boundaries. Every
                      mutation writes to the tenant-scoped append-only audit log.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Main Content Viewport */}
          <div className="max-w-5xl w-full mx-auto px-4 lg:px-8 py-6 pb-16 flex-1">
            {activeView === 'onboarding' && (
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-6 lg:p-8">
                {activeTenant.currentStep === 1 && (
                  <Step1WorkspaceInit
                    key={`${activeTenant.tenantId}-${store.resetVersion}`}
                    tenant={activeTenant}
                    existingSlugs={existingSlugs}
                    currentRole={simulatedRole}
                    onComplete={store.completeStep1}
                  />
                )}
                {activeTenant.currentStep === 2 && (
                  <Step2SecurityPolicy
                    key={`${activeTenant.tenantId}-${store.resetVersion}`}
                    tenant={activeTenant}
                    currentRole={simulatedRole}
                    onBack={() => store.setCurrentStep(1)}
                    onSavePolicy={store.saveSecurityPolicy}
                    onDelegate={store.delegateStep}
                  />
                )}
                {activeTenant.currentStep === 3 && (
                  <Step3TeamInvites
                    key={`${activeTenant.tenantId}-${store.resetVersion}`}
                    tenant={activeTenant}
                    currentRole={simulatedRole}
                    onBack={() => store.setCurrentStep(2)}
                    onSkip={store.skipOrContinueStep3}
                    onUpdateStaged={store.setStagedInvites}
                    onDispatchValid={store.dispatchValidStagedInvites}
                    onUpdateQuarantined={store.updateQuarantinedInvites}
                    onDispatchQuarantined={store.dispatchFixedQuarantined}
                    onToggleDomainAutoJoin={store.toggleDomainAutoJoinQuick}
                  />
                )}
                {activeTenant.currentStep === 4 && (
                  <Step4StarterConfig
                    key={`${activeTenant.tenantId}-${store.resetVersion}`}
                    tenant={activeTenant}
                    currentRole={simulatedRole}
                    onBack={() => store.setCurrentStep(3)}
                    onSaveStarter={store.saveStarterConfig}
                    onDelegate={store.delegateStep}
                  />
                )}
                {activeTenant.currentStep === 5 && (
                  <Step5GoLiveReview
                    key={`${activeTenant.tenantId}-${store.resetVersion}`}
                    tenant={activeTenant}
                    currentRole={simulatedRole}
                    onBack={() => store.setCurrentStep(4)}
                    onJumpToStep={handleSelectStep}
                    onActivate={store.activateWorkspace}
                    onExportAuditCsv={store.exportAuditCsvAuthorized}
                    onNavigateView={setActiveView}
                  />
                )}
              </div>
            )}

            {activeView === 'status' && (
              <GoLiveStatusView
                key={`${activeTenant.tenantId}-${store.resetVersion}`}
                tenant={activeTenant}
                currentRole={simulatedRole}
                onEditStep={handleSelectStep}
                onNavigateView={setActiveView}
                onResendAllPending={() => store.resendPendingInvites()}
                onFixBounced={store.fixAndResendBounced}
                onSimulateAccept={store.simulateMemberAcceptance}
                onExportAuditCsv={store.exportAuditCsvAuthorized}
                onActivateWorkspace={store.activateWorkspace}
              />
            )}

            {activeView === 'team' && (
              <TeamRbacView
                key={`${activeTenant.tenantId}-${store.resetVersion}`}
                tenant={activeTenant}
                currentRole={simulatedRole}
                onUpdateRole={store.updateMemberRole}
                onRemoveMember={store.removeMember}
                onResendInvite={(id) => store.resendPendingInvites(id)}
                onFixBounced={store.fixAndResendBounced}
                onSimulateAccept={store.simulateMemberAcceptance}
                onSimulateBounce={store.simulateBounceWebhook}
                onToggleOpenMemberInvites={store.toggleOpenMemberInvites}
                onJumpToInviteStep={() => handleSelectStep(3)}
              />
            )}

            {activeView === 'audit' && (
              <AuditLogView
                key={`${activeTenant.tenantId}-${store.resetVersion}`}
                tenant={activeTenant}
                currentRole={simulatedRole}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
