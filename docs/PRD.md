# Product Requirements Document (PRD): Vela Self-Serve Multi-Tenant Onboarding Portal

**Product:** Vela Workspace Onboarding Portal  
**Document Type:** Product Requirements Document (PRD)  
**Target Domain:** Multi-Tenant B2B SaaS Workspace Provisioning & Self-Serve Onboarding  

---

## 1. Overview & Objective

### 1.1 Purpose
The Vela Self-Serve Multi-Tenant Onboarding Portal enables newly signed B2B SaaS customers to provision an isolated tenant workspace (`<slug>.vela.io`), establish domain and security guardrails, bulk-invite teammates with least-privilege RBAC roles, pre-populate starter workflows, and activate a production-ready workspace in **under 15 minutes** without requiring vendor Customer Success or manual support intervention.

### 1.2 Core Design Principles
- **Progressive Disclosure & Goal-Based Branching:** Capture 3 high-signal workspace inputs upfront (*Subscription Tier*, *Expected Team Size*, and *Primary Workflow*) to tailor required launch gates and starter templates while deferring advanced configuration (SAML 2.0 SSO, optional integrations) until needed.
- **Pre-Populated Templates & Opinionated RBAC Presets:** Eliminate blank states using workflow-matched starter templates (*Product Engineering & Sprint Ops*, *Revenue Operations Pipeline*, *Customer Support & Escalation Hub*, *IT & Security Governance*) and three bounded roles (*Admin*, *Member*, *Viewer*).
- **Low-Friction Team Onboarding:** Support individual entry, comma/semicolon/newline bulk paste (including `"Name" <email>` and `mailto:` formats), RFC-4180 CSV upload with UTF-8 BOM stripping, and **Verified Domain Auto-Join**.
- **First-Mile Progress Transparency:** Display persistent setup readiness percentage, dynamically recalculated estimated minutes remaining, explicit step ownership (*You*, *Delegated*, *You + Teammates*), and clear *Required* vs. *Optional* gating.

---

## 2. Primary Persona: The Workspace Admin

| Attribute | Description |
| :--- | :--- |
| **Title / Role** | IT Manager, Operations Lead, Engineering Manager, or Department Head who owns the company's SaaS rollout (exemplified in the portal by *Arjun Kapoor*, Primary Owner). |
| **Core Goals** | Stand up an isolated tenant quickly, enforce least-privilege access without complex custom permission matrices, delegate technical or operational steps (e.g., SAML/DNS or Slack/CRM setup) safely, and share accurate go-live readiness with leadership. |
| **Key Pain Points** | Multi-day waits for vendor-provisioned tenants, tedious manual email entry for dozens/hundreds of users, ambiguous launch blockers, fear of accidental Admin lockouts or over-privileged guest access, and lack of compliance audit evidence. |
| **Secondary / Collaborator Personas** | **IT / Security Lead** (delegated Step 2 via scoped magic-link for DNS, MFA, and SAML 2.0), **Ops / Functional Lead** (delegated Step 4 via scoped magic-link for templates and integrations), **Standard Member**, and **Read-Only Viewer / Guest**. |

---

## 3. End-to-End Onboarding Steps & Owners

| Step | Stage Name | Primary Owner | Secondary / Delegated Owner | Est. Time | Required to Go Live? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Workspace & Data Region** — Workspace name, unique subdomain slug (`*.vela.io`), permanent data residency region (`US-East`, `EU-Central`, `AP-South`), subscription tier, team size band, primary workflow, brand accent & logo. | Workspace Admin (`You (Admin)`) | Automated Provisioning Engine | ~2 mins | **Yes (Blocker)** |
| **2** | **Security & Domain Verification** — Corporate domain DNS TXT verification, Verified Domain Auto-Join (`Member` or `Viewer`), MFA enforcement (`all_members`, `admins_only`, `optional`), optional SAML 2.0 SSO presets (`Okta`, `Azure AD`, `Google Workspace`, or Custom). | Workspace Admin (`You (Admin)`) | IT / Security Lead (via scoped Step 2 magic-link) | ~3 mins | **Conditional** — Required on *Enterprise* tier; Optional/Recommended on *Growth* tier |
| **3** | **Team Invites & Role Setup** — Bulk email paste (up to 200), RFC-4180 CSV upload (up to 500), inline staging validation, row-level Quarantine Drawer, RBAC assignment (`Admin`, `Member`, `Viewer`), and quick Domain Auto-Join toggle. | Workspace Admin (`You + Teammates`) | Invited Teammates (accepting invitations) | ~4 mins | **Yes (Min. 1 active Admin)** — Solo Admin may skip invites and invite later |
| **4** | **Starter Templates & Integrations** — Pre-populated workflow template selection and core integrations (`Slack`, `Salesforce CRM`, `GitHub Enterprise`, `Okta SCIM 2.0`) plus Slack alert channel. | Workspace Admin | Ops / Functional Lead (via scoped Step 4 magic-link) | ~4 mins | **No (Optional / Recommended)** — Can be skipped for launch |
| **5** | **Go-Live Review & Activation** — System validation gate check across Steps 1–4, compliance audit snapshot preview & CSV export, and one-click live workspace activation locking the initial audit snapshot hash. | Workspace Admin (`You + Validation Engine`) | System Validation Engine | ~1 min | **Yes (Blocker)** |

