import { Role, StagedInviteRow, TenantMember } from '../types/onboarding';

export const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'app',
  'auth',
  'billing',
  'console',
  'docs',
  'help',
  'login',
  'mail',
  'portal',
  'security',
  'status',
  'support',
  'system',
  'www',
]);

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
  'throwaway.email',
]);

const LOCAL_PART_REGEX = /^[a-zA-Z0-9_%+-]+(?:\.[a-zA-Z0-9_%+-]+)*$/;
const DOMAIN_REGEX =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;
const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])?$/;

export function isValidDomainStrict(domain: string): boolean {
  const cleaned = domain.trim().replace(/^@/, '');
  if (!cleaned || cleaned.length > 253) return false;
  return DOMAIN_REGEX.test(cleaned);
}

export function isValidEmailStrict(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254) return false;
  const parts = trimmed.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || local.length > 64 || !LOCAL_PART_REGEX.test(local)) return false;
  return isValidDomainStrict(domain);
}

export function sanitizeSlugInput(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-/, '')
    .slice(0, 32);
}

export interface SlugValidationResult {
  valid: boolean;
  available: boolean;
  message: string;
  latencyMs: number;
}

export function validateSlugAvailability(
  slug: string,
  existingSlugs: string[],
  currentTenantSlug?: string
): SlugValidationResult {
  const start = performance.now();
  const normalized = slug.trim().toLowerCase();

  if (!normalized) {
    return {
      valid: false,
      available: false,
      message: 'Subdomain slug is required.',
      latencyMs: Math.max(12, Math.round(performance.now() - start) + 18),
    };
  }

  if (normalized.length < 3) {
    return {
      valid: false,
      available: false,
      message: 'Must be at least 3 characters (lowercase letters, numbers, hyphens).',
      latencyMs: Math.max(14, Math.round(performance.now() - start) + 21),
    };
  }

  if (!SLUG_REGEX.test(normalized)) {
    return {
      valid: false,
      available: false,
      message: 'Use only lowercase letters, digits, and interior hyphens ([a-z0-9-]).',
      latencyMs: Math.max(16, Math.round(performance.now() - start) + 19),
    };
  }

  if (RESERVED_SLUGS.has(normalized)) {
    return {
      valid: false,
      available: false,
      message: `"${normalized}" is a reserved platform namespace.`,
      latencyMs: Math.max(24, Math.round(performance.now() - start) + 34),
    };
  }

  const taken = existingSlugs.some(
    (s) => s.toLowerCase() === normalized && s.toLowerCase() !== (currentTenantSlug || '').toLowerCase()
  );

  if (taken) {
    return {
      valid: false,
      available: false,
      message: `"${normalized}.vela.io" is already provisioned by another tenant.`,
      latencyMs: Math.max(28, Math.round(performance.now() - start) + 42),
    };
  }

  return {
    valid: true,
    available: true,
    message: `${normalized}.vela.io is available and ready to reserve.`,
    latencyMs: Math.max(19, Math.round(performance.now() - start) + 38),
  };
}

export function normalizeRoleString(raw: string, fallback: Role): { role: Role; recognized: boolean } {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) {
    return { role: fallback, recognized: true };
  }
  if (cleaned === 'admin' || cleaned === 'workspace admin' || cleaned === 'administrator') {
    return { role: 'Admin', recognized: true };
  }
  if (cleaned === 'member' || cleaned === 'standard member' || cleaned === 'user' || cleaned === 'editor') {
    return { role: 'Member', recognized: true };
  }
  if (cleaned === 'viewer' || cleaned === 'read-only viewer' || cleaned === 'guest' || cleaned === 'readonly') {
    return { role: 'Viewer', recognized: true };
  }
  return { role: fallback, recognized: false };
}

