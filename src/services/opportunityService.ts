import { Opportunity, OpportunityStatus, normalizeOpportunity } from '../types/opportunity';
import { SkillBridgeStorage } from './storageService';

export const OpportunityService = {
  getOpportunities(filters?: {
    type?: string;
    status?: string;
    search?: string;
    industryId?: string;
  }): Opportunity[] {
    let list = SkillBridgeStorage.getOpportunities().map(normalizeOpportunity);

    if (filters) {
      if (filters.industryId) {
        list = list.filter((o) => o.industryId === filters.industryId);
      }
      if (filters.type && filters.type !== 'ALL') {
        list = list.filter((o) => o.type === filters.type);
      }
      if (filters.status && filters.status !== 'ALL') {
        list = list.filter((o) => o.status === filters.status);
      }
      if (filters.search && filters.search.trim()) {
        const q = filters.search.toLowerCase().trim();
        list = list.filter(
          (o) =>
            o.title.toLowerCase().includes(q) ||
            o.companyName.toLowerCase().includes(q) ||
            o.location.toLowerCase().includes(q) ||
            o.requiredSkills.some((s) => s.name.toLowerCase().includes(q))
        );
      }
    }

    return list;
  },

  /**
   * Authoritative getter for student opportunity discovery:
   * STRICTLY returns ONLY opportunities where status === 'PUBLISHED'.
   * Unpublished, DRAFT, CLOSED, and ARCHIVED opportunities are excluded.
   */
  getPublishedOpportunities(filters?: {
    type?: string;
    search?: string;
    location?: string;
    skill?: string;
  }): Opportunity[] {
    let list = SkillBridgeStorage.getOpportunities()
      .map(normalizeOpportunity)
      .filter((o) => o.status === 'PUBLISHED');

    if (filters) {
      if (filters.type && filters.type !== 'ALL') {
        list = list.filter((o) => o.type === filters.type);
      }
      if (filters.location && filters.location !== 'ALL') {
        list = list.filter((o) => o.location.toLowerCase().includes(filters.location!.toLowerCase()));
      }
      if (filters.skill && filters.skill !== 'ALL') {
        list = list.filter((o) =>
          o.requiredSkills.some((s) => s.name.toLowerCase() === filters.skill!.toLowerCase())
        );
      }
      if (filters.search && filters.search.trim()) {
        const q = filters.search.toLowerCase().trim();
        list = list.filter(
          (o) =>
            o.title.toLowerCase().includes(q) ||
            o.companyName.toLowerCase().includes(q) ||
            o.location.toLowerCase().includes(q) ||
            o.requiredSkills.some((s) => s.name.toLowerCase().includes(q))
        );
      }
    }

    return list;
  },

  getOpportunityById(id: string): Opportunity | undefined {
    const opp = SkillBridgeStorage.getOpportunities().find((o) => o.id === id);
    return opp ? normalizeOpportunity(opp) : undefined;
  },

  /**
   * Returns opportunity for students only if status === 'PUBLISHED'.
   * Rejects DRAFT, CLOSED, ARCHIVED, or nonexistent opportunities.
   */
  getPublishedOpportunityById(id: string): Opportunity | undefined {
    const opp = this.getOpportunityById(id);
    if (!opp || opp.status !== 'PUBLISHED') {
      return undefined;
    }
    return opp;
  },

  createOpportunity(
    data: Omit<Opportunity, 'id' | 'createdAt' | 'updatedAt' | 'appliedCount'>
  ): Opportunity {
    const newOpp: Opportunity = normalizeOpportunity({
      ...data,
      id: `opp-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      appliedCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    SkillBridgeStorage.saveOpportunity(newOpp);
    return newOpp;
  },

  updateOpportunity(opp: Opportunity): Opportunity {
    const updated: Opportunity = normalizeOpportunity({
      ...opp,
      updatedAt: new Date().toISOString(),
    });
    SkillBridgeStorage.saveOpportunity(updated);
    return updated;
  },

  toggleStatus(id: string, status: OpportunityStatus): Opportunity {
    const opp = this.getOpportunityById(id);
    if (!opp) throw new Error('Opportunity not found');
    const updated = normalizeOpportunity({ ...opp, status, updatedAt: new Date().toISOString() });
    SkillBridgeStorage.saveOpportunity(updated);
    return updated;
  },
};
