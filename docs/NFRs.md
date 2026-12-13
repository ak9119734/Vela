# Non-Functional Requirements (NFRs): Vela Self-Serve Multi-Tenant Onboarding Portal

**Product:** Vela Workspace Onboarding Portal  
**Document Type:** Non-Functional Requirements Specification  

---

## 1. Setup-Time & Performance Targets

### 1.1 End-to-End Time-to-Value (TTV)
| Metric | Target | Enforcement in Vela Portal |
| :--- | :--- | :--- |
| **Full Self-Serve Onboarding (Steps 1–5)** | **≤ 15 minutes** (sum of estimates: `2 + 3 + 4 + 4 + 1 = 14 mins`) | Persistent setup tracker dynamically recalculates remaining minutes as steps are completed or skipped. |
| **Fast-Track Go-Live (Deferring Optional Step 4)** | **≤ 10 minutes** | Step 4 (*Starter Templates & Integrations*) and Growth-tier Step 2 are explicitly non-blocking (`Skip for launch`). |
| **Solo-Admin Launch Path** | **≤ 6 minutes** | Step 3 requires a minimum of 1 active Workspace Admin; a solo Admin can skip bulk invites and launch immediately. |

### 1.2 Interactive Responsiveness & Batch Latency
| Operation | Target Latency | Implementation Notes |
| :--- | :--- | :--- |
| **Subdomain Slug Availability Check** | **< 300 ms** | Synchronous client-side format, reserved-namespace, and cross-tenant collision check with live millisecond display. |
| **Automated Tenant Provisioning (Step 1)** | **< 5 seconds** | Immediate isolated tenant initialization (~550ms visual confirmation transition) with double-submit prevention. |
| **Bulk Email Paste Validation (up to 200 entries)** | **< 300 ms** | Quote-aware tokenizer (`splitBulkPasteTokens`) caps batches at 200 entries with explicit user notice if truncated. |
| **CSV Upload & Inline Validation (up to 500 rows)** | **< 300 ms** | Single-pass RFC-4180 parser (`parseCsvInvites`) and batch deduplication (`revalidateStagingList`) with measured ms readout. |
| **100-Row Stress Test Benchmark** | **< 50 ms** typical | Built-in 100-row test generator (96 valid + 4 deterministic error rows) verifies sub-300ms staging performance in-app. |

### 1.3 Persistence & Storage Safety
- **Multi-Tenant State Isolation:** All workspaces, members, staged/quarantined invites, delegations, and audit records are partitioned by `tenantId` (`ten_*`).
- **Hydration Resilience:** Persisted `localStorage` state (`vela_onboarding_portal_v1`) undergoes structural validation (`isValidPersistedTenant`) on load; corrupted or partial payloads safely fall back to the seeded tenant without crashing.
- **Storage Quota Handling:** If `localStorage.setItem` throws a quota error (e.g., after oversized media), the UI surfaces a non-blocking warning banner rather than failing silently; brand logo uploads are capped at **2 MB**.

---

## 2. Validation & Error Handling for Bad Invite or User Data

### 2.1 Strict Input Validation Rules
1. **Email Validation (`isValidEmailStrict`):**
   - Maximum length: 254 characters (local part ≤ 64 characters).
   - Rejects leading, trailing, or consecutive dots in local part (e.g., `.a@acme.com`, `a..b@acme.com`, `..@acme.com`).
   - Domain portion must pass strict hostname validation.
2. **Corporate Domain Validation (`isValidDomainStrict`):**
   - Strips optional leading `@`, maximum length 253 characters.
   - Requires valid DNS labels (no leading/trailing hyphens or consecutive dots) and an alphabetic TLD of **≥ 2 characters** (rejects `acme.c`, `-acme.com`, `acme..com`).
3. **Subdomain Slug Validation (`validateSlugAvailability`):**
   - Enforces `^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?$` (3–32 characters).
   - Rejects reserved platform namespaces (`admin`, `api`, `app`, `auth`, `billing`, `console`, `docs`, `help`, `login`, `mail`, `portal`, `security`, `status`, `support`, `system`, `www`) and any slug already claimed by another tenant.
4. **SAML 2.0 Metadata Validation:**
   - When SAML SSO is enabled, both *IdP Entity ID* and *SSO Target URL* must begin with `https://`.
5. **CSV & Bulk Paste Resilience:**
   - Strips UTF-8 BOM (`\uFEFF`) from Excel-exported CSV headers.
   - Supports RFC-4180 quoted CSV values containing commas and escaped quotes (`""`).
   - Supports quote-aware bulk paste for `"Last, First" <email@domain.com>`, `First Last <email@domain.com>`, `<email@domain.com>`, and `mailto:` prefixes.
   - Surfaces a clear notice if an uploaded CSV is empty or exceeds the 500-row batch cap.