**Total Target Setup Time:** ~14 minutes (≤ 15 minutes end-to-end; ~10 minutes if optional Step 4 is deferred post-launch).

---

## 4. Epics, User Stories & Acceptance Criteria

### Epic 1: Multi-Tenant Workspace Provisioning & Goal-Based Branching

#### US-1.1 — Transparent First-Mile Progress & Time-to-Live Visibility
> *As a Workspace Admin, I want a persistent breakdown of all 5 onboarding steps, their owners, estimated durations, and overall readiness percentage so I know exactly how long until go-live.*

- **AC1:** Left sidebar displays a persistent progress bar (`0%–100%`), dynamically recalculated remaining minutes, active tenant switcher, and all 5 steps with completion status icons (`Done`, `Active`, `Skipped`, `Pending`).
- **AC2:** Each step explicitly displays its owner (`You`, `Delegated: <Role>`, `You + Teammates`, `Ops Lead`) and whether it is `Required` or `Optional` based on the tenant's plan tier.
- **AC3:** Switching between `Growth` and `Enterprise` dynamically updates whether Step 2 is counted as a required launch gate and recalculates readiness percentage and blockers immediately.

#### US-1.2 — Tenant Namespace Reservation & Permanent Data Residency Lock
> *As a Workspace Admin, I want to configure my workspace name, reserve a unique subdomain slug, and lock my data residency region with real-time validation so my tenant is isolated immediately.*

- **AC1:** Subdomain slug validates `[a-z0-9-]` formatting (3–32 chars, no leading/trailing hyphens), checks against reserved platform namespaces (`admin`, `api`, `app`, `auth`, `billing`, etc.) and existing tenant slugs in real time (< 300ms), and displays measured validation latency.
- **AC2:** Data residency region selection (`US-East`, `EU-Central`, `AP-South`) requires explicit checkbox acknowledgement of permanent lock prior to provisioning and becomes read-only once locked.
- **AC3:** Selecting a *Primary Workflow* automatically pre-selects the matching starter template in Step 4 (unless Step 4 is already completed).
- **AC4:** Brand logo upload enforces a 2 MB size cap and supports removal/replacement alongside 5 brand accent swatches.

---

### Epic 2: Security Policy, Domain Verification & Scoped Delegation

#### US-2.1 — Corporate Domain Verification, Auto-Join & MFA Enforcement
> *As a Workspace Admin, I want to verify our corporate domain via DNS TXT record, enforce MFA policies, and optionally configure SAML 2.0 SSO without blocking early-stage teams.*

- **AC1:** Domain input validates strict RFC hostname formatting (requiring a valid 2+ character TLD) and generates a tenant-scoped DNS TXT verification token with copy-to-clipboard support.
- **AC2:** **Verified Domain Auto-Join** cannot be enabled until domain ownership is verified, resets automatically if the domain is edited, and restricts auto-join roles strictly to `Member` or `Viewer` (never `Admin`).
- **AC3:** SAML 2.0 SSO stays collapsed via progressive disclosure until enabled; quick presets (`Okta`, `Azure AD`, `Google Workspace`) populate metadata fields, and enabling SSO requires `https://` for both IdP Entity ID and SSO Target URL.

#### US-2.2 — Scoped Step Delegation via Magic-Link
> *As a Workspace Admin, I want to delegate Step 2 (Security/SSO) to our IT Lead or Step 4 (Templates/Integrations) to an Ops Lead via a scoped invite so technical setup does not block me.*

- **AC1:** Admin can assign or reassign a delegate with name, validated work email, and role label, generating a scoped magic-link token (`?scope=security` or `?scope=starter`) and logging a `STEP_DELEGATED` audit event.
- **AC2:** Delegated status and owner label immediately update in the sidebar checklist and Go-Live Status table.
- **AC3:** Simulating delegate completion records a `DELEGATED_STEP_COMPLETED` audit event attributed to the delegate's email and marks the step `Done`.

---

### Epic 3: Bulk Team Invites, Quarantine Handling & RBAC

#### US-3.1 — Multi-Format Bulk Invite Parsing & Inline Staging Validation
> *As a Workspace Admin, I want to add teammates via bulk paste or CSV upload and fix invalid entries inline before sending invitations.*

