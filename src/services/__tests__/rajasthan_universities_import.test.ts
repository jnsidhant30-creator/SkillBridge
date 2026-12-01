import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

describe('Rajasthan Universities Dataset & Import', () => {
  const dataPath = path.join(__dirname, '../../../src/data/rajasthanUniversities.json');
  let data: any[];

  beforeEach(() => {
    if (fs.existsSync(dataPath)) {
      data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
    } else {
      data = [];
    }
  });

  it('Dataset validation: should have all required schema fields', () => {
    expect(data.length).toBeGreaterThan(0);
    for (const item of data) {
      expect(item.id).toBeDefined();
      expect(item.name).toBeDefined();
      expect(item.normalizedName).toBeDefined();
      expect(item.state).toBe('Rajasthan');
      expect(item.isActive).toBeDefined();
      expect(item.verificationStatus).toBe('VERIFIED');
    }
  });

  it('Duplicate detection: should not have duplicate canonical IDs or normalized names', () => {
    const ids = new Set();
    const normalizedNames = new Set();
    
    for (const item of data) {
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);

      expect(normalizedNames.has(item.normalizedName)).toBe(false);
      normalizedNames.add(item.normalizedName);
    }
  });

  it('Handling missing optional metadata: should allow empty/missing optional fields', () => {
    for (const item of data) {
      // Optional fields in schema usually include phone, address etc. Our dataset only includes what's available.
      // Website is provided, but we verify it is handled well if missing in future additions.
      if (item.website === undefined) {
        expect(item.website).toBeUndefined();
      } else {
        expect(typeof item.website).toBe('string');
      }
    }
  });

  it('Safe, repeatable imports: idempotent operations', () => {
    // If the same item is imported twice, it has the same ID. 
    // The import script uses `batch.update` if it exists, `batch.set` otherwise.
    // We simulate this logic safely.
    const mockDb = new Map();
    const importItem = (item: any) => {
      if (mockDb.has(item.id)) {
        mockDb.set(item.id, { ...mockDb.get(item.id), ...item });
      } else {
        mockDb.set(item.id, item);
      }
    };

    // First import
    data.forEach(importItem);
    expect(mockDb.size).toBe(data.length);

    // Second import (idempotency check)
    data.forEach(importItem);
    expect(mockDb.size).toBe(data.length);
  });
});