### 2.2 Invite Validation States & Deterministic Reason Codes
| Severity | Reason Code | Trigger Condition | User Resolution Path |
| :--- | :--- | :--- | :--- |
| **Error** (Blocks row) | `INVALID_EMAIL_FORMAT` | Fails strict RFC email syntax or TLD check. | Edit email inline in staging table or Quarantine Drawer, or delete row. |
| **Error** (Blocks row) | `UNKNOWN_ROLE` | CSV/input role is not a recognized alias for `Admin`, `Member`, or `Viewer`. | Select a valid role from the inline dropdown (displays `<rawRole> (Invalid)` until corrected). |
| **Error** (Blocks row) | `DUPLICATE_ENTRY` | Same email (case-insensitive) appears earlier in the same staging/quarantine batch. | Remove duplicate or change email address. |
| **Error** (Blocks row) | `ALREADY_INVITED` | Email already exists in the active tenant's member directory (`Accepted`, `Pending`, or `Bounced`). | Remove row or manage existing member in Team & RBAC. |
| **Warning** (Sendable) | `DISPOSABLE_DOMAIN` | Email domain matches known throwaway mail providers (`mailinator.com`, `tempmail.com`, etc.). | Confirm guest access or replace with corporate address. |
| **Warning** (Sendable) | `EXTERNAL_DOMAIN` | Email domain differs from the tenant's configured corporate domain. | Confirm external guest access or assign least-privilege `Viewer` role. |
| **Valid** (Sendable) | *(none)* | Passes all checks and matches corporate domain. | Ready for immediate dispatch. |

### 2.3 Partial-Failure Quarantine & Post-Send Bounce Recovery
- **Zero All-or-Nothing Failure:** Dispatching a staged batch sends all `valid` and `warning` rows immediately while moving `error` rows to the **Quarantine Drawer** without losing user progress.
- **Cross-Mutation Revalidation:** Both `stagedInvites` and `quarantinedInvites` automatically revalidate whenever invites are dispatched, bounced emails are corrected, security domains change, or members are removed—eliminating duplicate member race conditions.
- **SMTP Delivery Bounce Handling:** Post-dispatch bounces transition the member to `Bounced — Check Email` with bounce reason details and provide inline **Fix Email & Resend** (with corporate-domain typo suggestion and duplicate-email check) in both *Go-Live Status* and *Team & RBAC*.

---

## 3. Multi-User & Role-Based Access Control (RBAC)

### 3.1 Role Hierarchy & Enforcement Matrix
Every protected action is gated centrally via `canPerformRbacAction(role, action, tenant)` and `enforceRbac(action, targetResourceId)`. Unauthorized calls return an explicit **HTTP 403** error message and write an `RBAC_ACCESS_DENIED` entry to the audit log.

| Capability / Action Key | Workspace Admin (`Admin`) | Standard Member (`Member`) | Read-Only Viewer (`Viewer`) |
| :--- | :--- | :--- | :--- |
| Edit workspace settings, subdomain & data region (`edit_workspace_settings`) | **Allowed** | Blocked (`HTTP 403`) | Blocked (`HTTP 403`) |
| Edit security policy, DNS verification, MFA, SSO & invite policy (`edit_security_policy`) | **Allowed** | Blocked (`HTTP 403`) | Blocked (`HTTP 403`) |
| Delegate onboarding steps via magic-link (`delegate_step`) | **Allowed** | Blocked (`HTTP 403`) | Blocked (`HTTP 403`) |
| Invite standard Members & Viewers / resend / fix bounces (`invite_members`) | **Allowed** | **Conditional** — Allowed only if `openMemberInvites = true`; else Blocked (`HTTP 403`) | Blocked (`HTTP 403`) |
| Invite or promote users to Admin (`invite_admins`) | **Allowed** | Blocked (`HTTP 403`) | Blocked (`HTTP 403`) |
| Change member roles (`change_roles`) | **Allowed** (with Last-Admin Guard) | Blocked (`HTTP 403`) | Blocked (`HTTP 403`) |
| Remove workspace members (`remove_members`) | **Allowed** (with Last-Admin Guard) | Blocked (`HTTP 403`) | Blocked (`HTTP 403`) |
| Configure starter templates & integrations (`configure_templates`) | **Allowed** | **Allowed** | Blocked (`HTTP 403`) |
| Activate live workspace (`activate_workspace`) | **Allowed** (when required gates pass) | Blocked (`HTTP 403`) | Blocked (`HTTP 403`) |
| View & export onboarding audit log (`view_audit_log`) | **Allowed** (CSV & JSON) | Blocked (`HTTP 403`) | Blocked (`HTTP 403`) |

