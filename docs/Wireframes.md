# UI Wireframes & Interaction Specifications: Vela Workspace Onboarding Portal

**Product:** Vela Workspace Onboarding Portal  
**Document Type:** Low-to-Mid Fidelity UI Wireframes & Screen Specifications  
**Screens Covered:**  
1. **Screen 1:** Step 3 — Team Invites & Role Setup (Bulk Paste, CSV Upload, Inline Validation & Quarantine Drawer)  
2. **Screen 2:** Onboarding Progress & Go-Live Status View (Readiness KPIs, Ownership Checklist, Bounce Remediation & Launch Bar)

---

## Global Application Chrome (Shared Across Both Screens)

```text
+---------------------------------------------------------------------------------------------------+
|  Vela                         Onboarding   Go-Live Status   Team & RBAC   Audit Log    [New Tenant]|
+-------------------------+-------------------------------------------------------------------------+
| ACTIVE TENANT           |  Acme Corp / Step 3 of 5: Team Invites        Est. Time Left: ~4 mins   |
| [AC] [Acme Corp (acme)v]|                                                [Save & Exit]   (?) Help |
| ten_acme_84f2c1 US-East +-------------------------------------------------------------------------+
|-------------------------|  [!] Inline Feedback / RBAC Simulation Banner (contextual, dismissible) |
| Setup progress     75%  +-------------------------------------------------------------------------+
| [=============-----]    |                                                                         |
| Est. time left: ~4 mins |                                                                         |
| Enterprise              |                                                                         |
|                         |                       MAIN VIEWPORT CANVAS                              |
| [v] 1. Workspace Init ~2m|                     (Screen 1 or Screen 2)                             |
|     You · Required      |                                                                         |
| [v] 2. Security       ~3m|                                                                         |
|     Delegated · Required|                                                                         |
| [*] 3. Team Invites   ~4m|                                                                         |
|     You + Team · Req.   |                                                                         |
| [-] 4. Templates      ~4m|                                                                         |
|     Ops Lead · Optional |                                                                         |
| [ ] 5. Go-Live Review ~1m|                                                                         |
|     You + Sys · Required|                                                                         |
|-------------------------|                                                                         |
| RBAC Role View  [Reset] |                                                                         |
| [ Admin | Member | View]|                                                                         |
| (img) Arjun Kapoor      |                                                                         |
|       arjun@acme.com    |                                                                         |
+-------------------------+-------------------------------------------------------------------------+
```

---

## Screen 1: Step 3 — Team Invites & Role Setup

### 1.1 Wireframe Layout

```text
+---------------------------------------------------------------------------------------------------+
| Step 3 of 5 · Required (Min. 1 Admin) · Est. ~4 mins                                              |
| Invite your team & assign roles                                                                   |
| Add teammates via comma/newline paste or CSV upload,      [Upload CSV] [Sample CSV]               |
| preview inline validation, or enable domain auto-join.    [Domain Auto-Join: On]                  |
+---------------------------------------------------------------------------------------------------+
| (Optional expandable panel when "Domain Auto-Join" button is toggled)                             |
| +-----------------------------------------------------------------------------------------------+ |
| | Verified Domain Auto-Join (@acme.com)               [Auto-join as Member v] [Disable Auto-Join]| |
| | Teammates signing in with a verified corporate address join automatically with bounded roles. | |
| +-----------------------------------------------------------------------------------------------+ |
|                                                                                                   |
| Paste emails (up to 200, comma or newline separated)     Default batch role   [Apply to all staged]|
|   [Test 100-row CSV batch (96 valid, 4 errors)]          +--------------------------------------+ |
| +-----------------------------------------------------+  | Member                             v | |
| | sarah@acme.com, raj@acme.com,                       |  +--------------------------------------+ |
| | "Rivera, Alex" <alex@acme.com>, invalid-email@      |  +--------------------------------------+ |
| |                                                     |  |        + Add to Staging List         | |
| +-----------------------------------------------------+  +--------------------------------------+ |
|                                                                                                   |
| Staged invites (4 parsed) · 3 valid · 1 error · Validated in 8ms                                  |
|                                         [ All (4) | Valid (3) | Warnings (0) | Errors (1) ]       |
| +-----------------------------------------------------------------------------------------------+ |
| | Email Address              | Full Name (Opt.)  | Assigned Role | Validation Status       |    | |
| |----------------------------+-------------------+---------------+-------------------------+----| |
| | sarah@acme.com             | Sarah Chen        | [Admin     v] | (v) Ready to send       |[x] | |
| | raj@acme.com               | Raj Patel         | [Member    v] | (v) Ready to send       |[x] | |
| | alex@acme.com              | Alex Rivera       | [Viewer    v] | (v) Ready to send       |[x] | |
| | [invalid-email@          ] | [Optional name  ] | [Member    v] | (!) Invalid email format|[x] | |
| | (red tint row)             |                   |               |     INVALID_EMAIL_FORMAT|    | |
| +-----------------------------------------------------------------------------------------------+ |
|                                                                                                   |
| (Row-Level Quarantine Drawer — appears automatically after partial dispatch isolates error rows)  |
| +-----------------------------------------------------------------------------------------------+ |
| | (!) Quarantined Invite Errors (2)                                     [Dispatch 1 Fixed Row]  | |
| | Valid invites from your batch were already dispatched. Fix inline below or discard them.      | |
| | +-------------------------------------------------------------------------------------------+ | |
| | | [broken-email@acme.com  ] | [Member          v] | Fixed — ready to dispatch          |[x] | | |
| | | [taylor.smith@acme.com  ] | [SuperOwner (Inv)v] | UNKNOWN_ROLE — select valid role   |[x] | | |
| | +-------------------------------------------------------------------------------------------+ | |
| +-----------------------------------------------------------------------------------------------+ |
|                                                                                                   |
| Role permissions summary                                                                          |
| Admin                          | Member                         | Viewer                          |
| Full workspace control, SSO,   | Standard product access;       | Read-only access to shared      |
| user & role mgmt, audit logs.  | cannot alter security/Admins.  | dashboards; blocked (HTTP 403). |
+---------------------------------------------------------------------------------------------------+
| [<- Back]                                 [Send 3 Valid Invites (Quarantine 1) ->]  [Continue/Skip]|
+---------------------------------------------------------------------------------------------------+
```

