import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  MailWarning,
  Search,
  Send,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { InviteStatus, Role, TenantWorkspace } from '../../types/onboarding';
import { formatUtcTimestamp, isValidEmailStrict } from '../../utils/validation';

interface TeamRbacViewProps {
  tenant: TenantWorkspace;
  currentRole: Role;
  onUpdateRole: (memberId: string, role: Role) => boolean;
  onRemoveMember: (memberId: string) => boolean;
  onResendInvite: (memberId: string) => boolean;
  onFixBounced: (memberId: string, correctedEmail: string) => boolean;
  onSimulateAccept: (memberId: string) => void;
  onSimulateBounce: (memberId: string) => void;
  onToggleOpenMemberInvites: (enabled: boolean) => boolean;
  onJumpToInviteStep: () => void;
}

export const TeamRbacView: React.FC<TeamRbacViewProps> = ({
  tenant,
  currentRole,
  onUpdateRole,
  onRemoveMember,
  onResendInvite,
  onFixBounced,
  onSimulateAccept,
  onSimulateBounce,
  onToggleOpenMemberInvites,
  onJumpToInviteStep,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | InviteStatus>('All');
  const [editingBouncedId, setEditingBouncedId] = useState<string | null>(null);
  const [correctedEmail, setCorrectedEmail] = useState('');
  const [bounceFixError, setBounceFixError] = useState<string | null>(null);

  const handleSaveBounceFix = (memberId: string) => {
    if (!isValidEmailStrict(correctedEmail)) {
      setBounceFixError('Enter a valid email address.');
      return;
    }
    const ok = onFixBounced(memberId, correctedEmail);
    if (ok) {
      setEditingBouncedId(null);
      setCorrectedEmail('');
      setBounceFixError(null);
    }
  };

  const activeAdminsCount = tenant.members.filter(
    (m) => m.role === 'Admin' && m.inviteStatus === 'Accepted'
  ).length;

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tenant.members.filter((m) => {
      if (statusFilter !== 'All' && m.inviteStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        m.email.toLowerCase().includes(q) ||
        m.fullName.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
      );
    });
  }, [tenant.members, searchQuery, statusFilter]);

  return (
    <div className="space-y-8">
      <div className="border-b border-[#E2E8F0] pb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#64748B]">
            Team Directory & RBAC Enforcement <span aria-hidden="true">·</span>{' '}
            <span className="font-mono tabular-nums">{activeAdminsCount} active Admin{activeAdminsCount === 1 ? '' : 's'}</span>{' '}
            <span aria-hidden="true">·</span> Viewing as{' '}
            <span className="font-semibold text-[#334155]">{currentRole}</span>
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#0F172A]">
            Members & role permissions
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Manage role assignments, track invite acceptance, and test role-based access safeguards.
          </p>
        </div>

        <button
          type="button"
          onClick={onJumpToInviteStep}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-3.5 h-3.5" />
          Bulk Invite Teammates
        </button>
      </div>

      {/* Member Invite Policy Bar */}
      <div className="p-4 rounded-lg bg-white border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <div className="text-sm font-medium text-[#0F172A] flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#1D4ED8]" />
            Open Member Invites Policy
          </div>
          <p className="text-xs text-[#64748B]">
            When enabled, standard Members may invite other Members (but never Admins or modify
            workspace settings).
          </p>
        </div>
        <button
          type="button"
          onClick={() => onToggleOpenMemberInvites(!tenant.security.openMemberInvites)}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
            tenant.security.openMemberInvites
              ? 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]'
              : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
          }`}
        >
          {tenant.security.openMemberInvites ? 'Enabled for Members' : 'Restricted to Admins Only'}
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name, email, or role..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg">
          {(['All', 'Accepted', 'Pending', 'Bounced'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === tab
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Directory Table */}
      <div className="border border-[#E2E8F0] rounded-lg bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
              <tr className="text-[11px] font-semibold text-[#475569]">
                <th className="py-3 px-4">Member</th>
                <th className="py-3 px-4 w-36">Role</th>
                <th className="py-3 px-4">Invite Status</th>
                <th className="py-3 px-4">Invited</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-xs text-[#64748B]">
                    No workspace members match your filter.
                  </td>
                </tr>
              ) : (
                filteredMembers.map((member) => {
                  const isSoleAdmin =
                    member.role === 'Admin' &&
                    member.inviteStatus === 'Accepted' &&
                    activeAdminsCount <= 1;

                  return (
                    <tr key={member.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {member.avatarUrl ? (
                            <img
                              src={member.avatarUrl}
                              alt={member.fullName}
                              referrerPolicy="no-referrer"
                              className="w-8 h-8 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] flex items-center justify-center text-xs font-semibold text-[#334155] shrink-0">
                              {member.fullName
                                .trim()
                                .split(/\s+/)
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((p) => p[0]?.toUpperCase())
                                .join('') ||
                                member.email[0]?.toUpperCase() ||
                                '?'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#0F172A] truncate">
                              {member.fullName}
                              {member.isCurrentUser && (
                                <span className="ml-1.5 text-xs font-normal text-[#64748B]">
                                  (Primary owner)
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-mono text-[#64748B] truncate">
                              {member.email}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Role for ${member.fullName}`}
                          value={member.role}
                          onChange={(e) => onUpdateRole(member.id, e.target.value as Role)}
                          className="h-8 px-2.5 text-xs font-medium bg-white border border-[#CBD5E1] rounded-md text-[#0F172A]"
                        >
                          <option value="Admin">Admin</option>
                          <option value="Member">Member</option>
                          <option value="Viewer">Viewer</option>
                        </select>
                        {isSoleAdmin && (
                          <div className="mt-1 text-[10px] text-[#64748B]">Sole active Admin</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {member.inviteStatus === 'Accepted' && (
                          <span className="inline-flex items-center gap-1.5 text-[#15803D] font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Accepted
                          </span>
                        )}
                        {member.inviteStatus === 'Pending' && (
                          <div>
                            <span className="inline-flex items-center gap-1.5 text-[#B45309] font-medium">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              Pending
                            </span>
                            {member.lastRemindedAt && (
                              <div className="text-[11px] text-[#64748B] font-mono">
                                Reminded {formatUtcTimestamp(member.lastRemindedAt)}
                              </div>
                            )}
                          </div>
                        )}
                        {member.inviteStatus === 'Bounced' && (
                          <div>
                            <span className="inline-flex items-center gap-1.5 text-[#B91C1C] font-medium">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              Bounced — Check Email
                            </span>
                            {member.bounceReason && (
                              <div className="text-[11px] text-[#991B1B] max-w-xs truncate">
                                {member.bounceReason}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-[#64748B] tabular-nums whitespace-nowrap">
                        {formatUtcTimestamp(member.invitedAt)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {member.inviteStatus === 'Bounced' && (
                            editingBouncedId === member.id ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  handleSaveBounceFix(member.id);
                                }}
                                className="inline-flex flex-wrap items-center justify-end gap-1.5"
                              >
                                <div className="text-left">
                                  <input
                                    type="email"
                                    aria-label={`Corrected email for ${member.fullName}`}
                                    value={correctedEmail}
                                    onChange={(e) => {
                                      setCorrectedEmail(e.target.value);
                                      setBounceFixError(null);
                                    }}
                                    className="h-7 px-2 text-xs font-mono border border-[#CBD5E1] rounded bg-white text-[#0F172A] w-44"
                                  />
                                  {bounceFixError && (
                                    <div className="text-[10px] text-[#B91C1C] mt-0.5">
                                      {bounceFixError}
                                    </div>
                                  )}
                                </div>
                                <button
                                  type="submit"
                                  className="px-2.5 py-1 text-xs font-medium text-white bg-[#0F172A] rounded hover:bg-[#1E293B] whitespace-nowrap"
                                >
                                  Save & Send
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingBouncedId(null);
                                    setBounceFixError(null);
                                  }}
                                  className="px-2 py-1 text-xs text-[#64748B] hover:text-[#0F172A]"
                                >
                                  Cancel
                                </button>
                              </form>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingBouncedId(member.id);
                                  setCorrectedEmail(member.email);
                                  setBounceFixError(null);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#991B1B] bg-white border border-[#FECACA] rounded hover:bg-[#FEF2F2] whitespace-nowrap"
                              >
                                Fix & Re-Send
                              </button>
                            )
                          )}
                          {member.inviteStatus === 'Pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => onResendInvite(member.id)}
                                title="Resend invite email"
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#334155] bg-white border border-[#CBD5E1] rounded hover:bg-[#F1F5F9] whitespace-nowrap"
                              >
                                <Send className="w-3 h-3" />
                                Resend
                              </button>
                              <button
                                type="button"
                                onClick={() => onSimulateAccept(member.id)}
                                title="Simulate invite acceptance"
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#15803D] bg-white border border-[#BBF7D0] rounded hover:bg-[#F0FDF4] whitespace-nowrap"
                              >
                                <UserCheck className="w-3 h-3" />
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => onSimulateBounce(member.id)}
                                title="Simulate SMTP bounce webhook"
                                className="p-1.5 text-[#94A3B8] hover:text-[#B45309] rounded"
                              >
                                <MailWarning className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            aria-label={`Remove ${member.fullName}`}
                            onClick={() => onRemoveMember(member.id)}
                            className="p-1.5 text-[#94A3B8] hover:text-[#B91C1C] rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* RBAC Permission Matrix */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-[#0F172A]">RBAC permission matrix</h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Switch your active role in the left sidebar to verify real-time HTTP 403 enforcement
            across these boundaries.
          </p>
        </div>

        <div className="border border-[#E2E8F0] rounded-lg bg-white overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
              <tr className="text-[11px] font-semibold text-[#475569]">
                <th className="py-2.5 px-4">Capability</th>
                <th className="py-2.5 px-4">Workspace Admin</th>
                <th className="py-2.5 px-4">Member</th>
                <th className="py-2.5 px-4">Viewer / Guest</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-[#334155]">
              {[
                {
                  cap: 'Workspace settings, subdomain & data region',
                  admin: 'Full write',
                  member: 'Blocked (403)',
                  viewer: 'Blocked (403)',
                },
                {
                  cap: 'Security policy, domain verification & SSO',
                  admin: 'Full write',
                  member: 'Blocked (403)',
                  viewer: 'Blocked (403)',
                },
                {
                  cap: 'Invite standard Members',
                  admin: 'Allowed',
                  member: tenant.security.openMemberInvites ? 'Allowed (Policy On)' : 'Blocked (Policy Off)',
                  viewer: 'Blocked (403)',
                },
                {
                  cap: 'Promote users to Admin & role management',
                  admin: 'Allowed (Last-Admin Guard)',
                  member: 'Blocked (403)',
                  viewer: 'Blocked (403)',
                },
                {
                  cap: 'View & export immutable audit log',
                  admin: 'Allowed (CSV / JSON)',
                  member: 'Blocked (403)',
                  viewer: 'Blocked (403)',
                },
              ].map((row) => (
                <tr key={row.cap}>
                  <td className="py-2.5 px-4 font-medium text-[#0F172A]">{row.cap}</td>
                  <td className="py-2.5 px-4 text-[#15803D] font-medium">{row.admin}</td>
                  <td
                    className={`py-2.5 px-4 ${
                      row.member.includes('Allowed') ? 'text-[#15803D]' : 'text-[#64748B]'
                    }`}
                  >
                    {row.member}
                  </td>
                  <td className="py-2.5 px-4 text-[#B91C1C]">{row.viewer}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
