import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Globe,
  Lock,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  DataRegion,
  PlanTier,
  PrimaryWorkflow,
  Role,
  TeamSizeBand,
  TenantWorkspace,
} from '../../types/onboarding';
import { sanitizeSlugInput, validateSlugAvailability } from '../../utils/validation';

interface Step1Props {
  tenant: TenantWorkspace;
  existingSlugs: string[];
  currentRole: Role;
  onComplete: (payload: {
    name: string;
    slug: string;
    dataRegion: DataRegion;
    planTier: PlanTier;
    teamSizeBand: TeamSizeBand;
    primaryWorkflow: PrimaryWorkflow;
    brandAccent: string;
    brandLogoUrl?: string;
  }) => boolean;
}

const REGIONS: Array<{ id: DataRegion; location: string; compliance: string }> = [
  { id: 'US-East', location: 'Northern Virginia, USA', compliance: 'SOC 2 Type II · HIPAA' },
  { id: 'EU-Central', location: 'Frankfurt, Germany', compliance: 'GDPR · ISO 27001' },
  { id: 'AP-South', location: 'Singapore', compliance: 'PDPA · ISO 27001' },
];

const WORKFLOWS: PrimaryWorkflow[] = [
  'Product Engineering',
  'Revenue Operations',
  'Customer Support',
  'IT & Security Ops',
];

const TEAM_SIZES: TeamSizeBand[] = ['1-25', '26-100', '101-500', '500+'];

const ACCENTS = ['#1D4ED8', '#0F172A', '#0F766E', '#4338CA', '#B45309'];