### 1.2 Screen 1 Interactive Behavior & Edge-Case Specs
1. **Header Action Controls:**
   - `Upload CSV`: Opens native file picker (`.csv`, `text/csv`); parses up to 500 rows with UTF-8 BOM stripping and RFC-4180 quote handling; displays a dismissible warning notice for empty files or truncated batches.
   - `Sample CSV`: Downloads `sample-team-invites.csv` using the tenant's verified corporate domain.
   - `Domain Auto-Join: On/Off`: Toggles an inline quick-configuration panel (Admin-only write; disabled until corporate domain is verified in Step 2; role restricted to `Member` or `Viewer`).
2. **Bulk Paste & Default Role Bar:**
   - `Paste emails`: Quote-aware parser supporting plain addresses, `"Name" <email>`, `Name <email>`, `<email>`, and `mailto:` links up to 200 entries per paste.
   - `Test 100-row CSV batch`: Loads 96 valid invites and 4 deterministic errors (`INVALID_EMAIL_FORMAT`, `UNKNOWN_ROLE`, `DUPLICATE_ENTRY`, `INVALID_EMAIL_FORMAT`) to exercise sub-300ms inline validation and partial quarantine.
   - `Default batch role`: Applies to newly parsed entries only (never silently overwrites per-row CSV roles); an explicit `Apply to all staged` link bulk-updates staged rows on demand. For non-Admin `Member` actors (when Open Member Invites is enabled), `Admin` is disabled and defaults fall back to `Member`.
3. **Inline Staging Table & Quarantine Drawer:**
   - Every cell edit (email, full name, or role) immediately re-runs `revalidateStagingList` across the batch and existing workspace members.
   - Rows with `UNKNOWN_ROLE` render a disabled sentinel option (`<rawRole> (Invalid)`) so picking `Admin`, `Member`, or `Viewer` resolves the error in one click.
   - Primary CTA adapts dynamically: `Send N Valid Invites (Quarantine M)` when errors exist, or `Send N Valid Invites & Continue` when the batch is clean.
   - When valid rows dispatch and errors move to Quarantine, the Quarantine Drawer promotes above the empty staging table so failed rows are immediately visible for inline repair and retry.

---

## Screen 2: Onboarding Progress & Go-Live Status View

### 2.1 Wireframe Layout

