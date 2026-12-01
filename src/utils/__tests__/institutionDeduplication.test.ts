import { describe, it, expect } from 'vitest';
import {
  CANONICAL_INSTITUTION_MAP,
  resolveCanonicalInstitutionId,
  normalizeInstitutionName,
  cleanInstitutionNameForComparison,
  deduplicateInstitutionSuggestions,
  checkPotentialDuplicateInstitution,
} from '../institutionDeduplication';

describe('Institution Deduplication & Normalization Utilities', () => {
  it('should map redundant IDs to canonical IDs', () => {
    expect(resolveCanonicalInstitutionId('univ-rj-u-0419')).toBe('univ-raj-002');
    expect(resolveCanonicalInstitutionId('univ-rj-u-0399')).toBe('univ-raj-003');
    expect(resolveCanonicalInstitutionId('univ-rj-u-0413')).toBe('univ-raj-004');
    expect(resolveCanonicalInstitutionId('univ-rj-u-0395')).toBe('univ-raj-008');
    expect(resolveCanonicalInstitutionId('univ-raj-001')).toBe('univ-raj-001'); // Unknown or already canonical
    // Colleges
    expect(resolveCanonicalInstitutionId('coll-rj-c-19486')).toBe('coll-rj-c-25086');
    expect(resolveCanonicalInstitutionId('coll-rj-c-64833')).toBe('coll-rj-c-26613');
    expect(resolveCanonicalInstitutionId('coll-rj-c-47581')).toBe('coll-rj-c-69479');
    expect(resolveCanonicalInstitutionId('coll-rj-c-39080')).toBe('coll-rj-c-38585');
    expect(resolveCanonicalInstitutionId('coll-rj-c-38316')).toBe('coll-rj-c-26576');
    expect(resolveCanonicalInstitutionId('coll-rj-c-38376')).toBe('coll-rj-c-38289');
  });

  it('should normalize institution names correctly', () => {
    expect(normalizeInstitutionName('  Rajasthan   Technical   University  ')).toBe('rajasthan technical university');
    expect(normalizeInstitutionName('Mohanlal Sukhadia University')).toBe('mohanlal sukhadia university');
  });

  it('should clean names for comparison by removing harmless punctuation', () => {
    expect(cleanInstitutionNameForComparison('Rajasthan TT College., Jhunjhunun')).toBe('rajasthan tt college jhunjhunun');
    expect(cleanInstitutionNameForComparison('Birla Institute of Technology & Sciences, Pilani')).toBe('birla institute of technology sciences pilani');
  });

  it('should deduplicate autocomplete suggestions when both canonical and alias exist', () => {
    const rawSuggestions = [
      { id: 'univ-raj-002', name: 'Rajasthan Technical University', type: 'University', location: 'Kota' },
      { id: 'univ-rj-u-0419', name: 'Rajasthan Technical University, Kota', type: 'University', location: 'Kota' },
      { id: 'univ-raj-001', name: 'University of Rajasthan', type: 'University', location: 'Jaipur' },
    ];

    const deduplicated = deduplicateInstitutionSuggestions(rawSuggestions);
    expect(deduplicated.length).toBe(2);
    expect(deduplicated.map(d => d.id)).toEqual(['univ-raj-002', 'univ-raj-001']);
  });

  it('should deduplicate college suggestions with punctuation differences or city suffix', () => {
    const rawSuggestions = [
      { id: 'coll-rj-c-38585', name: 'Shekhawati TT College, Jhunjhunun', type: 'College', location: 'Jhunjhunu' },
      { id: 'coll-rj-c-39080', name: 'Shekhawati TT College., Jhunjhunun', type: 'College', location: 'Jhunjhunu' },
      { id: 'coll-rj-c-25086', name: 'Om Kothari Institute of Management & Research', type: 'College', location: 'Kota' },
      { id: 'coll-rj-c-19486', name: 'Om Kothari Institute of Management & Research, Kota', type: 'College', location: 'Kota' },
    ];

    const deduplicated = deduplicateInstitutionSuggestions(rawSuggestions);
    expect(deduplicated.length).toBe(2);
    expect(deduplicated.map(d => d.id)).toEqual(['coll-rj-c-38585', 'coll-rj-c-25086']);
  });

  it('should deduplicate autocomplete suggestions with identical name and location', () => {
    const rawSuggestions = [
      { id: 'inst-1', name: 'Alpha College', location: 'Jaipur' },
      { id: 'inst-2', name: 'Alpha College', location: 'Jaipur' },
      { id: 'inst-3', name: 'Alpha College', location: 'Ajmer' },
    ];

    const deduplicated = deduplicateInstitutionSuggestions(rawSuggestions);
    expect(deduplicated.length).toBe(2);
    expect(deduplicated[0].location).toBe('Jaipur');
    expect(deduplicated[1].location).toBe('Ajmer');
  });

  it('should detect duplicate registration by AISHE code', () => {
    const existing = [
      { id: 'univ-raj-001', name: 'University of Rajasthan', aisheCode: 'U-0422', city: 'Jaipur' },
    ];

    const result = checkPotentialDuplicateInstitution(existing, {
      name: 'Uni of Rajasthan',
      aisheCode: 'U-0422',
      city: 'Jaipur',
    });

    expect(result.isDuplicate).toBe(true);
    expect(result.matchedId).toBe('univ-raj-001');
    expect(result.reason).toContain('AISHE code "U-0422"');
  });

  it('should detect duplicate registration by exact cleaned name in same district', () => {
    const existing = [
      { id: 'univ-raj-002', name: 'Rajasthan Technical University', district: 'Kota' },
    ];

    const result = checkPotentialDuplicateInstitution(existing, {
      name: 'Rajasthan Technical University,',
      district: 'Kota',
    });

    expect(result.isDuplicate).toBe(true);
    expect(result.matchedId).toBe('univ-raj-002');
  });

  it('should NOT block legitimate distinct institutions with different AISHE codes or in different districts', () => {
    const existing = [
      { id: 'coll-1', name: 'Government College', aisheCode: 'C-001', district: 'Jaipur' },
    ];

    const result = checkPotentialDuplicateInstitution(existing, {
      name: 'Government College',
      aisheCode: 'C-002',
      district: 'Kota',
    });

    expect(result.isDuplicate).toBe(false);
  });
});
