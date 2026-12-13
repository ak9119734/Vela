import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  KeyRound,
  Mail,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { Role, SecurityPolicy, TenantWorkspace } from '../../types/onboarding';
import { SECURITY_LEAD_AVATAR } from '../../data/seedTenants';
import { isValidDomainStrict, isValidEmailStrict } from '../../utils/validation';

interface Step2Props {
  tenant: TenantWorkspace;
  currentRole: Role;
  onBack: () => void;
  onSavePolicy: (
    policy: SecurityPolicy,
    options?: { markComplete?: boolean; asDelegate?: { name: string; email: string } }
  ) => boolean;
  onDelegate: (step: 2 | 4, name: string, email: string, roleLabel: string) => boolean;
}

const SSO_PRESETS: Record<
  'Okta' | 'Azure AD' | 'Google Workspace',
  { entityId: string; url: string; cert: string }
> = {
  Okta: {
    entityId: 'https://company.okta.com/exk918a2f7v0',
    url: 'https://company.okta.com/app/vela/sso/saml',
    cert: 'SHA256:4F:A9:12:E4:88:7C:19:03:BB:21:9E:D0',
  },
  'Azure AD': {
    entityId: 'https://sts.windows.net/8f4c1a2e-9b10-4c2d-b561/',
    url: 'https://login.microsoftonline.com/8f4c1a2e/saml2',
    cert: 'SHA256:9B:11:3C:77:0A:42:D1:E8:55:02:AA:91',
  },
  'Google Workspace': {
    entityId: 'https://accounts.google.com/o/saml2?idpid=C019ab8x',
    url: 'https://accounts.google.com/o/saml2/idp?idpid=C019ab8x',
    cert: 'SHA256:1C:7E:22:F0:83:6B:4A:10:9D:34:E1:72',
  },
};

