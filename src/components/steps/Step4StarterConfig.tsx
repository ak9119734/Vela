import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Layers,
  Link2,
  Mail,
  UserPlus,
  X,
} from 'lucide-react';
import { Role, TenantWorkspace } from '../../types/onboarding';
import { CORE_INTEGRATIONS, WORKFLOW_TEMPLATES } from '../../data/seedTenants';
import { isValidEmailStrict } from '../../utils/validation';

interface Step4Props {
  tenant: TenantWorkspace;
  currentRole: Role;
  onBack: () => void;
  onSaveStarter: (payload: {
    selectedTemplateId: string;
    connectedIntegrations: string[];
    slackChannel: string;
    skip?: boolean;
    asDelegate?: { name: string; email: string };
  }) => boolean;
  onDelegate: (step: 2 | 4, name: string, email: string, roleLabel: string) => boolean;
}

export const Step4StarterConfig: React.FC<Step4Props> = ({
  tenant,
  currentRole,
  onBack,
  onSaveStarter,
  onDelegate,
}) => {
  const recommendedTemplate =
    WORKFLOW_TEMPLATES.find((t) => t.workflow === tenant.primaryWorkflow)?.id ||
    WORKFLOW_TEMPLATES[0].id;

  const [selectedTemplateId, setSelectedTemplateId] = useState(
    tenant.starter.selectedTemplateId || recommendedTemplate
  );
  const [connectedIntegrations, setConnectedIntegrations] = useState<string[]>(
    tenant.starter.connectedIntegrations
  );
  const [slackChannel, setSlackChannel] = useState(tenant.starter.slackChannel || '#ops-onboarding');
  const [showDelegateModal, setShowDelegateModal] = useState(false);
  const [showDelegatePreview, setShowDelegatePreview] = useState(false);
  const [delegateName, setDelegateName] = useState('');
  const [delegateEmail, setDelegateEmail] = useState('');
  const [delegateRole, setDelegateRole] = useState('Ops Lead');
  const [copiedLink, setCopiedLink] = useState(false);

  const canConfigure = currentRole === 'Admin' || currentRole === 'Member';
  const delegation = tenant.delegations[4];
  const copyTimerRef = useRef<number | null>(null);

  const magicLinkUrl = delegation
    ? `https://${tenant.slug || 'workspace'}.vela.io/onboarding/delegate/${delegation.magicLinkToken}?scope=starter`
    : '';

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showDelegateModal && !showDelegatePreview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowDelegateModal(false);
        setShowDelegatePreview(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDelegateModal, showDelegatePreview]);

  const handleCompleteAsDelegate = () => {
    if (!delegation || currentRole !== 'Admin') return;
    const nextIntegrations = connectedIntegrations.includes('slack')
      ? connectedIntegrations
      : [...connectedIntegrations, 'slack'];
    setConnectedIntegrations(nextIntegrations);
    onSaveStarter({
      selectedTemplateId,
      connectedIntegrations: nextIntegrations,
      slackChannel,
      skip: false,
      asDelegate: { name: delegation.delegateName, email: delegation.delegateEmail },
    });
    setShowDelegatePreview(false);
  };

  const toggleIntegration = (id: string) => {
    if (!canConfigure) return;
    setConnectedIntegrations((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDelegateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!delegateName.trim() || !isValidEmailStrict(delegateEmail)) return;
    const ok = onDelegate(4, delegateName, delegateEmail, delegateRole);
    if (ok) {
      setShowDelegateModal(false);
      setDelegateName('');
      setDelegateEmail('');
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E2E8F0] pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#64748B]">
              Step 4 of 5 <span aria-hidden="true">·</span> Optional (Recommended){' '}
              <span aria-hidden="true">·</span> Est. ~4 mins
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#0F172A]">
              Starter configuration & core integrations
            </h1>
            <p className="mt-1 text-sm text-[#475569] max-w-2xl">
              Pre-populate your workspace with an opinionated starter template and connect your
              primary collaboration tools—or skip now and configure after go-live.
            </p>
          </div>
          {currentRole === 'Admin' && (
            <button
              type="button"
              onClick={() => setShowDelegateModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {delegation ? 'Reassign Ops Lead' : 'Delegate to Ops Lead'}
            </button>
          )}
        </div>

        {delegation && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
            <div>
              <span className="font-semibold text-[#0F172A]">
                Delegated to {delegation.delegateName} ({delegation.delegateRoleLabel})
              </span>{' '}
              <span className="text-[#64748B]">
                · {delegation.delegateEmail} ·{' '}
                {delegation.completedByDelegate ? (
                  <span className="text-[#15803D] font-medium">Completed by delegate</span>
                ) : (
                  <span className="text-[#B45309] font-medium">Scoped magic-link active</span>
                )}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(magicLinkUrl).catch(() => {});
                  setCopiedLink(true);
                  if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
                  copyTimerRef.current = window.setTimeout(() => setCopiedLink(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9]"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedLink ? 'Link copied' : 'Copy scoped link'}
              </button>
              {!delegation.completedByDelegate && currentRole === 'Admin' && (
                <button
                  type="button"
                  onClick={() => setShowDelegatePreview(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-md hover:bg-[#DBEAFE] whitespace-nowrap"
                >
                  Simulate Delegate Completion
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Section 1: Starter Workflow Templates */}
      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">
            1. Choose a pre-populated workflow template
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Recommended for your <span className="font-medium text-[#334155]">{tenant.primaryWorkflow}</span>{' '}
            profile so new teammates land in an actionable workspace instead of a blank state.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {WORKFLOW_TEMPLATES.map((tpl) => {
            const selected = selectedTemplateId === tpl.id;
            const isRecommended = tpl.id === recommendedTemplate;
            return (
              <button
                key={tpl.id}
                type="button"
                disabled={!canConfigure}
                onClick={() => setSelectedTemplateId(tpl.id)}
                className={`text-left p-4 rounded-lg border transition-colors ${
                  selected
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]/50'
                    : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[#0F172A]">{tpl.name}</div>
                    <div className="mt-0.5 text-[11px] text-[#64748B]">
                      {tpl.workflow}
                      {isRecommended && (
                        <>
                          {' '}
                          <span aria-hidden="true">·</span>{' '}
                          <span className="text-[#1D4ED8] font-medium">Recommended</span>
                        </>
                      )}
                    </div>
                  </div>
                  <Layers
                    className={`w-4 h-4 shrink-0 ${selected ? 'text-[#1D4ED8]' : 'text-[#94A3B8]'}`}
                  />
                </div>
                <p className="mt-2 text-xs text-[#475569] leading-relaxed">{tpl.description}</p>
                <div className="mt-3 pt-2.5 border-t border-[#E2E8F0]/80 text-[11px] text-[#64748B]">
                  Includes: {tpl.provisionedAssets.join(' · ')}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <hr className="border-[#E2E8F0]" />

      {/* Section 2: Core Integrations */}
      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">
            2. Connect core workspace integrations
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Sync alerts, CRM accounts, or directory provisioning with one click.
          </p>
        </div>

        <div className="border border-[#E2E8F0] rounded-lg bg-white divide-y divide-[#E2E8F0]">
          {CORE_INTEGRATIONS.map((integration) => {
            const connected = connectedIntegrations.includes(integration.id);
            return (
              <div
                key={integration.id}
                className="p-4 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-0.5 max-w-xl">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#0F172A]">
                      {integration.name}
                    </span>
                    <span className="text-xs text-[#64748B]">
                      <span aria-hidden="true">·</span> {integration.category}
                    </span>
                    {connected && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Connected
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#475569]">{integration.description}</p>
                  <p className="text-[11px] font-mono text-[#64748B]">
                    Scopes: {integration.scopeSummary}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canConfigure}
                  onClick={() => toggleIntegration(integration.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    connected
                      ? 'bg-[#F8FAFC] text-[#334155] border-[#CBD5E1] hover:bg-[#F1F5F9]'
                      : 'bg-white text-[#0F172A] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {connected ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#15803D]" />
                      Disconnect
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" />
                      Connect
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {connectedIntegrations.includes('slack') && (
          <div className="flex flex-wrap items-center gap-3 p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
            <label htmlFor="slack-channel" className="text-xs font-medium text-[#334155]">
              Default Slack alert channel:
            </label>
            <input
              id="slack-channel"
              type="text"
              disabled={!canConfigure}
              value={slackChannel}
              onChange={(e) => setSlackChannel(e.target.value)}
              className="h-9 px-3 text-xs font-mono bg-white border border-[#CBD5E1] rounded-md text-[#0F172A] disabled:bg-[#F8FAFC] disabled:text-[#64748B] w-56"
            />
          </div>
        )}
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
          <button
            type="button"
            disabled={!canConfigure}
            onClick={() =>
              onSaveStarter({
                selectedTemplateId,
                connectedIntegrations,
                slackChannel,
                skip: true,
              })
            }
            className="px-4 py-2.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
          >
            Skip for launch
          </button>
          <button
            type="button"
            disabled={!canConfigure}
            onClick={() =>
              onSaveStarter({
                selectedTemplateId,
                connectedIntegrations,
                slackChannel,
                skip: false,
              })
            }
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:bg-[#CBD5E1] disabled:text-[#64748B] whitespace-nowrap"
          >
            <span>Apply Configuration & Continue</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Delegate Ops Lead Modal */}
      {showDelegateModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDelegateModal(false);
          }}
        >
          <div className="bg-white border border-[#E2E8F0] rounded-xl max-w-md w-full p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-[#0F172A]">
                  Delegate Step 4: Starter Templates & Integrations
                </h3>
                <p className="mt-1 text-xs text-[#64748B]">
                  Send a scoped link allowing an Ops or Functional Lead to choose workflow
                  templates and connect Slack or CRM.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowDelegateModal(false)}
                className="p-1 text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleDelegateSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="s4-dlg-name" className="block text-xs font-medium text-[#334155]">
                  Colleague name
                </label>
                <input
                  id="s4-dlg-name"
                  type="text"
                  required
                  placeholder="Jordan Rivera"
                  value={delegateName}
                  onChange={(e) => setDelegateName(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="s4-dlg-email" className="block text-xs font-medium text-[#334155]">
                  Work email
                </label>
                <input
                  id="s4-dlg-email"
                  type="email"
                  required
                  placeholder="jordan@acme.com"
                  value={delegateEmail}
                  onChange={(e) => setDelegateEmail(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="s4-dlg-role" className="block text-xs font-medium text-[#334155]">
                  Role label
                </label>
                <input
                  id="s4-dlg-role"
                  type="text"
                  value={delegateRole}
                  onChange={(e) => setDelegateRole(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDelegateModal(false)}
                  className="px-4 py-2 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!delegateName.trim() || !isValidEmailStrict(delegateEmail)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:bg-[#CBD5E1]"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Send Scoped Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Scoped Ops Lead Delegated Completion Preview */}
      {showDelegatePreview && delegation && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDelegatePreview(false);
          }}
        >
          <div className="bg-white border border-[#E2E8F0] rounded-xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-[#1D4ED8]">
                  Scoped Magic-Link Session · Step 4 Only
                </p>
                <h3 className="mt-1 text-base font-semibold text-[#0F172A]">
                  Acting as {delegation.delegateName} ({delegation.delegateEmail})
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setShowDelegatePreview(false)}
                className="p-1 text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              This delegated session grants scoped access exclusively to Starter Workflow Templates
              and Core Integrations for{' '}
              <span className="font-semibold text-[#0F172A]">{tenant.name || 'this workspace'}</span>.
              Security, SSO, and RBAC user management remain inaccessible.
            </p>
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-mono text-[#334155] break-all">
              {magicLinkUrl}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDelegatePreview(false)}
                className="px-4 py-2 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-lg"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleCompleteAsDelegate}
                className="px-4 py-2 text-xs font-medium text-white bg-[#15803D] rounded-lg hover:bg-[#166534]"
              >
                Apply Template, Connect Slack & Sign Off
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
