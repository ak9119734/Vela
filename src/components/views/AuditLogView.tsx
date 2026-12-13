import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Download,
  FileJson,
  Lock,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { AuditEventType, Role, TenantWorkspace } from '../../types/onboarding';
import { exportAuditEventsToCsv, exportAuditEventsToJson } from '../../utils/onboardingMetrics';
import { formatUtcTimestamp } from '../../utils/validation';

interface AuditLogViewProps {
  tenant: TenantWorkspace;
  currentRole: Role;
}

export const AuditLogView: React.FC<AuditLogViewProps> = ({ tenant, currentRole }) => {
  const [search, setSearch] = useState('');
  const [eventTypeFilter, setEventTypeFilter] = useState<'ALL' | AuditEventType>('ALL');
  const [roleFilter, setRoleFilter] = useState<'ALL' | Role>('ALL');
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);

  const uniqueEventTypes = useMemo(() => {
    const set = new Set<AuditEventType>();
    tenant.auditEvents.forEach((e) => set.add(e.event_type));
    return Array.from(set);
  }, [tenant.auditEvents]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenant.auditEvents.filter((evt) => {
      if (eventTypeFilter !== 'ALL' && evt.event_type !== eventTypeFilter) return false;
      if (roleFilter !== 'ALL' && evt.actor_role !== roleFilter) return false;
      if (!q) return true;
      return (
        evt.event_id.toLowerCase().includes(q) ||
        evt.event_type.toLowerCase().includes(q) ||
        evt.actor_email.toLowerCase().includes(q) ||
        evt.actor_role.toLowerCase().includes(q) ||
        evt.target_resource_id.toLowerCase().includes(q) ||
        evt.previous_value.toLowerCase().includes(q) ||
        evt.new_value.toLowerCase().includes(q)
      );
    });
  }, [tenant.auditEvents, search, eventTypeFilter, roleFilter]);

  if (currentRole !== 'Admin') {
    return (
      <div className="border border-[#FECACA] bg-[#FEF2F2]/60 rounded-lg p-8 max-w-2xl space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#991B1B]">
          <ShieldAlert className="w-5 h-5" />
          HTTP 403 — Audit Log Access Restricted
        </div>
        <p className="text-sm text-[#7F1D1D] leading-relaxed">
          You are currently viewing this workspace as <span className="font-semibold">{currentRole}</span>.
          Immutable onboarding audit trails (<code className="font-mono text-xs">audit_events</code>) and compliance exports are strictly
          scoped to <span className="font-semibold">Workspace Admins</span>.
        </p>
        <p className="text-xs text-[#991B1B]">
          Switch the RBAC Role Simulator in the left sidebar back to Admin to inspect or export
          audit logs.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div className="border-b border-[#E2E8F0] pb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#64748B]">
            Security & Compliance <span aria-hidden="true">·</span> Append-only immutable log{' '}
            <span aria-hidden="true">·</span> 365-day minimum retention
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#0F172A]">
            Onboarding audit log
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Every tenant configuration change, invite batch, delegation, role update, and RBAC
            denial is recorded with zero update/delete privileges.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={filteredEvents.length === 0}
            onClick={() => exportAuditEventsToCsv(filteredEvents, tenant.slug)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap tabular-nums"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV ({filteredEvents.length})
          </button>
          <button
            type="button"
            disabled={filteredEvents.length === 0}
            onClick={() => exportAuditEventsToJson(filteredEvents, tenant.slug)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap tabular-nums"
          >
            <FileJson className="w-3.5 h-3.5" />
            Export JSON ({filteredEvents.length})
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter by event ID, actor email, or payload..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A]"
            />
          </div>

          <select
            aria-label="Filter by audit event type"
            value={eventTypeFilter}
            onChange={(e) => setEventTypeFilter(e.target.value as 'ALL' | AuditEventType)}
            className="h-9 px-3 text-xs font-mono bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A]"
          >
            <option value="ALL">All event types ({tenant.auditEvents.length})</option>
            {uniqueEventTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by actor role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'ALL' | Role)}
            className="h-9 px-3 text-xs bg-white border border-[#CBD5E1] rounded-lg text-[#0F172A]"
          >
            <option value="ALL">All actor roles</option>
            <option value="Admin">Admin</option>
            <option value="Member">Member</option>
            <option value="Viewer">Viewer</option>
          </select>
        </div>

        <div className="inline-flex items-center gap-1.5 text-xs font-mono text-[#64748B]">
          <Lock className="w-3.5 h-3.5" />
          Scoped to {tenant.tenantId}
        </div>
      </div>

      {/* Append-Only Events Table */}
      <div className="border border-[#E2E8F0] rounded-lg bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0]">
              <tr className="text-[11px] font-semibold text-[#475569]">
                <th className="py-3 px-3 w-8">
                  <span className="sr-only">Expand</span>
                </th>
                <th className="py-3 px-3">UTC Timestamp</th>
                <th className="py-3 px-3">Event Type</th>
                <th className="py-3 px-3">Actor</th>
                <th className="py-3 px-3">Target & Change Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#64748B]">
                    No audit events match your search criteria.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((evt) => {
                  const expanded = expandedEventId === evt.event_id;
                  const isDenied = evt.event_type === 'RBAC_ACCESS_DENIED';
                  const isBounced = evt.event_type === 'INVITE_BOUNCED';
                  return (
                    <React.Fragment key={evt.event_id}>
                      <tr
                        onClick={() =>
                          setExpandedEventId(expanded ? null : evt.event_id)
                        }
                        className="hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        <td className="py-3 px-3 text-[#64748B]">
                          <button
                            type="button"
                            aria-expanded={expanded}
                            aria-label={expanded ? `Collapse details for ${evt.event_id}` : `Expand details for ${evt.event_id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedEventId(expanded ? null : evt.event_id);
                            }}
                            className="p-0.5 text-[#64748B] hover:text-[#0F172A] rounded"
                          >
                            {expanded ? (
                              <ChevronDown className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </td>
                        <td className="py-3 px-3 font-mono text-[#475569] tabular-nums whitespace-nowrap">
                          {formatUtcTimestamp(evt.UTC_timestamp)}
                        </td>
                        <td className="py-3 px-3 font-mono whitespace-nowrap">
                          <span
                            className={`font-medium ${
                              isDenied || isBounced
                                ? 'text-[#B91C1C]'
                                : evt.event_type === 'WORKSPACE_ACTIVATED'
                                ? 'text-[#15803D]'
                                : 'text-[#0F172A]'
                            }`}
                          >
                            {evt.event_type}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-mono text-[#0F172A]">{evt.actor_email}</div>
                          <div className="text-[11px] text-[#64748B]">
                            {evt.actor_role} <span aria-hidden="true">·</span> {evt.actor_user_id}
                          </div>
                        </td>
                        <td className="py-3 px-3 max-w-md">
                          <div className="font-mono text-[#334155] truncate">{evt.new_value}</div>
                          <div className="text-[11px] text-[#64748B] font-mono">
                            target: {evt.target_resource_id}
                          </div>
                        </td>
                      </tr>
                      {expanded && (
                        <tr className="bg-[#F8FAFC]">
                          <td colSpan={5} className="px-6 py-4">
                            <dl className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono text-[11px]">
                              <div>
                                <dt className="text-[#64748B]">event_id / tenant_id</dt>
                                <dd className="mt-0.5 text-[#0F172A]">
                                  {evt.event_id} · {evt.tenant_id}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[#64748B]">previous_value</dt>
                                <dd className="mt-0.5 text-[#475569] break-all">
                                  {evt.previous_value}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[#64748B]">new_value</dt>
                                <dd className="mt-0.5 text-[#0F172A] break-all">
                                  {evt.new_value}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[#64748B]">ip_address</dt>
                                <dd className="mt-0.5 text-[#334155]">{evt.ip_address}</dd>
                              </div>
                              <div className="md:col-span-2">
                                <dt className="text-[#64748B]">user_agent</dt>
                                <dd className="mt-0.5 text-[#334155] break-all">
                                  {evt.user_agent}
                                </dd>
                              </div>
                            </dl>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
