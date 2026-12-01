import { describe, it, expect } from 'vitest';
import {
  damerauLevenshtein,
  scoreInstitution,
  searchInstitutionsLocally,
  IndexedInstitution
} from '../institutionSearchService';

describe('Institution Search Service', () => {
  describe('Damerau-Levenshtein Distance', () => {
    it('detects adjacent character transpositions', () => {
      expect(damerauLevenshtein('gloabl', 'global')).toBe(1);
      expect(damerauLevenshtein('collg', 'clg')).toBe(2);
    });

    it('detects single insertion / deletion', () => {
      expect(damerauLevenshtein('vivekanand', 'vivekananda')).toBe(1);
      expect(damerauLevenshtein('jaipur', 'jaipure')).toBe(1);
    });
  });

  describe('scoreInstitution', () => {
    const vgu: IndexedInstitution = {
      id: 'univ-rj-u-0748',
      name: 'VIVEKANANDA GLOBAL UNIVERSITY',
      type: 'University',
      location: 'Jaipur',
      aliases: [
        'Vivekananda Global University',
        'VGU',
        'Vivekanand Global University',
        'VGU Jaipur',
      ],
    };

    const regularCollege: IndexedInstitution = {
      id: 'coll-rj-c-25138',
      name: 'Swami Vivekanand Inst of Mgmt & Tech',
      type: 'College',
      location: 'Jaipur',
      aliases: [],
    };

    it('matches "vivekanand gloabl" with VGU ranked significantly higher than generic colleges', () => {
      const vguScore = scoreInstitution(vgu, 'vivekanand gloabl');
      const otherScore = scoreInstitution(regularCollege, 'vivekanand gloabl');

      expect(vguScore).toBeGreaterThan(400);
      expect(vguScore).toBeGreaterThan(otherScore * 3);
    });

    it('matches acronym "vgu" with ultra-high score', () => {
      const score = scoreInstitution(vgu, 'vgu');
      expect(score).toBeGreaterThan(800);
    });

    it('matches "global university" with VGU', () => {
      const score = scoreInstitution(vgu, 'global university');
      expect(score).toBeGreaterThan(300);
    });

    it('handles Sanskrit/Hindi vowel variations like "vivekanand" vs "vivekananda"', () => {
      const score = scoreInstitution(vgu, 'vivekanand');
      expect(score).toBeGreaterThan(200);
    });
  });

  describe('searchInstitutionsLocally', () => {
    it('finds VIVEKANANDA GLOBAL UNIVERSITY when searching "vivekanand gloabl"', async () => {
      const results = await searchInstitutionsLocally('vivekanand gloabl', 5);
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].name).toBe('VIVEKANANDA GLOBAL UNIVERSITY');
      expect(results[0].id).toBe('univ-rj-u-0748');
    });

    it('finds VIVEKANANDA GLOBAL UNIVERSITY when searching "vgu"', async () => {
      const results = await searchInstitutionsLocally('vgu', 5);
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].name).toBe('VIVEKANANDA GLOBAL UNIVERSITY');
    });

    it('finds SKIT when searching "skit"', async () => {
      const results = await searchInstitutionsLocally('skit', 5);
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].name).toContain('Swami Keshvanand Institute of Technology');
    });

    it('finds MNIT when searching "mnit jaipur"', async () => {
      const results = await searchInstitutionsLocally('mnit jaipur', 5);
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].name).toContain('Malaviya National Institute of Technology');
    });

    it('finds RTU when searching "rtu"', async () => {
      const results = await searchInstitutionsLocally('rtu', 5);
      expect(results.length).toBeGreaterThan(0);
      expect(results[0].name).toContain('Rajasthan Technical University');
    });

    it('returns empty array for input < 2 characters', async () => {
      const results = await searchInstitutionsLocally('v', 5);
      expect(results).toEqual([]);
    });
  });
});