export function deriveNameFromEmail(email: string): string {
  const local = email.split('@')[0] || '';
  if (!local || !email.includes('@')) return '';
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

export function validateSingleInviteRow(
  row: {
    id: string;
    email: string;
    fullName: string;
    rawRole: string;
    role: Role;
  },
  options: {
    corporateDomain: string;
    existingMembers: TenantMember[];
    seenEmailsInBatch: Set<string>;
  }
): StagedInviteRow {
  const emailTrimmed = row.email.trim();
  const emailLower = emailTrimmed.toLowerCase();
  const { role: parsedRole, recognized } = normalizeRoleString(row.rawRole || row.role, row.role);

  if (!isValidEmailStrict(emailTrimmed)) {
    return {
      ...row,
      email: emailTrimmed,
      role: parsedRole,
      status: 'error',
      reasonCode: 'INVALID_EMAIL_FORMAT',
      message: 'Invalid email format — fix inline or remove row.',
    };
  }

  if (!recognized) {
    return {
      ...row,
      email: emailTrimmed,
      role: parsedRole,
      status: 'error',
      reasonCode: 'UNKNOWN_ROLE',
      message: `Unrecognized role "${row.rawRole}" — select Admin, Member, or Viewer.`,
    };
  }

  if (options.seenEmailsInBatch.has(emailLower)) {
    return {
      ...row,
      email: emailTrimmed,
      role: parsedRole,
      status: 'error',
      reasonCode: 'DUPLICATE_ENTRY',
      message: 'Duplicate email in staging batch.',
    };
  }

  options.seenEmailsInBatch.add(emailLower);

  const existingMatch = options.existingMembers.find(
    (member) => member.email.toLowerCase() === emailLower
  );
  if (existingMatch) {
    return {
      ...row,
      email: emailTrimmed,
      role: parsedRole,
      status: 'error',
      reasonCode: 'ALREADY_INVITED',
      message: `Already ${existingMatch.inviteStatus.toLowerCase()} in workspace as ${existingMatch.role}.`,
    };
  }

  const domain = emailLower.split('@')[1] || '';
  if (DISPOSABLE_DOMAINS.has(domain)) {
    return {
      ...row,
      email: emailTrimmed,
      role: parsedRole,
      status: 'warning',
      reasonCode: 'DISPOSABLE_DOMAIN',
      message: 'Disposable email domain detected — confirm guest access.',
    };
  }

  const normalizedCorp = options.corporateDomain.trim().toLowerCase().replace(/^@/, '');
  if (normalizedCorp && domain !== normalizedCorp) {
    return {
      ...row,
      email: emailTrimmed,
      role: parsedRole,
      status: 'warning',
      reasonCode: 'EXTERNAL_DOMAIN',
      message: `External domain (@${domain}) — confirm guest access.`,
    };
  }

  return {
    ...row,
    email: emailTrimmed,
    role: parsedRole,
    status: 'valid',
    message: 'Ready to send',
  };
}

export function revalidateStagingList(
  rows: StagedInviteRow[],
  corporateDomain: string,
  existingMembers: TenantMember[]
): StagedInviteRow[] {
  const seen = new Set<string>();
  return rows.map((row) =>
    validateSingleInviteRow(
      {
        id: row.id,
        email: row.email,
        fullName: row.fullName,
        rawRole: row.rawRole,
        role: row.role,
      },
      {
        corporateDomain,
        existingMembers,
        seenEmailsInBatch: seen,
      }
    )
  );
}

export function splitBulkPasteTokens(rawText: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < rawText.length; i++) {
    const ch = rawText[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      current += ch;
    } else if (!inQuotes && (ch === '\n' || ch === '\r' || ch === ',' || ch === ';')) {
      const trimmed = current.trim();
      if (trimmed) tokens.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }
  const tail = current.trim();
  if (tail) tokens.push(tail);
  return tokens;
}

function stripOuterQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

export function parseBulkEmailPaste(
  rawText: string,
  defaultRole: Role
): Array<{ id: string; email: string; fullName: string; rawRole: string; role: Role }> {
  const tokens = splitBulkPasteTokens(rawText).slice(0, 200);

  return tokens.map((rawToken, idx) => {
    const token = stripOuterQuotes(rawToken);
    // Support `"Full Name" <email@domain.com>`, `Full Name <email@domain.com>`, `<email@domain.com>`, or `mailto:email@domain.com`
    const angleMatch = token.match(/^(.*)<([^>]+)>$/);
    const rawEmail = angleMatch ? angleMatch[2].trim() : token;
    const email = rawEmail.replace(/^mailto:/i, '').trim();
    const extractedName = angleMatch ? stripOuterQuotes(angleMatch[1]) : '';
    const fullName = extractedName
      ? extractedName
      : isValidEmailStrict(email)
      ? deriveNameFromEmail(email)
      : '';

    return {
      id: `stg_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      email,
      fullName,
      rawRole: defaultRole,
      role: defaultRole,
    };
  });
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsvInvites(
  csvText: string,
  defaultRole: Role
): Array<{ id: string; email: string; fullName: string; rawRole: string; role: Role }> {
  const cleanedCsv = csvText.replace(/^\uFEFF/, '');
  const lines = cleanedCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const firstCols = parseCsvLine(lines[0]).map((c) => c.replace(/^\uFEFF/, '').toLowerCase());
  const hasHeader =
    firstCols.includes('email') || firstCols.includes('full_name') || firstCols.includes('role');

  const emailIdx = hasHeader ? Math.max(0, firstCols.indexOf('email')) : 0;
  const nameIdx = hasHeader ? firstCols.indexOf('full_name') : 1;
  const roleIdx = hasHeader ? firstCols.indexOf('role') : 2;

  const dataLines = (hasHeader ? lines.slice(1) : lines).slice(0, 500);

  return dataLines.map((line, idx) => {
    const cols = parseCsvLine(line);
    const email = (cols[emailIdx] || '').replace(/^mailto:/i, '').trim();
    const fullName =
      nameIdx >= 0 && cols[nameIdx]
        ? cols[nameIdx]
        : isValidEmailStrict(email)
        ? deriveNameFromEmail(email)
        : '';
    const rawRole = roleIdx >= 0 && cols[roleIdx] ? cols[roleIdx] : defaultRole;
    const { role } = normalizeRoleString(rawRole, defaultRole);

    return {
      id: `csv_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      email,
      fullName,
      rawRole,
      role,
    };
  });
}

export function generateStressTestCsv(corporateDomain: string): string {
  const domain = corporateDomain.replace(/^@/, '') || 'acme.com';
  const rows = ['email,full_name,role'];
  const firstNames = ['Elena', 'Marcus', 'Priya', 'Liam', 'Hana', 'Devon', 'Chloe', 'Nikhil', 'Sofia', 'Owen'];
  const lastNames = ['Vance', 'Brooks', 'Patel', 'OConnor', 'Sato', 'Kim', 'Mercer', 'Rao', 'Alvarez', 'Grant'];

  let firstGeneratedEmail = '';
  let firstGeneratedName = '';

  for (let i = 1; i <= 96; i++) {
    const fn = firstNames[(i - 1) % firstNames.length];
    const ln = lastNames[Math.floor((i - 1) / 10) % lastNames.length];
    const role = i % 15 === 0 ? 'Admin' : i % 4 === 0 ? 'Viewer' : 'Member';
    const email = `${fn.toLowerCase()}.${ln.toLowerCase()}${i}@${domain}`;
    if (i === 1) {
      firstGeneratedEmail = email;
      firstGeneratedName = `${fn} ${ln}`;
    }
    rows.push(`${email},${fn} ${ln},${role}`);
  }
  // 4 intentionally invalid rows: INVALID_EMAIL_FORMAT, UNKNOWN_ROLE, DUPLICATE_ENTRY, INVALID_EMAIL_FORMAT
  rows.push(`broken-email@,Jordan Lee,Member`);
  rows.push(`taylor.smith@${domain},Taylor Smith,SuperOwner`);
  rows.push(`${firstGeneratedEmail},${firstGeneratedName},Member`);
  rows.push(`no-tld@acme,Samira K,Viewer`);

  return rows.join('\n');
}

export function formatUtcTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const month = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${month} ${day}, ${hh}:${mm} UTC`;
}

export function createAuditId(): string {
  return `evt_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}
