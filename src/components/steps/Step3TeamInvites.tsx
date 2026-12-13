import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Globe,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Role, StagedInviteRow, TenantWorkspace } from '../../types/onboarding';
import {
  generateStressTestCsv,
  parseBulkEmailPaste,
  parseCsvInvites,
  splitBulkPasteTokens,
} from '../../utils/validation';
import { downloadSampleInvitesCsv } from '../../utils/onboardingMetrics';

interface Step3Props {
  tenant: TenantWorkspace;
  currentRole: Role;
  onBack: () => void;
  onSkip: () => void;
  onUpdateStaged: (rows: StagedInviteRow[]) => void;
  onDispatchValid: (continueToNextStep: boolean) => boolean;
  onUpdateQuarantined: (rows: StagedInviteRow[]) => void;
  onDispatchQuarantined: () => boolean;
  onToggleDomainAutoJoin: (enabled: boolean, role: 'Member' | 'Viewer') => boolean;
}

type FilterMode = 'all' | 'valid' | 'warnings' | 'errors';

export const Step3TeamInvites: React.FC<Step3Props> = ({
  tenant,
  currentRole,
  onBack,
  onSkip,
  onUpdateStaged,
  onDispatchValid,
  onUpdateQuarantined,
  onDispatchQuarantined,
  onToggleDomainAutoJoin,
}) => {
  const [pasteInput, setPasteInput] = useState('');
  const [defaultRole, setDefaultRole] = useState<Role>('Member');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [parseLatencyMs, setParseLatencyMs] = useState<number | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [showAutoJoinPanel, setShowAutoJoinPanel] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const canInvite =
    currentRole === 'Admin' ||
    (currentRole === 'Member' && tenant.security.openMemberInvites);

  const effectiveDefaultRole: Role =
    currentRole !== 'Admin' && defaultRole === 'Admin' ? 'Member' : defaultRole;

  const counts = useMemo(() => {
    let valid = 0;
    let warning = 0;
    let error = 0;
    for (const r of tenant.stagedInvites) {
      if (r.status === 'valid') valid++;
      else if (r.status === 'warning') warning++;
      else error++;
    }
    return {
      total: tenant.stagedInvites.length,
      valid,
      warning,
      error,
      sendable: valid + warning,
    };
  }, [tenant.stagedInvites]);

  const filteredRows = useMemo(() => {
    if (filter === 'all') return tenant.stagedInvites;
    if (filter === 'valid') return tenant.stagedInvites.filter((r) => r.status === 'valid');
    if (filter === 'warnings') return tenant.stagedInvites.filter((r) => r.status === 'warning');
    return tenant.stagedInvites.filter((r) => r.status === 'error');
  }, [tenant.stagedInvites, filter]);

  const handleAddPasted = () => {
    if (!pasteInput.trim()) return;
    const rawTokensCount = splitBulkPasteTokens(pasteInput).length;
    const t0 = performance.now();
    const parsed = parseBulkEmailPaste(pasteInput, effectiveDefaultRole);
    const merged: StagedInviteRow[] = [
      ...tenant.stagedInvites,
      ...parsed.map((p) => ({ ...p, status: 'valid' as const, message: '' })),
    ];
    onUpdateStaged(merged);
    setParseLatencyMs(Math.max(4, Math.round(performance.now() - t0)));
    setImportNotice(
      rawTokensCount > 200
        ? `Bulk paste limit is 200 emails per batch — added first 200 of ${rawTokensCount} entries.`
        : null
    );
    setPasteInput('');
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const t0 = performance.now();
        const parsed = parseCsvInvites(reader.result, effectiveDefaultRole);
        if (parsed.length === 0) {
          setImportNotice('Uploaded CSV contained no invite rows. Expected columns: email,full_name,role.');
          return;
        }
        const merged: StagedInviteRow[] = [
          ...tenant.stagedInvites,
          ...parsed.map((p) => ({ ...p, status: 'valid' as const, message: '' })),
        ];
        onUpdateStaged(merged);
        setParseLatencyMs(Math.max(8, Math.round(performance.now() - t0)));
        setImportNotice(
          parsed.length >= 500
            ? 'CSV upload capped at 500 rows per batch for sub-300ms inline validation.'
            : null
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleLoadStressBatch = () => {
    const t0 = performance.now();
    const csv = generateStressTestCsv(tenant.security.verifiedDomain || `${tenant.slug || 'acme'}.com`);
    const parsed = parseCsvInvites(csv, effectiveDefaultRole);
    const merged: StagedInviteRow[] = [
      ...tenant.stagedInvites,
      ...parsed.map((p) => ({ ...p, status: 'valid' as const, message: '' })),
    ];
    onUpdateStaged(merged);
    setParseLatencyMs(Math.max(12, Math.round(performance.now() - t0)));
    setImportNotice(null);
  };

  const handleRowFieldChange = (
    id: string,
    field: 'email' | 'fullName' | 'role',
    value: string
  ) => {
    const next = tenant.stagedInvites.map((r) => {
      if (r.id !== id) return r;
      if (field === 'role') {
        return { ...r, role: value as Role, rawRole: value };
      }
      return { ...r, [field]: value };
    });
    onUpdateStaged(next);
  };

  const handleRemoveRow = (id: string) => {
    onUpdateStaged(tenant.stagedInvites.filter((r) => r.id !== id));
  };

  const handleApplyDefaultRoleToAll = () => {
    if (!canInvite || tenant.stagedInvites.length === 0) return;
    onUpdateStaged(
      tenant.stagedInvites.map((r) => ({
        ...r,
        role: effectiveDefaultRole,
        rawRole: effectiveDefaultRole,
      }))
    );
  };

  const handleQuarantineEdit = (
    id: string,
    field: 'email' | 'fullName' | 'role',
    value: string
  ) => {
    const next = tenant.quarantinedInvites.map((r) => {
      if (r.id !== id) return r;
      if (field === 'role') return { ...r, role: value as Role, rawRole: value };
      return { ...r, [field]: value };
    });
    onUpdateQuarantined(next);
  };

  const handleRemoveQuarantined = (id: string) => {
    onUpdateQuarantined(tenant.quarantinedInvites.filter((r) => r.id !== id));
  };

  const fixedQuarantinedCount = tenant.quarantinedInvites.filter(
    (r) => r.status === 'valid' || r.status === 'warning'
  ).length;

  const renderQuarantineDrawer = () => (
    <section className="border border-[#FECACA] bg-[#FEF2F2]/50 rounded-lg p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[#991B1B] flex items-center gap-2">
            <AlertCircle className="w-4 h-4" />
            Quarantined Invite Errors ({tenant.quarantinedInvites.length})
          </h2>
          <p className="mt-0.5 text-xs text-[#7F1D1D]">
            Valid invites from your batch were already dispatched. Fix the quarantined rows inline
            below or discard them.
          </p>
        </div>
        <button
          type="button"
          disabled={fixedQuarantinedCount === 0 || !canInvite}
          onClick={onDispatchQuarantined}
          className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F172A] rounded-lg hover:bg-[#1E293B] disabled:bg-[#CBD5E1] disabled:text-[#64748B] whitespace-nowrap"
        >
          Dispatch {fixedQuarantinedCount} Fixed Row{fixedQuarantinedCount === 1 ? '' : 's'}
        </button>
      </div>

      <div className="bg-white border border-[#FECACA] rounded-md divide-y divide-[#FEE2E2]">
        {tenant.quarantinedInvites.map((row) => (
          <div
            key={row.id}
            className="p-3 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center text-xs"
          >
            <div className="md:col-span-4">
              <input
                type="text"
                aria-label="Quarantined email address"
                value={row.email}
                onChange={(e) => handleQuarantineEdit(row.id, 'email', e.target.value)}
                className="w-full h-8 px-2.5 font-mono border border-[#CBD5E1] rounded bg-white text-[#0F172A]"
              />
            </div>
            <div className="md:col-span-3">
              <select
                aria-label="Quarantined role"
                value={row.reasonCode === 'UNKNOWN_ROLE' ? '__invalid__' : row.role}
                onChange={(e) => handleQuarantineEdit(row.id, 'role', e.target.value)}
                className={`w-full h-8 px-2 border rounded bg-white ${
                  row.reasonCode === 'UNKNOWN_ROLE'
                    ? 'border-[#FCA5A5] text-[#991B1B]'
                    : 'border-[#CBD5E1] text-[#0F172A]'
                }`}
              >
                {row.reasonCode === 'UNKNOWN_ROLE' && (
                  <option value="__invalid__" disabled>
                    {row.rawRole} (Invalid)
                  </option>
                )}
                <option value="Admin" disabled={currentRole !== 'Admin'}>
                  Admin
                </option>
                <option value="Member">Member</option>
                <option value="Viewer">Viewer</option>
              </select>
            </div>
            <div className="md:col-span-4">
              {row.status === 'error' ? (
                <span className="text-[#B91C1C]">
                  <span className="font-mono font-semibold">{row.reasonCode}</span> — {row.message}
                </span>
              ) : (
                <span className="text-[#15803D] font-medium">Fixed — ready to dispatch</span>
              )}
            </div>
            <div className="md:col-span-1 text-right">
              <button
                type="button"
                aria-label="Discard quarantined row"
                onClick={() => handleRemoveQuarantined(row.id)}
                className="p-1 text-[#94A3B8] hover:text-[#B91C1C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );

  return (
    <div className="space-y-7">
      {/* Header matching Wireframe Screen 1 */}
      <div className="border-b border-[#E2E8F0] pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#64748B]">
              Step 3 of 5 <span aria-hidden="true">·</span> Required (Min. 1 Admin){' '}
              <span aria-hidden="true">·</span> Est. ~4 mins
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#0F172A]">
              Invite your team & assign roles
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
              Add teammates via comma/newline paste or CSV upload, preview inline validation, or
              enable domain auto-join.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={!canInvite}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload CSV
            </button>
            <button
              type="button"
              onClick={() =>
                downloadSampleInvitesCsv(
                  tenant.security.verifiedDomain || `${tenant.slug || 'acme'}.com`
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#475569] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Sample CSV
            </button>
            <button
              type="button"
              onClick={() => setShowAutoJoinPanel((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                tenant.security.domainAutoJoin
                  ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
                  : 'bg-white text-[#0F172A] border-[#CBD5E1] hover:bg-[#F8FAFC]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Domain Auto-Join: {tenant.security.domainAutoJoin ? 'On' : 'Off'}
            </button>
          </div>
        </div>

        {/* Inline Domain Auto-Join Quick Panel */}
        {showAutoJoinPanel && (
          <div className="mt-4 p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-[#0F172A]">
                Verified Domain Auto-Join (@{tenant.security.verifiedDomain || 'unverified'})
              </div>
              <p className="text-xs text-[#64748B]">
                {tenant.security.domainVerified
                  ? 'Teammates signing in with a verified corporate address join automatically with bounded role permissions.'
                  : 'Verify your corporate domain in Step 2 first to activate Domain Auto-Join.'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                disabled={currentRole !== 'Admin' || !tenant.security.domainVerified}
                value={tenant.security.autoJoinRole}
                onChange={(e) =>
                  onToggleDomainAutoJoin(
                    tenant.security.domainAutoJoin,
                    e.target.value as 'Member' | 'Viewer'
                  )
                }
                className="h-9 px-3 text-xs bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
              >
                <option value="Member">Auto-join as Member</option>
                <option value="Viewer">Auto-join as Viewer</option>
              </select>
              <button
                type="button"
                disabled={currentRole !== 'Admin' || !tenant.security.domainVerified}
                onClick={() =>
                  onToggleDomainAutoJoin(
                    !tenant.security.domainAutoJoin,
                    tenant.security.autoJoinRole
                  )
                }
                className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F172A] rounded-md hover:bg-[#1E293B] disabled:bg-[#CBD5E1] whitespace-nowrap"
              >
                {tenant.security.domainAutoJoin ? 'Disable Auto-Join' : 'Enable Auto-Join'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bulk Paste & Default Batch Role Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="bulk-email-input" className="text-xs font-medium text-[#334155]">
              Paste emails (up to 200, comma or newline separated)
            </label>
            <button
              type="button"
              disabled={!canInvite}
              onClick={handleLoadStressBatch}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Test 100-row CSV batch (96 valid, 4 errors)
            </button>
          </div>
          <textarea
            id="bulk-email-input"
            rows={3}
            disabled={!canInvite}
            placeholder={`sarah@${tenant.security.verifiedDomain || 'acme.com'}, raj@${tenant.security.verifiedDomain || 'acme.com'}, invalid-email@, guest@partner.io`}
            value={pasteInput}
            onChange={(e) => setPasteInput(e.target.value)}
            className="w-full p-3 text-sm font-mono bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] disabled:bg-[#F8FAFC]"
          />
        </div>

        <div className="lg:col-span-4 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="default-batch-role" className="block text-xs font-medium text-[#334155]">
                Default batch role
              </label>
              {tenant.stagedInvites.length > 0 && canInvite && (
                <button
                  type="button"
                  onClick={handleApplyDefaultRoleToAll}
                  className="text-[11px] font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                >
                  Apply to all staged
                </button>
              )}
            </div>
            <select
              id="default-batch-role"
              disabled={!canInvite}
              value={effectiveDefaultRole}
              onChange={(e) => setDefaultRole(e.target.value as Role)}
              className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A]"
            >
              <option value="Admin" disabled={currentRole !== 'Admin'}>
                Admin{currentRole !== 'Admin' ? ' (Admin only)' : ''}
              </option>
              <option value="Member">Member</option>
              <option value="Viewer">Viewer</option>
            </select>
          </div>
          <button
            type="button"
            disabled={!canInvite || !pasteInput.trim()}
            onClick={handleAddPasted}
            className="w-full h-10 inline-flex items-center justify-center gap-1.5 px-4 text-xs font-medium text-white bg-[#0F172A] rounded-lg hover:bg-[#1E293B] disabled:bg-[#E2E8F0] disabled:text-[#64748B] transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add to Staging List
          </button>
        </div>
      </div>

      {importNotice && (
        <div className="px-4 py-2.5 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#92400E] flex items-center justify-between gap-2">
          <span>{importNotice}</span>
          <button
            type="button"
            aria-label="Dismiss import notice"
            onClick={() => setImportNotice(null)}
            className="p-0.5 text-[#92400E]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Prominent Quarantine Drawer when staging is empty so user immediately sees isolated rows */}
      {tenant.quarantinedInvites.length > 0 &&
        tenant.stagedInvites.length === 0 &&
        renderQuarantineDrawer()}

      {/* Staged Invites Data Table */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569] tabular-nums">
            <span className="font-semibold text-[#0F172A]">
              Staged invites ({counts.total} parsed)
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#15803D] font-medium">{counts.valid} valid</span>
            {counts.warning > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#B45309] font-medium">{counts.warning} external</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className={counts.error > 0 ? 'text-[#B91C1C] font-medium' : 'text-[#64748B]'}>
              {counts.error} {counts.error === 1 ? 'error' : 'errors'}
            </span>
            {parseLatencyMs !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[11px] text-[#64748B]">
                  Validated in {parseLatencyMs}ms
                </span>
              </>
            )}
          </div>

          {/* Interactive Filter Segmented Control */}
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg">
            {(
              [
                { id: 'all', label: `All (${counts.total})` },
                { id: 'valid', label: `Valid (${counts.valid})` },
                { id: 'warnings', label: `Warnings (${counts.warning})` },
                { id: 'errors', label: `Errors (${counts.error})` },
              ] as Array<{ id: FilterMode; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                  filter === tab.id
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border border-[#E2E8F0] rounded-lg bg-white overflow-hidden">
          {filteredRows.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm font-medium text-[#334155]">
                {tenant.stagedInvites.length === 0
                  ? 'No invites staged yet'
                  : 'No staged invites match this filter'}
              </p>
              <p className="text-xs text-[#64748B]">
                Paste emails above, upload a CSV file, or load the 100-row validation test batch.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-[#F8FAFC] border-b border-[#E2E8F0] z-10">
                  <tr className="text-[11px] font-semibold text-[#475569]">
                    <th className="py-2.5 px-3.5">Email Address</th>
                    <th className="py-2.5 px-3.5">Full Name (Opt.)</th>
                    <th className="py-2.5 px-3.5 w-36">Assigned Role</th>
                    <th className="py-2.5 px-3.5">Validation Status</th>
                    <th className="py-2.5 px-3 w-12 text-right">
                      <span className="sr-only">Remove</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-sm">
                  {filteredRows.map((row) => (
                    <tr
                      key={row.id}
                      className={`${
                        row.status === 'error'
                          ? 'bg-[#FEF2F2]/60'
                          : row.status === 'warning'
                          ? 'bg-[#FFFBEB]/50'
                          : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <td className="py-2 px-3.5">
                        <input
                          type="text"
                          disabled={!canInvite}
                          aria-label="Staged email address"
                          value={row.email}
                          onChange={(e) => handleRowFieldChange(row.id, 'email', e.target.value)}
                          className={`w-full min-w-[200px] h-8 px-2.5 text-xs font-mono rounded border ${
                            row.status === 'error' && row.reasonCode === 'INVALID_EMAIL_FORMAT'
                              ? 'border-[#FCA5A5] bg-white text-[#991B1B]'
                              : 'border-transparent hover:border-[#CBD5E1] focus:border-[#1D4ED8] bg-transparent focus:bg-white text-[#0F172A]'
                          }`}
                        />
                      </td>
                      <td className="py-2 px-3.5">
                        <input
                          type="text"
                          disabled={!canInvite}
                          aria-label="Staged full name"
                          placeholder="Optional name"
                          value={row.fullName}
                          onChange={(e) => handleRowFieldChange(row.id, 'fullName', e.target.value)}
                          className="w-full min-w-[140px] h-8 px-2.5 text-xs rounded border border-transparent hover:border-[#CBD5E1] focus:border-[#1D4ED8] bg-transparent focus:bg-white text-[#334155]"
                        />
                      </td>
                      <td className="py-2 px-3.5">
                        <select
                          disabled={!canInvite}
                          aria-label="Assigned role"
                          value={row.reasonCode === 'UNKNOWN_ROLE' ? '__invalid__' : row.role}
                          onChange={(e) => handleRowFieldChange(row.id, 'role', e.target.value)}
                          className={`w-full h-8 px-2 text-xs font-medium rounded border bg-white ${
                            row.reasonCode === 'UNKNOWN_ROLE'
                              ? 'border-[#FCA5A5] text-[#991B1B]'
                              : 'border-[#CBD5E1] text-[#0F172A]'
                          }`}
                        >
                          {row.reasonCode === 'UNKNOWN_ROLE' && (
                            <option value="__invalid__" disabled>
                              {row.rawRole} (Invalid)
                            </option>
                          )}
                          <option value="Admin" disabled={currentRole !== 'Admin'}>
                            Admin
                          </option>
                          <option value="Member">Member</option>
                          <option value="Viewer">Viewer</option>
                        </select>
                      </td>
                      <td className="py-2 px-3.5 text-xs">
                        {row.status === 'valid' && (
                          <span className="inline-flex items-center gap-1.5 text-[#15803D] font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Ready to send
                          </span>
                        )}
                        {row.status === 'warning' && (
                          <span className="inline-flex items-center gap-1.5 text-[#B45309]">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{row.message}</span>
                          </span>
                        )}
                        {row.status === 'error' && (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1.5 text-[#B91C1C] font-medium">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{row.message}</span>
                            </span>
                            {row.reasonCode && (
                              <div className="font-mono text-[10px] text-[#991B1B]">
                                {row.reasonCode}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          disabled={!canInvite}
                          aria-label={`Remove ${row.email}`}
                          onClick={() => handleRemoveRow(row.id)}
                          className="p-1.5 text-[#94A3B8] hover:text-[#B91C1C] rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Row-Level Quarantine Drawer (shown below staging table when staging list is also populated) */}
      {tenant.quarantinedInvites.length > 0 &&
        tenant.stagedInvites.length > 0 &&
        renderQuarantineDrawer()}

      {/* Role Permissions Quick Reference */}
      <section className="pt-2 border-t border-[#E2E8F0]">
        <h3 className="text-xs font-semibold text-[#334155]">Role permissions summary</h3>
        <dl className="mt-2.5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <dt className="font-semibold text-[#0F172A]">Admin</dt>
            <dd className="mt-0.5 text-[#64748B]">
              Full workspace control, billing, security/SSO, user management, role changes, and
              audit log export.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-[#0F172A]">Member</dt>
            <dd className="mt-0.5 text-[#64748B]">
              Standard product access; creates and collaborates in workspaces. Cannot alter
              security policies or promote Admins.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-[#0F172A]">Viewer</dt>
            <dd className="mt-0.5 text-[#64748B]">
              Read-only access to shared dashboards and items. Blocked from all administrative or
              invite endpoints (HTTP 403).
            </dd>
          </div>
        </dl>
      </section>

      {/* Footer Actions matching Wireframe Screen 1 */}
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
            disabled={!canInvite || counts.sendable === 0}
            onClick={() => onDispatchValid(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] disabled:bg-[#CBD5E1] disabled:text-[#64748B] whitespace-nowrap tabular-nums"
          >
            <span>
              Send {counts.sendable} Valid Invite{counts.sendable === 1 ? '' : 's'}
              {counts.error > 0 ? ` (Quarantine ${counts.error})` : ' & Continue'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onSkip}
            className="px-4 py-2.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap"
          >
            {tenant.members.length > 1 ? 'Continue' : 'Skip'}
          </button>
        </div>
      </div>
    </div>
  );
};
