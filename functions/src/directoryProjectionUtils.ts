export type DirectoryRecord = Record<string, unknown>;

const DISALLOWED_STATUSES = new Set([
  'REJECTED',
  'SUSPENDED',
  'PENDING',
  'PENDING_APPROVAL',
  'DEACTIVATED',
  'ARCHIVED',
  'DELETED',
  'UNVERIFIED',
]);

function cleanString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function cleanStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const cleaned = value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);
  return cleaned.length > 0 ? cleaned : [];
}

function assignIfDefined(target: Record<string, unknown>, key: string, value: unknown): void {
  if (value !== undefined) {
    target[key] = value;
  }
}

export function normalizeDirectoryName(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isEligibleDirectoryOrg(data: DirectoryRecord | null | undefined): boolean {
  if (!data || typeof data !== 'object') return false;
  if (data.isSuspended === true) return false;

  const status = String(data.status || '').trim().toUpperCase();
  const approvalStatus = String(data.approvalStatus || '').trim().toUpperCase();
  const verificationStatus = String(data.verificationStatus || '').trim().toUpperCase();

  if (DISALLOWED_STATUSES.has(status)) return false;
  if (DISALLOWED_STATUSES.has(approvalStatus)) return false;
  if (DISALLOWED_STATUSES.has(verificationStatus)) return false;

  return (
    data.verified === true ||
    data.isVerified === true ||
    approvalStatus === 'APPROVED' ||
    status === 'APPROVED' ||
    status === 'ACTIVE' ||
    verificationStatus === 'VERIFIED'
  );
}

export function buildInstitutionDirectoryProjection(
  docId: string,
  data: DirectoryRecord | null | undefined,
  updatedAt?: string
): DirectoryRecord | null {
  if (!isEligibleDirectoryOrg(data) || !data) return null;

  const name = cleanString(data.name) || cleanString(data.institutionName);
  if (!name) return null;

  const normalizedName = normalizeDirectoryName(name);
  if (!normalizedName) return null;

  const projection: Record<string, unknown> = {
    id: docId,
    name,
    normalizedName,
    verified: true,
    verificationStatus: 'VERIFIED',
    isActive: true,
    source: 'INSTITUTION_PROFILE',
    updatedAt: updatedAt || new Date().toISOString(),
  };

  assignIfDefined(projection, 'institutionType', cleanString(data.institutionType) || cleanString(data.type));
  assignIfDefined(projection, 'category', cleanString(data.category));
  assignIfDefined(projection, 'location', cleanString(data.location));
  assignIfDefined(projection, 'city', cleanString(data.city));
  assignIfDefined(projection, 'state', cleanString(data.state));
  assignIfDefined(projection, 'district', cleanString(data.district));
  assignIfDefined(projection, 'country', cleanString(data.country));
  assignIfDefined(projection, 'website', cleanString(data.website));
  assignIfDefined(projection, 'description', cleanString(data.description));
  assignIfDefined(projection, 'logoUrl', cleanString(data.logoUrl));
  assignIfDefined(projection, 'aliases', cleanStringArray(data.aliases));

  return projection;
}

export function buildIndustryDirectoryProjection(
  docId: string,
  data: DirectoryRecord | null | undefined,
  updatedAt?: string
): DirectoryRecord | null {
  if (!isEligibleDirectoryOrg(data) || !data) return null;

  const companyName = cleanString(data.companyName) || cleanString(data.name);
  if (!companyName) return null;

  const normalizedName = normalizeDirectoryName(companyName);
  if (!normalizedName) return null;

  const projection: Record<string, unknown> = {
    id: docId,
    companyName,
    normalizedName,
    isMentor: data.isMentor === true,
    verified: true,
    verificationStatus: 'VERIFIED',
    isActive: true,
    source: 'INDUSTRY_PROFILE',
    updatedAt: updatedAt || new Date().toISOString(),
  };

  assignIfDefined(projection, 'industry', cleanString(data.industry));
  assignIfDefined(projection, 'companySize', cleanString(data.companySize));
  assignIfDefined(projection, 'location', cleanString(data.location));
  assignIfDefined(projection, 'city', cleanString(data.city));
  assignIfDefined(projection, 'state', cleanString(data.state));
  assignIfDefined(projection, 'country', cleanString(data.country));
  assignIfDefined(projection, 'website', cleanString(data.website));
  assignIfDefined(projection, 'description', cleanString(data.description));
  assignIfDefined(projection, 'logoUrl', cleanString(data.logoUrl));
  assignIfDefined(projection, 'mentorSkills', cleanStringArray(data.mentorSkills));
  assignIfDefined(projection, 'mentorBio', cleanString(data.mentorBio));
  assignIfDefined(projection, 'mentorInterests', cleanStringArray(data.mentorInterests));

  if (
    typeof data.activeOpportunitiesCount === 'number' &&
    Number.isFinite(data.activeOpportunitiesCount)
  ) {
    projection.activeOpportunitiesCount = data.activeOpportunitiesCount;
  }

  return projection;
}

export function projectionsMatchIgnoringTimestamp(
  existing: DirectoryRecord | null | undefined,
  nextProjection: DirectoryRecord
): boolean {
  if (!existing || typeof existing !== 'object') return false;

  const existingKeys = Object.keys(existing).filter((k) => k !== 'updatedAt').sort();
  const nextKeys = Object.keys(nextProjection).filter((k) => k !== 'updatedAt').sort();
  if (existingKeys.length !== nextKeys.length) return false;

  for (let i = 0; i < existingKeys.length; i++) {
    const key = existingKeys[i];
    if (key !== nextKeys[i]) return false;
    if (JSON.stringify(existing[key]) !== JSON.stringify(nextProjection[key])) {
      return false;
    }
  }
  return true;
}