```text
+---------------------------------------------------------------------------------------------------+
| Onboarding & Go-Live Status · Enterprise Tier · US-East                             Workspace URL |
| Acme Corp                                                                            acme.vela.io |
+---------------------------------------------------------------------------------------------------+
| (When live: Green banner — "(v) Live workspace activated on Dec 12, 18:20 UTC   sha256:9f82a4...") |
|                                                                                                   |
| +-----------------------+-----------------------+-----------------------+-----------------------+ |
| | Overall readiness     | Est. time remaining   | Team activation       | Audit events          | |
| | 75% Ready             | ~4 mins               | 8 / 12 Joined         | 14 Logged             | |
| | 3 of 4 req. steps     | 2 steps remaining     | 3 Pending · 1 Bounced | [View full audit log] | |
| +-----------------------+-----------------------+-----------------------+-----------------------+ |
|                                                                                                   |
| Setup checklist & ownership                            Required gates dynamically reflect tier    |
| +-----------------------------------------------------------------------------------------------+ |
| | Status      | Setup Step                                 | Owner                 | Est. | Act | |
| |-------------+--------------------------------------------+-----------------------+------+-----| |
| | (v) Done    | 1. Workspace & Data Region (US-East)       | You (Admin)           | 2 m  |[Edit]| |
| |             | Provisioned acme.vela.io · Completed ...   |                       |      |     | |
| | (v) Done    | 2. Security & Domain Verification          | Delegated: IT Lead    | 3 m  |[View]| |
| |             | Verified @acme.com + MFA + Okta SAML       | (priya@acme.com)      |      |     | |
| | (*) Active  | 3. Team Invites & Role Setup               | You + Teammates       | 4 m  |[Mgmt]| |
| |             | 8 Accepted · 3 Pending · 1 Bounced · Req.  |                       |      |     | |
| | Optional    | 4. Starter Templates & Slack Sync          | Ops Lead (Optional)   | 4 m  |[Cfg] | |
| |             | Skipped for launch · Skipped for now       |                       |      |     | |
| +-----------------------------------------------------------------------------------------------+ |
|                                                                                                   |
| Team invite tracker                                               [Open full Team & RBAC directory]|
| +-----------------------------------------------------------------------------------------------+ |
| | (!) Bounced — Check Email · m.jones@acme.co                         [Fix Email & Resend]      | |
| |     550 5.1.1 Mailbox unavailable (acme.co — typo in TLD?)                                    | |
| |     (Expanded inline edit form on click:)                                                     | |
| |     [ m.jones@acme.com                  ]  [Save & Resend]  [Cancel]                          | |
| |-----------------------------------------------------------------------------------------------| |
| | Pending (3)                                                         [Resend All Reminders]    | |
| | k.lee@acme.com [Accept]   d.shah@acme.com [Accept]   t.wu@acme.com [Accept]                   | |
| +-----------------------------------------------------------------------------------------------+ |
|                                                                                                   |
+---------------------------------------------------------------------------------------------------+
| [Download Setup Audit Report (CSV)]                                  [Launch Live Workspace ->]   |
|                                                         Enabled: All required launch steps met.   |
+---------------------------------------------------------------------------------------------------+
```

### 2.2 Screen 2 Interactive Behavior & Edge-Case Specs
1. **4-Column Flat KPI Strip:**
   - Uses monospace tabular numerals (`tabular-nums`) for clean visual alignment across percentages, remaining minutes, joined/total ratios, and audit counts.
   - `View full audit log` navigates directly to the Audit Log tab (which enforces HTTP 403 for non-Admins).
2. **Setup Checklist & Ownership Table:**
   - Displays Steps 1–4 with live status (`Done`, `Active`, `Optional`/`Skipped`, `Pending`), completion UTC timestamps, resolved owner/delegate labels, and direct jump-to-step action buttons (`Edit`, `View`, `Manage`, `Configure`).
   - Status subtitles dynamically distinguish `Required for launch`, `Optional`, and `Skipped for now` without contradictory labels.
3. **Team Invite Tracker:**
   - **Bounced Invites:** Highlights delivery failures in a dedicated alert row; clicking `Fix Email & Resend` opens an inline `<form>` pre-suggesting the tenant's verified corporate domain when a TLD typo is detected (e.g., `m.jones@acme.co` → `m.jones@acme.com`), validates strict email syntax and duplicate membership, and re-dispatches with an `INVITE_FIXED_RESENT` audit event.
   - **Pending Invites:** Lists pending addresses with one-click simulated acceptance (`INVITE_ACCEPTED`) and bulk `Resend All Reminders` (`INVITE_RESENT`).
4. **Bottom Launch & Compliance Bar:**
   - `Download Setup Audit Report (CSV)`: Runs through RBAC enforcement (`view_audit_log`), generating a tenant-scoped CSV export for Admins or logging an `HTTP 403` `RBAC_ACCESS_DENIED` event for Members/Viewers.
   - `Launch Live Workspace`: Enabled only when `currentRole === 'Admin'`, all required launch gates pass, and the workspace is not yet live; helper text beneath the button states the exact reason whenever disabled (first launch blocker or HTTP 403 notice).