export const Step2SecurityPolicy: React.FC<Step2Props> = ({
  tenant,
  currentRole,
  onBack,
  onSavePolicy,
  onDelegate,
}) => {
  const [policy, setPolicy] = useState<SecurityPolicy>(tenant.security);
  const [showSsoConfig, setShowSsoConfig] = useState(tenant.security.ssoEnabled);
  const [showDelegateModal, setShowDelegateModal] = useState(false);
  const [showDelegatePreview, setShowDelegatePreview] = useState(false);

  const [delegateName, setDelegateName] = useState('');
  const [delegateEmail, setDelegateEmail] = useState('');
  const [delegateRole, setDelegateRole] = useState('IT / Security Lead');
  const [copiedTxt, setCopiedTxt] = useState(false);
  const [copiedMagicLink, setCopiedMagicLink] = useState(false);

  const delegation = tenant.delegations[2];
  const isRequired = tenant.planTier === 'Enterprise';
  const isReadOnly = currentRole !== 'Admin';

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

  const copyTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      copyTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const dnsTxtRecord = `vela-site-verification=${tenant.tenantId.slice(-8)}-${(
    policy.verifiedDomain || 'domain'
  ).replace(/[^a-z0-9]/gi, '')}`;

  const magicLinkUrl = delegation
    ? `https://${tenant.slug || 'workspace'}.vela.io/onboarding/delegate/${delegation.magicLinkToken}?scope=security`
    : '';

  const handleCopy = (value: string, setter: (v: boolean) => void) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setter(true);
    const id = window.setTimeout(() => setter(false), 1800);
    copyTimersRef.current.push(id);
  };

  const handleVerifyDomain = () => {
    if (!isValidDomainStrict(policy.verifiedDomain)) return;
    setPolicy((prev) => ({
      ...prev,
      verifiedDomain: prev.verifiedDomain.trim().toLowerCase().replace(/^@/, ''),
      domainVerified: true,
    }));
  };

  const domainFormatValid = !policy.verifiedDomain || isValidDomainStrict(policy.verifiedDomain);
  const ssoInvalid =
    policy.ssoEnabled &&
    (!policy.ssoEntityId.trim().startsWith('https://') ||
      !policy.ssoUrl.trim().startsWith('https://'));

  const handleApplySsoPreset = (provider: 'Okta' | 'Azure AD' | 'Google Workspace') => {
    const preset = SSO_PRESETS[provider];
    setPolicy((prev) => ({
      ...prev,
      ssoEnabled: true,
      ssoProvider: provider,
      ssoEntityId: preset.entityId,
      ssoUrl: preset.url,
      ssoCertFingerprint: preset.cert,
    }));
  };

  const handleDelegateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!delegateName.trim() || !isValidEmailStrict(delegateEmail)) return;
    const ok = onDelegate(2, delegateName, delegateEmail, delegateRole);
    if (ok) {
      setShowDelegateModal(false);
      setDelegateName('');
      setDelegateEmail('');
    }
  };

  const handleCompleteAsDelegate = () => {
    if (!delegation || isReadOnly) return;
    const cleanDomain = isValidDomainStrict(policy.verifiedDomain)
      ? policy.verifiedDomain.trim().toLowerCase().replace(/^@/, '')
      : `${tenant.slug || 'company'}.com`;
    const updated: SecurityPolicy = {
      ...policy,
      verifiedDomain: cleanDomain,
      domainVerified: true,
      mfaPolicy: 'all_members',
    };
    setPolicy(updated);
    onSavePolicy(updated, {
      markComplete: true,
      asDelegate: { name: delegation.delegateName, email: delegation.delegateEmail },
    });
    setShowDelegatePreview(false);
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E2E8F0] pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#64748B]">
              Step 2 of 5 <span aria-hidden="true">·</span>{' '}
              {isRequired ? 'Required for Enterprise launch' : 'Recommended (Optional for Growth)'}{' '}
              <span aria-hidden="true">·</span> Est. ~3 mins
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#0F172A]">
              Security & access policy
            </h1>
            <p className="mt-1 text-sm text-[#475569] max-w-2xl">
              Verify your corporate domain for auto-join, set MFA boundaries, and optionally
              configure SAML 2.0 SSO—or delegate this step to your IT team.
            </p>
          </div>
          <button
            type="button"
            disabled={isReadOnly}
            onClick={() => setShowDelegateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-3.5 h-3.5" />
            {delegation ? 'Reassign Delegate' : 'Delegate Step to IT'}
          </button>
        </div>

        {delegation && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="flex items-center gap-3">
              {delegation.delegateEmail === 'priya@acme.com' ? (
                <img
                  src={SECURITY_LEAD_AVATAR}
                  alt={delegation.delegateName}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-white border border-[#CBD5E1] flex items-center justify-center text-xs font-semibold text-[#334155] shrink-0">
                  {delegation.delegateName
                    .trim()
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((p) => p[0]?.toUpperCase())
                    .join('') || 'IT'}
                </div>
              )}
              <div>
                <div className="text-xs font-semibold text-[#0F172A]">
                  Delegated to {delegation.delegateName} ({delegation.delegateRoleLabel})
                </div>
                <div className="text-xs text-[#64748B]">
                  {delegation.delegateEmail} <span aria-hidden="true">·</span>{' '}
                  {delegation.completedByDelegate ? (
                    <span className="text-[#15803D] font-medium">Completed by delegate</span>
                  ) : (
                    <span className="text-[#B45309] font-medium">Scoped magic-link active</span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy(magicLinkUrl, setCopiedMagicLink)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedMagicLink ? 'Link copied' : 'Copy scoped link'}
              </button>
              {!delegation.completedByDelegate && !isReadOnly && (
                <button
                  type="button"
                  onClick={() => setShowDelegatePreview(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] border border-[#BFDBFE] rounded-md hover:bg-[#DBEAFE] whitespace-nowrap"
                >
                  Simulate Delegate Completion
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Section 1: Verified Domain & Auto-Join */}
      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">
            1. Corporate domain verification & auto-join
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Verify ownership to flag external guest emails automatically and allow verified
            employees to join without individual approvals.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-6 space-y-1.5">
            <label htmlFor="corp-domain" className="block text-xs font-medium text-[#334155]">
              Corporate email domain
            </label>
            <div className="flex items-stretch">
              <span className="inline-flex items-center px-3 h-10 text-sm font-mono text-[#64748B] bg-[#F8FAFC] border border-r-0 border-[#CBD5E1] rounded-l-lg">
                @
              </span>
              <input
                id="corp-domain"
                type="text"
                disabled={isReadOnly}
                placeholder="acme.com"
                value={policy.verifiedDomain}
                onChange={(e) =>
                  setPolicy((prev) => ({
                    ...prev,
                    verifiedDomain: e.target.value.trim(),
                    domainVerified: false,
                    domainAutoJoin: false,
                  }))
                }
                className="flex-1 h-10 px-3 text-sm font-mono bg-white border border-[#CBD5E1] rounded-r-lg text-[#0F172A]"
              />
            </div>
          </div>

          <div className="lg:col-span-6 flex items-center gap-3">
            <button
              type="button"
              disabled={
                isReadOnly ||
                !isValidDomainStrict(policy.verifiedDomain) ||
                policy.domainVerified
              }
              onClick={handleVerifyDomain}
              className="h-10 px-4 text-xs font-medium text-white bg-[#0F172A] rounded-lg hover:bg-[#1E293B] disabled:bg-[#E2E8F0] disabled:text-[#64748B] whitespace-nowrap shrink-0"
            >
              {policy.domainVerified ? 'DNS Verified' : 'Verify DNS Record'}
            </button>
            {policy.domainVerified && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                Ownership verified for @{policy.verifiedDomain}
              </span>
            )}
            {!domainFormatValid && (
              <span className="text-xs text-[#B91C1C]">
                Enter a valid domain (e.g. acme.com)
              </span>
            )}
          </div>
        </div>

        {policy.verifiedDomain && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-[#64748B]">DNS TXT Record</div>
              <div className="mt-0.5 text-xs font-mono text-[#0F172A] break-all">
                {dnsTxtRecord}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(dnsTxtRecord, setCopiedTxt)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] whitespace-nowrap shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              {copiedTxt ? 'Copied' : 'Copy TXT'}
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              disabled={isReadOnly || !policy.domainVerified}
              checked={policy.domainAutoJoin}
              onChange={(e) =>
                setPolicy((prev) => ({ ...prev, domainAutoJoin: e.target.checked }))
              }
              className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#1D4ED8]"
            />
            <span>
              <span className="block text-sm font-medium text-[#0F172A]">
                Enable Verified Domain Auto-Join
              </span>
              <span className="block text-xs text-[#64748B]">
                Anyone signing in with{' '}
                <span className="font-mono">@{policy.verifiedDomain || 'your-domain.com'}</span>{' '}
                joins automatically without manual approval.
              </span>
            </span>
          </label>

          {policy.domainAutoJoin && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#64748B]">Default role:</span>
              <select
                disabled={isReadOnly}
                value={policy.autoJoinRole}
                onChange={(e) =>
                  setPolicy((prev) => ({
                    ...prev,
                    autoJoinRole: e.target.value as 'Member' | 'Viewer',
                  }))
                }
                className="h-9 px-3 text-xs font-medium bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
              >
                <option value="Member">Standard Member</option>
                <option value="Viewer">Read-Only Viewer</option>
              </select>
            </div>
          )}
        </div>
      </section>

      <hr className="border-[#E2E8F0]" />

      {/* Section 2: MFA Policy */}
      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">
            2. Multi-factor authentication (MFA) enforcement
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Enforce authenticator apps or hardware security keys across workspace roles.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              id: 'all_members' as const,
              title: 'Required for all members',
              desc: 'Recommended for Enterprise & SOC 2 compliance.',
            },
            {
              id: 'admins_only' as const,
              title: 'Required for Admins only',
              desc: 'Protects workspace settings, billing, and RBAC changes.',
            },
            {
              id: 'optional' as const,
              title: 'Optional per user',
              desc: 'Users may opt into 2FA from personal preferences.',
            },
          ].map((opt) => {
            const active = policy.mfaPolicy === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={isReadOnly}
                onClick={() => setPolicy((prev) => ({ ...prev, mfaPolicy: opt.id }))}
                className={`text-left p-4 rounded-lg border transition-colors ${
                  active
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]/60'
                    : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#0F172A]">{opt.title}</span>
                  <ShieldCheck
                    className={`w-4 h-4 ${active ? 'text-[#1D4ED8]' : 'text-[#94A3B8]'}`}
                  />
                </div>
                <p className="mt-1 text-xs text-[#64748B]">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      <hr className="border-[#E2E8F0]" />

      {/* Section 3: Progressive Disclosure SSO / SAML 2.0 */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              3. Single sign-on (SAML 2.0) metadata
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Optional during initial onboarding — configure now or defer until after launch.
            </p>
          </div>
          <button
            type="button"
            disabled={isReadOnly}
            onClick={() => {
              const next = !showSsoConfig;
              setShowSsoConfig(next);
              if (!next) {
                setPolicy((prev) => ({ ...prev, ssoEnabled: false }));
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] whitespace-nowrap"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {showSsoConfig ? 'Hide SAML Configuration' : 'Configure SAML 2.0 SSO'}
          </button>
        </div>

        {showSsoConfig && (
          <div className="p-5 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#475569]">Quick IdP presets:</span>
              {(['Okta', 'Azure AD', 'Google Workspace'] as const).map((provider) => (
                <button
                  key={provider}
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => handleApplySsoPreset(provider)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                    policy.ssoProvider === provider
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F1F5F9]'
                  }`}
                >
                  {provider}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="sso-entity-id" className="block text-xs font-medium text-[#334155]">
                  IdP Entity ID
                </label>
                <input
                  id="sso-entity-id"
                  type="text"
                  disabled={isReadOnly}
                  placeholder="https://idp.company.com/entity"
                  value={policy.ssoEntityId}
                  onChange={(e) =>
                    setPolicy((prev) => ({
                      ...prev,
                      ssoEnabled: true,
                      ssoProvider: prev.ssoProvider || 'Custom SAML',
                      ssoEntityId: e.target.value,
                    }))
                  }
                  className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="sso-target-url" className="block text-xs font-medium text-[#334155]">
                  SSO Target URL
                </label>
                <input
                  id="sso-target-url"
                  type="text"
                  disabled={isReadOnly}
                  placeholder="https://idp.company.com/sso/saml"
                  value={policy.ssoUrl}
                  onChange={(e) =>
                    setPolicy((prev) => ({
                      ...prev,
                      ssoEnabled: true,
                      ssoProvider: prev.ssoProvider || 'Custom SAML',
                      ssoUrl: e.target.value,
                    }))
                  }
                  className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sso-cert-fp" className="block text-xs font-medium text-[#334155]">
                X.509 Certificate SHA-256 Fingerprint
              </label>
              <input
                id="sso-cert-fp"
                type="text"
                disabled={isReadOnly}
                placeholder="SHA256:..."
                value={policy.ssoCertFingerprint}
                onChange={(e) =>
                  setPolicy((prev) => ({ ...prev, ssoCertFingerprint: e.target.value }))
                }
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
              />
            </div>

            {ssoInvalid && (
              <p className="text-xs text-[#B91C1C]">
                Both IdP Entity ID and SSO Target URL must begin with <span className="font-mono">https://</span> when SAML SSO is enabled.
              </p>
            )}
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
          {isRequired && !policy.domainVerified && (
            <span className="text-xs text-[#B45309]">
              Verify your corporate domain above to satisfy Enterprise launch requirements.
            </span>
          )}
          <button
            type="button"
            disabled={
              isReadOnly ||
              !domainFormatValid ||
              (isRequired && !policy.domainVerified) ||
              ssoInvalid
            }
            onClick={() => onSavePolicy(policy, { markComplete: true })}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:bg-[#CBD5E1] disabled:text-[#64748B] whitespace-nowrap"
          >
            <span>Save Security Policy & Continue</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Delegate Step Modal */}
      {showDelegateModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delegate-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDelegateModal(false);
          }}
        >
          <div className="bg-white border border-[#E2E8F0] rounded-xl max-w-md w-full p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="delegate-modal-title" className="text-base font-semibold text-[#0F172A]">
                  Delegate Step 2: Security & Access Policy
                </h3>
                <p className="mt-1 text-xs text-[#64748B]">
                  Send a scoped magic-link granting access strictly to domain verification, MFA, and
                  SAML settings.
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
                <label htmlFor="s2-dlg-name" className="block text-xs font-medium text-[#334155]">
                  Colleague name
                </label>
                <input
                  id="s2-dlg-name"
                  type="text"
                  required
                  placeholder="Priya Nair"
                  value={delegateName}
                  onChange={(e) => setDelegateName(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="s2-dlg-email" className="block text-xs font-medium text-[#334155]">
                  Work email
                </label>
                <input
                  id="s2-dlg-email"
                  type="email"
                  required
                  placeholder="priya@acme.com"
                  value={delegateEmail}
                  onChange={(e) => setDelegateEmail(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5E1] rounded-lg"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="s2-dlg-role" className="block text-xs font-medium text-[#334155]">
                  Role label
                </label>
                <input
                  id="s2-dlg-role"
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
                  className="px-4 py-2 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC]"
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

      {/* Scoped Delegated Completion Preview */}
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
                  Scoped Magic-Link Session · Step 2 Only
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
              This delegated session grants temporary write access exclusively to Domain
              Verification, MFA, and SAML settings for{' '}
              <span className="font-semibold text-[#0F172A]">{tenant.name || 'this workspace'}</span>.
              Billing, invites, and workspace deletion remain inaccessible.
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
                Verify Domain, Enforce MFA & Sign Off
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
