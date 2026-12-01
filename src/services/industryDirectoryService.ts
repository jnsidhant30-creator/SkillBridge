import { collection, doc, getDoc, getDocs, limit as firestoreLimit, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { IndustryProfile } from '../types/user';

export interface IndustryDirectoryEntry {
  id: string;
  companyName: string;
  normalizedName: string;
  industry?: string;
  companySize?: string;
  location?: string;
  city?: string;
  state?: string;
  country?: string;
  website?: string;
  description?: string;
  logoUrl?: string;
  isMentor?: boolean;
  mentorSkills?: string[];
  mentorBio?: string;
  mentorInterests?: string[];
  activeOpportunitiesCount?: number;
  verified: boolean;
  verificationStatus: string;
  isActive: boolean;
  source?: string;
  updatedAt?: string;
}

export interface SearchIndustryDirectoryOptions {
  mentorsOnly?: boolean;
  limitCount?: number;
}

export function normalizeIndustrySearchTerm(term: string): string {
  return term
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function toPublicIndustryProfile(entry: IndustryDirectoryEntry): IndustryProfile {
  return {
    userId: entry.id,
    companyName: entry.companyName,
    industry: entry.industry || 'Industry Partner',
    location: entry.location || entry.city || entry.state || '',
    website: entry.website,
    description: entry.description || '',
    logoUrl: entry.logoUrl,
    // Public directory entries omit private organization contacts and review fields.
    contactEmail: '',
    verified: entry.verified === true,
    activeOpportunitiesCount: entry.activeOpportunitiesCount,
    createdAt: entry.updatedAt || '',
    isMentor: entry.isMentor === true,
    mentorSkills: entry.mentorSkills,
    mentorBio: entry.mentorBio,
    mentorInterests: entry.mentorInterests,
  };
}

function mapDocToDirectoryEntry(id: string, data: Record<string, any>): IndustryDirectoryEntry {
  return {
    id,
    companyName: String(data.companyName || ''),
    normalizedName: String(data.normalizedName || ''),
    industry: typeof data.industry === 'string' ? data.industry : undefined,
    companySize: typeof data.companySize === 'string' ? data.companySize : undefined,
    location: typeof data.location === 'string' ? data.location : undefined,
    city: typeof data.city === 'string' ? data.city : undefined,
    state: typeof data.state === 'string' ? data.state : undefined,
    country: typeof data.country === 'string' ? data.country : undefined,
    website: typeof data.website === 'string' ? data.website : undefined,
    description: typeof data.description === 'string' ? data.description : undefined,
    logoUrl: typeof data.logoUrl === 'string' ? data.logoUrl : undefined,
    isMentor: data.isMentor === true,
    mentorSkills: Array.isArray(data.mentorSkills) ? data.mentorSkills : undefined,
    mentorBio: typeof data.mentorBio === 'string' ? data.mentorBio : undefined,
    mentorInterests: Array.isArray(data.mentorInterests) ? data.mentorInterests : undefined,
    activeOpportunitiesCount:
      typeof data.activeOpportunitiesCount === 'number' ? data.activeOpportunitiesCount : undefined,
    verified: data.verified === true,
    verificationStatus: String(data.verificationStatus || 'VERIFIED'),
    isActive: data.isActive === true,
    source: typeof data.source === 'string' ? data.source : undefined,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
  };
}

export async function searchIndustryDirectory(
  searchTerm: string = '',
  options: SearchIndustryDirectoryOptions = {}
): Promise<IndustryDirectoryEntry[]> {
  if (!db) return [];

  const limitCount = Math.min(Math.max(options.limitCount || 40, 1), 100);
  const normalized = normalizeIndustrySearchTerm(searchTerm);
  const tokens = normalized.split(' ').filter(Boolean);

  try {
    const constraints: any[] = [where('isActive', '==', true)];
    if (options.mentorsOnly) {
      constraints.push(where('isMentor', '==', true));
    }
    if (tokens.length > 0 && tokens[0].length >= 2) {
      const prefix = tokens[0].length > 5 ? tokens[0].slice(0, 5) : tokens[0];
      constraints.push(where('normalizedName', '>=', prefix));
      constraints.push(where('normalizedName', '<=', `${prefix}\uf8ff`));
    }
    constraints.push(firestoreLimit(limitCount));

    const snap = await getDocs(query(collection(db, 'industryDirectory'), ...constraints));
    const entries = snap.docs.map((d) => mapDocToDirectoryEntry(d.id, d.data() as Record<string, any>));

    if (!normalized) return entries;

    return entries.filter((entry) => {
      const haystack = [
        entry.companyName,
        entry.normalizedName,
        entry.industry,
        entry.location,
        entry.city,
        entry.state,
        entry.mentorBio,
        ...(entry.mentorSkills || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return tokens.every((token) => haystack.includes(token));
    });
  } catch (err) {
    console.warn('[IndustryDirectory] Firestore query skipped/failed:', err);
    return [];
  }
}

export async function getIndustryDirectoryEntry(
  industryId: string
): Promise<IndustryDirectoryEntry | null> {
  if (!db || !industryId) return null;
  try {
    const snap = await getDoc(doc(db, 'industryDirectory', industryId));
    if (!snap.exists()) return null;
    return mapDocToDirectoryEntry(snap.id, snap.data() as Record<string, any>);
  } catch (err) {
    console.warn('[IndustryDirectory] Failed to fetch directory entry:', err);
    return null;
  }
}