- **AC1:** Bulk paste accepts up to 200 entries separated by commas, semicolons, or newlines, accurately parsing plain emails, `"Display Name" <email>`, `Display Name <email>`, `<email>`, and `mailto:` prefixes.
- **AC2:** CSV upload accepts up to 500 rows with `email,full_name,role` headers (handling RFC-4180 quoted fields and UTF-8 BOM headers) and provides a downloadable sample CSV and a 100-row validation test batch (96 valid, 4 errors).
- **AC3:** Every staged row validates in real time against strict email format, recognized RBAC role, batch duplicates, existing workspace members, disposable domains, and external (non-corporate) domains.
- **AC4:** Users can filter staged rows by `All`, `Valid`, `Warnings`, and `Errors`, edit email/name/role inline, apply the default batch role to all staged rows explicitly, or remove rows.

#### US-3.2 — Partial Batch Dispatch & Row-Level Quarantine
> *As a Workspace Admin, I want valid invites to send immediately while invalid rows are isolated for remediation so one typo never blocks onboarding an entire department.*

- **AC1:** Dispatching a mixed batch sends all `valid` and `warning` rows immediately (transitioning them to `Pending` workspace members) while isolating `error` rows into the inline **Quarantine Drawer**.
- **AC2:** Each quarantined row displays its machine-readable reason code (`INVALID_EMAIL_FORMAT`, `UNKNOWN_ROLE`, `DUPLICATE_ENTRY`, `ALREADY_INVITED`) and supports inline email/role repair and one-click retry dispatch.
- **AC3:** Staged and quarantined lists automatically revalidate whenever members are dispatched, bounced emails are fixed, or members are removed, preventing duplicate member creation.

#### US-3.3 — Role-Based Access Control (RBAC) & Last-Admin Lockout Protection
> *As a Workspace Admin, I want strict role boundaries and safeguards against removing the last active Admin so workspace security is never compromised.*

- **AC1:** Admins can update member roles, remove members, and toggle the *Open Member Invites Policy* from the **Team & RBAC** view.
- **AC2:** Attempting to downgrade or remove the sole active (`Accepted`) Workspace Admin is blocked with a clear **Last-Admin Lockout Protection** error.
- **AC3:** Switching the sidebar **RBAC Role View** simulator to `Member` or `Viewer` enforces real-time permission checks, returning `HTTP 403` errors and recording `RBAC_ACCESS_DENIED` audit events on unauthorized mutations.

---

### Epic 4: Starter Templates, Go-Live Status & Compliance Audit Trail

#### US-4.1 — Starter Workflow Templates & Core Integrations
> *As a Workspace Admin or Member, I want to select a starter workflow template and connect core tools like Slack or CRM—or defer them until after launch.*

- **AC1:** Step 4 highlights the workflow template matching the tenant's Step 1 primary workflow and lists provisioned starter assets.
- **AC2:** Connecting Slack reveals a configurable default alert channel (disabled for read-only Viewers); clicking *Skip for launch* marks Step 4 `Skipped` and advances to Step 5 without blocking activation.

#### US-4.2 — Go-Live Status Dashboard, Bounce Remediation & Live Activation
> *As a Workspace Admin, I want a unified Go-Live Status view to monitor invite acceptance, fix bounced emails, resend reminders, and launch the live workspace once required gates pass.*

- **AC1:** Go-Live Status displays 4 KPI metrics (*Overall Readiness*, *Est. Time Remaining*, *Team Activation*, *Audit Events*), a setup checklist table with owners and quick-edit actions, and a Team Invite Tracker.
- **AC2:** Bounced invites (flagged as `Bounced — Check Email`) offer inline **Fix Email & Resend** workflows (with smart corporate-domain typo suggestions and duplicate email validation) in both Go-Live Status and Team & RBAC.
- **AC3:** Pending invites support bulk **Resend All Reminders**, individual resend, simulated teammate acceptance, and simulated SMTP bounce webhooks.
- **AC4:** *Launch Live Workspace* remains disabled until all required gates pass and the actor is an `Admin`; activation locks an immutable audit snapshot hash (`sha256:...`), marks Step 5 `Done`, sets readiness to `100%`, and records `WORKSPACE_ACTIVATED`.

#### US-4.3 — Tenant-Scoped Immutable Audit Log & Compliance Export
> *As a Workspace Admin, I want an append-only audit log of every onboarding configuration and permission change with CSV and JSON export for compliance reviews.*

- **AC1:** All configuration, delegation, invite, role, bounce, activation, and RBAC denial actions append structured events scoped strictly to `tenant_id`.
- **AC2:** Audit Log supports search across event ID, actor, target, and before/after values, filtering by event type and actor role, expandable metadata drawers, and filtered CSV/JSON exports (restricted to `Admin` role; `Member` and `Viewer` receive an HTTP 403 view).
