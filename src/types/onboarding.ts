export type Role = 'Admin' | 'Member' | 'Viewer';

export type DataRegion = 'US-East' | 'EU-Central' | 'AP-South';

export type PlanTier = 'Growth' | 'Enterprise';

export type TeamSizeBand = '1-25' | '26-100' | '101-500' | '500+';

export type PrimaryWorkflow =
  | 'Product Engineering'
  | 'Revenue Operations'
  | 'Customer Support'
  | 'IT & Security Ops';

export type StepNumber = 1 | 2 | 3 | 4 | 5;

export type StepStatus = 'pending' | 'active' | 'done' | 'skipped';

export type InviteStatus = 'Accepted' | 'Pending' | 'Bounced';

export type ValidationReasonCode =
  | 'INVALID_EMAIL_FORMAT'
  | 'UNKNOWN_ROLE'
  | 'DUPLICATE_ENTRY'
  | 'ALREADY_INVITED'
  | 'EXTERNAL_DOMAIN'
  | 'DISPOSABLE_DOMAIN';

export interface StagedInviteRow {
  id: string;
  email: string;
  fullName: string;
  rawRole: string;
  role: Role;
  status: 'valid' | 'warning' | 'error';
  reasonCode?: ValidationReasonCode;
  message: string;
}

export interface TenantMember {
  id: string;
  tenantId: string;
  email: string;
  fullName: string;
  role: Role;
  inviteStatus: InviteStatus;
  invitedAt: string;
  acceptedAt?: string;
  lastRemindedAt?: string;
  bounceReason?: string;
  avatarUrl?: string;
  isCurrentUser?: boolean;
}

export interface StepDelegation {
  step: 2 | 4;
  delegateName: string;
  delegateEmail: string;
  delegateRoleLabel: string;
  magicLinkToken: string;
  delegatedAt: string;
  completedByDelegate: boolean;
  completedAt?: string;
}

export interface SecurityPolicy {
  verifiedDomain: string;
  domainVerified: boolean;
  domainAutoJoin: boolean;
  autoJoinRole: 'Member' | 'Viewer';
  mfaPolicy: 'all_members' | 'admins_only' | 'optional';
  ssoEnabled: boolean;
  ssoProvider: 'Okta' | 'Azure AD' | 'Google Workspace' | 'Custom SAML' | '';
  ssoEntityId: string;
  ssoUrl: string;
  ssoCertFingerprint: string;
  openMemberInvites: boolean;
}

export interface StarterConfig {
  selectedTemplateId: string;
  connectedIntegrations: string[];
  slackChannel: string;
  skippedForLaunch: boolean;
}

export interface StepMetadata {
  step: StepNumber;
  title: string;
  shortTitle: string;
  estMinutes: number;
  status: StepStatus;
  completedAt?: string;
  summary: string;
}

export type AuditEventType =
  | 'WORKSPACE_CREATED'
  | 'WORKSPACE_UPDATED'
  | 'SECURITY_POLICY_UPDATED'
  | 'DOMAIN_VERIFIED'
  | 'SSO_CONFIGURED'
  | 'STEP_DELEGATED'
  | 'DELEGATED_STEP_COMPLETED'
  | 'INVITE_BATCH_SENT'
  | 'INVITE_RESENT'
  | 'INVITE_BOUNCED'
  | 'INVITE_FIXED_RESENT'
  | 'INVITE_ACCEPTED'
  | 'ROLE_UPDATED'
  | 'MEMBER_REMOVED'
  | 'TEMPLATE_APPLIED'
  | 'INTEGRATION_CONNECTED'
  | 'WORKSPACE_ACTIVATED'
  | 'RBAC_ACCESS_DENIED';

export interface AuditEvent {
  event_id: string;
  tenant_id: string;
  actor_user_id: string;
  actor_email: string;
  actor_role: Role;
  event_type: AuditEventType;
  target_resource_id: string;
  previous_value: string;
  new_value: string;
  ip_address: string;
  user_agent: string;
  UTC_timestamp: string;
}

export interface TenantWorkspace {
  tenantId: string;
  name: string;
  slug: string;
  dataRegion: DataRegion;
  regionLocked: boolean;
  regionLockedAt?: string;
  planTier: PlanTier;
  teamSizeBand: TeamSizeBand;
  primaryWorkflow: PrimaryWorkflow;
  brandInitials: string;
  brandAccent: string;
  brandLogoUrl?: string;
  createdAt: string;
  isLive: boolean;
  activatedAt?: string;
  auditSnapshotHash?: string;
  currentStep: StepNumber;
  steps: Record<StepNumber, StepMetadata>;
  security: SecurityPolicy;
  delegations: Partial<Record<2 | 4, StepDelegation>>;
  starter: StarterConfig;
  stagedInvites: StagedInviteRow[];
  quarantinedInvites: StagedInviteRow[];
  members: TenantMember[];
  auditEvents: AuditEvent[];
}

export type ActiveNavView = 'onboarding' | 'status' | 'team' | 'audit';

export interface ActorIdentity {
  userId: string;
  name: string;
  email: string;
  role: Role;
  avatarUrl?: string;
}