export const Step1WorkspaceInit: React.FC<Step1Props> = ({
  tenant,
  existingSlugs,
  currentRole,
  onComplete,
}) => {
  const [name, setName] = useState(tenant.name);
  const [slug, setSlug] = useState(tenant.slug);
  const [slugTouched, setSlugTouched] = useState(Boolean(tenant.slug));
  const [dataRegion, setDataRegion] = useState<DataRegion>(tenant.dataRegion);
  const [regionLockConfirmed, setRegionLockConfirmed] = useState(tenant.regionLocked);
  const [planTier, setPlanTier] = useState<PlanTier>(tenant.planTier);
  const [teamSizeBand, setTeamSizeBand] = useState<TeamSizeBand>(tenant.teamSizeBand);
  const [primaryWorkflow, setPrimaryWorkflow] = useState<PrimaryWorkflow>(tenant.primaryWorkflow);
  const [brandAccent, setBrandAccent] = useState(tenant.brandAccent);
  const [brandLogoUrl, setBrandLogoUrl] = useState<string | undefined>(tenant.brandLogoUrl);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [isProvisioning, setIsProvisioning] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const provisionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (provisionTimerRef.current !== null) {
        window.clearTimeout(provisionTimerRef.current);
      }
    };
  }, []);

  const slugCheck = useMemo(
    () => validateSlugAvailability(slug, existingSlugs, tenant.slug),
    [slug, existingSlugs, tenant.slug]
  );

  const isReadOnly = currentRole !== 'Admin';

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugTouched && !tenant.regionLocked) {
      setSlug(sanitizeSlugInput(val).replace(/-+$/, ''));
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setLogoError('Logo image must be smaller than 2 MB.');
      e.target.value = '';
      return;
    }
    setLogoError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBrandLogoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const canSubmit =
    !isReadOnly &&
    name.trim().length >= 2 &&
    slugCheck.valid &&
    slugCheck.available &&
    (tenant.regionLocked || regionLockConfirmed);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || isProvisioning) return;

    if (!tenant.regionLocked) {
      setIsProvisioning(true);
      provisionTimerRef.current = window.setTimeout(() => {
        provisionTimerRef.current = null;
        setIsProvisioning(false);
        onComplete({
          name,
          slug,
          dataRegion,
          planTier,
          teamSizeBand,
          primaryWorkflow,
          brandAccent,
          brandLogoUrl,
        });
      }, 550);
    } else {
      onComplete({
        name,
        slug,
        dataRegion,
        planTier,
        teamSizeBand,
        primaryWorkflow,
        brandAccent,
        brandLogoUrl,
      });
    }
  };

  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'WS';

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="border-b border-[#E2E8F0] pb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#64748B]">
              Step 1 of 5 <span aria-hidden="true">·</span> Required for launch{' '}
              <span aria-hidden="true">·</span> Est. ~2 mins
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#0F172A]">
              Initialize tenant workspace
            </h1>
            <p className="mt-1 text-sm text-[#475569] max-w-2xl">
              Reserve an isolated subdomain namespace, lock data residency, and tailor your onboarding
              checklist based on team profile.
            </p>
          </div>
          <div className="text-right font-mono text-xs text-[#64748B] tabular-nums">
            <div>Tenant ID</div>
            <div className="mt-0.5 text-[#0F172A] font-medium">{tenant.tenantId}</div>
          </div>
        </div>
      </div>

      {/* Progressive Disclosure: Goal-Based Branching */}
      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">
            1. Workspace profile & checklist branching
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            These three inputs dynamically tailor your required launch gates and starter templates.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <span id="plan-tier-label" className="block text-xs font-medium text-[#334155]">
              Subscription tier
            </span>
            <div
              role="group"
              aria-labelledby="plan-tier-label"
              className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-lg"
            >
              {(['Growth', 'Enterprise'] as PlanTier[]).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => setPlanTier(tier)}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    planTier === tier
                      ? 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {tier}
                </button>
              ))}
            </div>
            <p className="text-xs text-[#64748B]">
              {planTier === 'Enterprise'
                ? 'Makes Step 2 (Domain & Security Policy) a required launch gate.'
                : 'Step 2 Security Policy remains recommended (non-blocking).'}
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="team-size" className="block text-xs font-medium text-[#334155]">
              Expected team size
            </label>
            <select
              id="team-size"
              disabled={isReadOnly}
              value={teamSizeBand}
              onChange={(e) => setTeamSizeBand(e.target.value as TeamSizeBand)}
              className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:border-[#1D4ED8]"
            >
              {TEAM_SIZES.map((band) => (
                <option key={band} value={band}>
                  {band} seats
                </option>
              ))}
            </select>
            <p className="text-xs text-[#64748B]">
              {teamSizeBand === '101-500' || teamSizeBand === '500+'
                ? 'Enables bulk CSV import & domain auto-join recommendations.'
                : 'Streamlines direct email invites and default RBAC presets.'}
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="primary-workflow" className="block text-xs font-medium text-[#334155]">
              Primary workflow
            </label>
            <select
              id="primary-workflow"
              disabled={isReadOnly}
              value={primaryWorkflow}
              onChange={(e) => setPrimaryWorkflow(e.target.value as PrimaryWorkflow)}
              className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] focus:border-[#1D4ED8]"
            >
              {WORKFLOWS.map((wf) => (
                <option key={wf} value={wf}>
                  {wf}
                </option>
              ))}
            </select>
            <p className="text-xs text-[#64748B]">
              Pre-selects opinionated starter projects in Step 4.
            </p>
          </div>
        </div>
      </section>

      <hr className="border-[#E2E8F0]" />

      {/* Identity & Subdomain Namespace */}
      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">
            2. Workspace identity & isolated subdomain
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Your subdomain isolates tenant routes, SSO callbacks, and audit records.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="workspace-name" className="block text-xs font-medium text-[#334155]">
                Workspace name
              </label>
              <input
                id="workspace-name"
                type="text"
                required
                disabled={isReadOnly}
                placeholder="e.g. Northstar Logistics"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full h-10 px-3.5 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8]"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="workspace-slug" className="block text-xs font-medium text-[#334155]">
                  Subdomain slug
                </label>
                {slug && (
                  <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                    Checked in {slugCheck.latencyMs}ms
                  </span>
                )}
              </div>

              <div className="flex items-stretch">
                <input
                  id="workspace-slug"
                  type="text"
                  required
                  disabled={isReadOnly || tenant.regionLocked}
                  placeholder="northstar"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(sanitizeSlugInput(e.target.value));
                  }}
                  className="flex-1 h-10 px-3.5 text-sm font-mono bg-white border border-r-0 border-[#CBD5E1] rounded-l-lg text-[#0F172A] placeholder:text-[#94A3B8] disabled:bg-[#F8FAFC] disabled:text-[#64748B]"
                />
                <span className="inline-flex items-center px-3.5 h-10 text-sm font-mono text-[#475569] bg-[#F8FAFC] border border-[#CBD5E1] rounded-r-lg">
                  .vela.io
                </span>
              </div>

              {tenant.regionLocked ? (
                <p className="flex items-center gap-1.5 text-xs text-[#475569]">
                  <Lock className="w-3.5 h-3.5 text-[#64748B]" />
                  Namespace reserved and locked at provisioning.
                </p>
              ) : slug ? (
                <p
                  className={`flex items-center gap-1.5 text-xs font-medium ${
                    slugCheck.valid && slugCheck.available
                      ? 'text-[#15803D]'
                      : 'text-[#B91C1C]'
                  }`}
                >
                  {slugCheck.valid && slugCheck.available ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{slugCheck.message}</span>
                </p>
              ) : (
                <p className="text-xs text-[#64748B]">
                  Try typing a slug — reserved names like <span className="font-mono">admin</span> or{' '}
                  <span className="font-mono">acme</span> are checked in real time.
                </p>
              )}
            </div>
          </div>

          {/* Brand Logo & Mark Preview */}
          <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-4 space-y-4">
            <div className="flex items-center gap-3.5">
              {brandLogoUrl ? (
                <img
                  src={brandLogoUrl}
                  alt={`${name || 'Workspace'} brand logo`}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-lg object-cover border border-[#E2E8F0] bg-white shrink-0"
                />
              ) : (
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center text-white font-semibold text-base tracking-tight shrink-0"
                  style={{ backgroundColor: brandAccent }}
                >
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#0F172A] truncate">
                  {name.trim() || 'Your Workspace'}
                </div>
                <div className="text-xs font-mono text-[#64748B] truncate">
                  {slug ? `${slug}.vela.io` : 'subdomain.vela.io'}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
              <div className="flex items-center gap-1.5">
                {ACCENTS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    disabled={isReadOnly}
                    aria-label={`Select brand color ${hex}`}
                    onClick={() => setBrandAccent(hex)}
                    className={`w-6 h-6 rounded-md flex items-center justify-center transition-transform ${
                      brandAccent === hex ? 'ring-2 ring-offset-1 ring-[#0F172A]' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  >
                    {brandAccent === hex && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>
                ))}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <div className="flex items-center gap-1.5">
                {brandLogoUrl && (
                  <button
                    type="button"
                    disabled={isReadOnly}
                    onClick={() => {
                      setBrandLogoUrl(undefined);
                      setLogoError(null);
                    }}
                    className="px-2 py-1.5 text-xs text-[#64748B] hover:text-[#B91C1C]"
                  >
                    Remove
                  </button>
                )}
                <button
                  type="button"
                  disabled={isReadOnly}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F1F5F9] whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {brandLogoUrl ? 'Replace logo' : 'Upload logo'}
                </button>
              </div>
            </div>
            {logoError && <p className="text-xs text-[#B91C1C]">{logoError}</p>}
          </div>
        </div>
      </section>

      <hr className="border-[#E2E8F0]" />

      {/* Data Residency Region */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A]">
              3. Data residency region
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              All tenant databases, backups, and audit logs remain strictly within your chosen region.
            </p>
          </div>
          {tenant.regionLocked && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
              <Lock className="w-3.5 h-3.5" />
              Region locked ({tenant.dataRegion})
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {REGIONS.map((region) => {
            const selected = dataRegion === region.id;
            return (
              <button
                key={region.id}
                type="button"
                disabled={isReadOnly || tenant.regionLocked}
                onClick={() => setDataRegion(region.id)}
                className={`text-left p-4 rounded-lg border transition-colors ${
                  selected
                    ? 'border-[#1D4ED8] bg-[#EFF6FF]/60'
                    : 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1]'
                } disabled:opacity-75 disabled:cursor-not-allowed`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#0F172A]">{region.id}</span>
                  <Globe
                    className={`w-4 h-4 ${selected ? 'text-[#1D4ED8]' : 'text-[#94A3B8]'}`}
                  />
                </div>
                <div className="mt-1 text-xs text-[#475569]">{region.location}</div>
                <div className="mt-2 text-[11px] font-mono text-[#64748B]">{region.compliance}</div>
              </button>
            );
          })}
        </div>

        {!tenant.regionLocked && (
          <label className="flex items-start gap-3 p-3.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] cursor-pointer">
            <input
              type="checkbox"
              disabled={isReadOnly}
              checked={regionLockConfirmed}
              onChange={(e) => setRegionLockConfirmed(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] text-[#1D4ED8]"
            />
            <span className="text-xs text-[#78350F] leading-relaxed">
              <span className="font-semibold inline-flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-[#B45309]" />
                Permanent data region lock:
              </span>{' '}
              I confirm that <span className="font-mono font-medium">{dataRegion}</span> will be
              locked upon tenant creation. Post-creation cross-region migration requires formal
              support intervention.
            </span>
          </label>
        )}
      </section>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-[#E2E8F0]">
        <div className="text-xs text-[#64748B]">
          {isProvisioning
            ? 'Allocating isolated tenant schema, default RBAC roles, and audit stream...'
            : tenant.regionLocked
            ? 'Core tenant isolation is already provisioned. Saving updates profile metadata.'
            : 'Automated provisioning completes in under 5 seconds.'}
        </div>
        <button
          type="submit"
          disabled={!canSubmit || isProvisioning}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:bg-[#CBD5E1] disabled:text-[#64748B] transition-colors whitespace-nowrap shrink-0"
        >
          <span>
            {isProvisioning
              ? 'Provisioning tenant...'
              : tenant.regionLocked
              ? 'Save & Continue to Security'
              : 'Provision Workspace & Continue'}
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </form>
  );
};