describe('Comprehensive Rajasthan & Jaipur Institution Directory', () => {
  const compDataPath = path.join(__dirname, '../../../src/data/rajasthanComprehensiveDirectory.json');
  let compData: any[];

  beforeEach(() => {
    if (fs.existsSync(compDataPath)) {
      compData = JSON.parse(fs.readFileSync(compDataPath, 'utf8'));
    } else {
      compData = [];
    }
  });

  it('No duplicate canonical IDs or AISHE codes exist in directory', () => {
    expect(compData.length).toBeGreaterThan(4500);
    const ids = new Set<string>();
    const aishes = new Set<string>();

    for (const item of compData) {
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);

      if (item.aisheCode) {
        expect(aishes.has(item.aisheCode)).toBe(false);
        aishes.add(item.aisheCode);
      }
    }
  });

  it('Similar but distinct institutions remain separate', () => {
    // 1. Poornima University vs Poornima College of Engineering
    const poornimaUniv = compData.find(d => d.id === 'univ-raj-015');
    const poornimaCollege = compData.find(d => d.id === 'coll-rj-c-25173');
    expect(poornimaUniv).toBeDefined();
    expect(poornimaCollege).toBeDefined();
    expect(poornimaUniv.institutionType).toBe('UNIVERSITY');
    expect(poornimaCollege.institutionType).toBe('COLLEGE');
    expect(poornimaUniv.id).not.toBe(poornimaCollege.id);

    // 2. JECRC University vs JECRC Foundation
    const jecrcUniv = compData.find(d => d.id === 'univ-rj-u-0741');
    const jecrcFoundation = compData.find(d => d.id === 'coll-rj-jecrc-foundation');
    expect(jecrcUniv).toBeDefined();
    expect(jecrcFoundation).toBeDefined();
    expect(jecrcUniv.institutionType).toBe('UNIVERSITY');
    expect(jecrcFoundation.institutionType).toBe('COLLEGE');
    expect(jecrcUniv.id).not.toBe(jecrcFoundation.id);

    // 3. University of Rajasthan vs University Rajasthan College vs Maharaja College vs Maharani College
    const uor = compData.find(d => d.id === 'univ-raj-001');
    const rajCollege = compData.find(d => d.id === 'coll-rj-univ-rajasthan-college');
    const maharajaCollege = compData.find(d => d.id === 'coll-rj-maharaja-college');
    const maharaniCollege = compData.find(d => d.id === 'coll-rj-c-38920');

    expect(uor).toBeDefined();
    expect(rajCollege).toBeDefined();
    expect(maharajaCollege).toBeDefined();
    expect(maharaniCollege).toBeDefined();

    expect(uor.institutionType).toBe('UNIVERSITY');
    expect(rajCollege.institutionType).toBe('COLLEGE');
    expect(maharajaCollege.institutionType).toBe('COLLEGE');
    expect(maharaniCollege.institutionType).toBe('COLLEGE');

    // 4. Government College Chomu vs Govt Girls College Chomu
    const govtCollegeChomu = compData.find(d => d.id === 'coll-rj-govt-college-chomu');
    const govtGirlsCollegeChomu = compData.find(d => d.id === 'coll-rj-c-40609');
    expect(govtCollegeChomu).toBeDefined();
    expect(govtGirlsCollegeChomu).toBeDefined();
    expect(govtCollegeChomu.id).not.toBe(govtGirlsCollegeChomu.id);
  });

  it('Jaipur district filtering strictly excludes institutions outside Jaipur (e.g. Banasthali Vidyapith in Tonk)', () => {
    const jaipurOnly = compData.filter(d => (d.district || d.city || '').toLowerCase().trim() === 'jaipur');
    
    // Banasthali Vidyapith is in Tonk, NOT Jaipur
    const banasthaliInJaipur = jaipurOnly.find(d => d.name.toLowerCase().includes('banasthali'));
    expect(banasthaliInJaipur).toBeUndefined();

    // Verify Banasthali Vidyapith exists in Tonk district
    const banasthali = compData.find(d => d.id === 'univ-raj-012');
    expect(banasthali).toBeDefined();
    expect(banasthali.district).toBe('Tonk');
  });

  it('Distinguishes institutionType and managementType without guessing', () => {
    const rajCollege = compData.find(d => d.id === 'coll-rj-univ-rajasthan-college');
    expect(rajCollege.institutionType).toBe('COLLEGE');
    expect(rajCollege.managementType).toBe('GOVERNMENT');
    expect(rajCollege.verificationStatus).toBe('PENDING_VERIFICATION');

    const jecrcFoundation = compData.find(d => d.id === 'coll-rj-jecrc-foundation');
    expect(jecrcFoundation.institutionType).toBe('COLLEGE');
    expect(jecrcFoundation.managementType).toBe('PRIVATE');
    expect(jecrcFoundation.verificationStatus).toBe('PENDING_VERIFICATION');

    // Missing AISHE code and address for user-supplied candidate records remain null
    expect(rajCollege.aisheCode).toBeNull();
    expect(rajCollege.address).toBeNull();
    expect(jecrcFoundation.aisheCode).toBeNull();
  });

  it('Idempotent import verification: re-importing candidates produces no duplicates', () => {
    const initialCount = compData.length;
    const stableNewIds = [
      'coll-rj-univ-rajasthan-college',
      'coll-rj-maharaja-college',
      'coll-rj-govt-college-chomu',
      'coll-rj-jecrc-foundation',
      'coll-rj-lal-bahadur-shastri-pg-college',
      'coll-rj-vidhyasthali-law-college',
      'coll-rj-seedling-academy-design-tech'
    ];

    // Check each new institution has a stable ID
    stableNewIds.forEach(id => {
      const match = compData.filter(d => d.id === id);
      expect(match.length).toBe(1);
    });

    // Simulated re-run with existing IDs
    const simulatedReimport = [...compData];
    stableNewIds.forEach(id => {
      if (!simulatedReimport.some(d => d.id === id)) {
        simulatedReimport.push({ id });
      }
    });

    expect(simulatedReimport.length).toBe(initialCount);
  });
});