### 3.2 Mandatory Security Invariants
- **Last-Admin Lockout Protection:** The system prohibits downgrading or removing a member if they are the sole `Accepted` Workspace Admin (`activeAdmins.length <= 1`), instructing the actor to promote another active Admin first.
- **No Privilege Escalation via Batch Defaults or Auto-Join:**
  - Verified Domain Auto-Join permits only `Member` or `Viewer` default roles (never `Admin`) and automatically disables if the corporate domain is unverified.
  - When a `Member` uses Step 3 with `openMemberInvites` enabled, the `Admin` role option is disabled and any stale `"Admin"` batch default automatically falls back to `Member`; attempting to dispatch an `Admin` invite from staging or quarantine triggers an `HTTP 403` block.
- **Scoped Delegation Isolation:** Delegated magic-links are scoped strictly to either Step 2 (`?scope=security`) or Step 4 (`?scope=starter`), and delegate completion simulation is gated to Workspace Admins.
- **Launch Gate Enforcement:** `activateWorkspace` validates both `Admin` authorization, idempotency (`!tenant.isLive`), and `computeReadiness(tenant).allRequiredGatesReadyForLaunch` at the store level.

---

## 4. Audit Logging of Who Configured What

### 4.1 Immutability, Scope & Retention
- **Append-Only Architecture:** Audit events (`tenant.auditEvents`) are strictly append-only with zero edit or delete controls in the UI or store.
- **Strict Tenant Isolation:** Every record carries `tenant_id` and is rendered/exported exclusively within its owning tenant context.
- **Compliance Retention Target:** Designed for 365-day minimum retention with an initial Go-Live audit snapshot hash (`sha256:...`) locked upon workspace activation.

### 4.2 Audit Event Schema
Every recorded `AuditEvent` conforms to the following structure:

| Field | Type | Description |
| :--- | :--- | :--- |
| `event_id` | `string` | Unique identifier (`evt_*`) |
| `tenant_id` | `string` | Owning isolated tenant ID (`ten_*`) |
| `UTC_timestamp` | `string` (ISO-8601) | Exact UTC timestamp formatted consistently in UI and exports |
| `event_type` | `AuditEventType` | Canonical action category (see Section 4.3) |
| `actor_user_id` | `string` | Acting user ID, delegate ID (`dlg_*`), or system actor (`sys_webhook`) |
| `actor_email` | `string` | Email address of the human or system actor |
| `actor_role` | `Role` | Role held by the actor at the time of the action (`Admin`, `Member`, `Viewer`) |
| `target_resource_id` | `string` | ID of the affected tenant, step, domain, member, policy, or invite batch |
| `previous_value` | `string` | Serialized state prior to mutation |
| `new_value` | `string` | Serialized state after mutation (or denial reason for 403 events) |
| `ip_address` | `string` | Request origin IP address |
| `user_agent` | `string` | Client user-agent metadata |

### 4.3 Audited Event Catalog
The portal captures **17 canonical event types** covering the entire onboarding lifecycle:
- **Workspace & Provisioning:** `WORKSPACE_CREATED`, `WORKSPACE_UPDATED`, `WORKSPACE_ACTIVATED`
- **Security & Delegation:** `DOMAIN_VERIFIED`, `SECURITY_POLICY_UPDATED`, `SSO_CONFIGURED`, `STEP_DELEGATED`, `DELEGATED_STEP_COMPLETED`
- **Team & Invites:** `INVITE_BATCH_SENT`, `INVITE_RESENT`, `INVITE_ACCEPTED`, `INVITE_BOUNCED`, `INVITE_FIXED_RESENT`, `ROLE_UPDATED`, `MEMBER_REMOVED`
- **Starter Setup:** `TEMPLATE_APPLIED`, `INTEGRATION_CONNECTED`
- **Access Control:** `RBAC_ACCESS_DENIED`

### 4.4 Search, Filtering & Compliance Export
- **Interactive Inspection:** Workspace Admins can search across event ID, event type, actor email/role, target resource, and before/after diffs; filter by event type and actor role; and expand any row to inspect full forensic metadata.
- **Authorized Exports:** Both **CSV** (RFC-4180 escaped for commas, quotes, `\n`, and `\r`, with sanitized filenames and deferred blob URL revocation) and **JSON** exports are restricted to `Admin` users and disabled when zero filtered events match.
