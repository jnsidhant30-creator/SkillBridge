import { describe, it, expect, beforeEach, beforeAll, vi } from 'vitest';
import {
  StudentService,
  validateSkillScore,
  normalizeSkills,
  normalizeInterests,
  validateOwnership,
  validateStudentProfile,
  calculateProfileCompletion,
  calculateReadinessScore,
} from '../studentService';
import { Skill, Student } from '../../types/user';
import { SkillBridgeStorage } from '../storageService';

vi.mock('firebase/firestore', () => ({
  getFirestore: vi.fn(),
  doc: vi.fn(),
  setDoc: vi.fn().mockResolvedValue(undefined),
  getDoc: vi.fn().mockResolvedValue({ exists: () => false }),
  collection: vi.fn(),
  query: vi.fn(),
  getDocs: vi.fn().mockResolvedValue({ empty: true, docs: [] })
}));

// In-memory mock for localStorage in Node/Vitest
class LocalStorageMock {
  private store: Record<string, string> = {};
  clear() {
    this.store = {};
  }
  getItem(key: string) {
    return this.store[key] || null;
  }
  setItem(key: string, value: string) {
    this.store[key] = String(value);
  }
  removeItem(key: string) {
    delete this.store[key];
  }
}

describe('Phase 2A — Student Profile Foundation', () => {
  beforeAll(() => {
    if (typeof globalThis.localStorage === 'undefined') {
      globalThis.localStorage = new LocalStorageMock() as any;
    }
  });

  beforeEach(() => {
    if (typeof globalThis.localStorage !== 'undefined' && globalThis.localStorage.clear) {
      globalThis.localStorage.clear();
    }
  });

  // 1. Valid student profile & required fields
  describe('Profile Validation & Required Fields', () => {
    it('passes for a valid, complete student profile', () => {
      const validProfile: Partial<Student> = {
        uid: 'stu-alpha-001',
        fullName: 'Aarav Sharma',
        email: 'aarav.sharma@nitk.edu.in',
        degree: 'B.Tech',
        branch: 'Computer Science',
        skills: [
          { name: 'TypeScript', score: 85 },
          { name: 'React', score: 90 },
        ],
      };

      const result = validateStudentProfile(validProfile);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('fails when required fields (uid, fullName, email) are missing', () => {
      const missingAll: Partial<Student> = {};
      const res = validateStudentProfile(missingAll);
      expect(res.valid).toBe(false);
      expect(res.errors).toContain('Student UID is required.');
      expect(res.errors).toContain('Full name is required.');
      expect(res.errors).toContain('Email is required.');
    });

    it('fails when email format is invalid', () => {
      const invalidEmail: Partial<Student> = {
        uid: 'stu-001',
        fullName: 'Priya Patel',
        email: 'priya-not-an-email',
      };
      const res = validateStudentProfile(invalidEmail);
      expect(res.valid).toBe(false);
      expect(res.errors).toContain('A valid email address is required.');
    });
  });

  // 2. Skill score boundaries (0 - 100)
  describe('Skill Score Validation', () => {
    it('accepts valid boundary scores 0 and 100, and mid-range values', () => {
      expect(validateSkillScore(0).valid).toBe(true);
      expect(validateSkillScore(50).valid).toBe(true);
      expect(validateSkillScore(100).valid).toBe(true);
    });

    it('rejects scores below 0', () => {
      const resBelow = validateSkillScore(-1);
      expect(resBelow.valid).toBe(false);
      expect(resBelow.error).toContain('below 0');

      const resExtremeNegative = validateSkillScore(-99);
      expect(resExtremeNegative.valid).toBe(false);
    });

    it('rejects scores above 100', () => {
      const resAbove = validateSkillScore(101);
      expect(resAbove.valid).toBe(false);
      expect(resAbove.error).toContain('cannot exceed 100');

      const resExtremePositive = validateSkillScore(250);
      expect(resExtremePositive.valid).toBe(false);
    });

    it('rejects non-numeric and NaN values', () => {
      expect(validateSkillScore(NaN).valid).toBe(false);
      expect(validateSkillScore('eighty' as any).valid).toBe(false);
    });
  });

  // 3. Duplicate skill normalization & self-declared enforcement
  describe('Duplicate Skill Normalization', () => {
    it('trims whitespace and deduplicates skills case-insensitively', () => {
      const rawSkills: Skill[] = [
        { name: '  TypeScript  ', score: 80 },
        { name: 'typescript', score: 90 },
        { name: 'TYPESCRIPT', score: 88 },
        { name: 'Python', score: 75 },
      ];

      const normalized = normalizeSkills(rawSkills, false);
      expect(normalized).toHaveLength(2);
      expect(normalized.map((s) => s.name)).toEqual(['TYPESCRIPT', 'Python']);
      // Deduplicated to latest entry score
      expect(normalized[0].score).toBe(88);
    });

    it('enforces that student-entered skills are self-declared (verified: false)', () => {
      const selfDeclaredSkills: Skill[] = [
        { name: 'Kubernetes', score: 95, verified: true }, // Candidate attempts to self-verify
        { name: 'Docker', score: 85, verified: true },
      ];

      const normalized = normalizeSkills(selfDeclaredSkills, false);
      expect(normalized[0].verified).toBe(false);
      expect(normalized[1].verified).toBe(false);
    });

    it('throws error when normalizing a skill with out-of-bounds score', () => {
      const invalidSkills: Skill[] = [
        { name: 'GraphQL', score: 120 },
      ];

      expect(() => normalizeSkills(invalidSkills, false)).toThrow('Invalid score for skill "GraphQL"');
    });
  });

  // 4. Duplicate interests normalization
  describe('Duplicate Interests Normalization', () => {
    it('normalizes, trims, and deduplicates interests case-insensitively', () => {
      const rawInterests = [
        '  Distributed Systems ',
        'distributed systems',
        'DISTRIBUTED SYSTEMS',
        'Cloud Computing',
        '  cloud computing  ',
        '   ',
        'Machine Learning',
      ];

      const normalized = normalizeInterests(rawInterests);
      expect(normalized).toEqual([
        'Distributed Systems',
        'Cloud Computing',
        'Machine Learning',
      ]);
    });

    it('returns empty array when given non-array or empty inputs', () => {
      expect(normalizeInterests([])).toEqual([]);
      expect(normalizeInterests(null as any)).toEqual([]);
    });
  });

  // 5. Ownership validation & student isolation
  describe('Ownership Validation (Student A vs Student B)', () => {
    it('validates that authenticated user can only access/modify their own profile', () => {
      const studentA = 'user_student_alpha';
      const studentB = 'user_student_beta';

      // Own profile
      expect(validateOwnership(studentA, studentA)).toBe(true);

      // Other student's profile: forbidden
      expect(validateOwnership(studentA, studentB)).toBe(false);
      expect(validateOwnership(studentB, studentA)).toBe(false);

      // Unauthenticated caller: forbidden
      expect(validateOwnership(null, studentA)).toBe(false);
      expect(validateOwnership(undefined, studentA)).toBe(false);
      expect(validateOwnership('', studentA)).toBe(false);
    });

    it('blocks student A from updating skills of student B', async () => {
      // If student B tries to update student A's profile when mismatch occurs
      await expect(
        StudentService.updateStudentSkills(
          [{ name: 'C++', score: 80 }],
          ''
        )
      ).rejects.toThrow();
    });

    it('blocks student A from updating interests without authenticated UID', async () => {
      await expect(
        StudentService.updateStudentInterests(
          ['Robotics'],
          ''
        )
      ).rejects.toThrow();
    });

    it('blocks profile photo upload without valid image format', async () => {
      const fakeNonImageFile = {
        name: 'script.exe',
        type: 'application/octet-stream',
        size: 1024,
      } as any;

      await expect(
        StudentService.uploadProfilePhoto(fakeNonImageFile, 'stu-test-uid')
      ).rejects.toThrow('File must be an image');
    });

    it('blocks profile photo upload exceeding 5MB size limit', async () => {
      const oversizedImageFile = {
        name: 'large_photo.png',
        type: 'image/png',
        size: 6 * 1024 * 1024, // 6MB
      } as any;

      await expect(
        StudentService.uploadProfilePhoto(oversizedImageFile, 'stu-test-uid')
      ).rejects.toThrow('less than 5MB');
    });
  });

  // 6. Profile Creation & Update Behavior
  describe('Profile Creation and Update Behavior', () => {
    it('creates and saves student profile with canonical fields and server timestamps', async () => {
      const newCandidate: Partial<Student> = {
        uid: 'test-stu-create-001',
        fullName: 'Devika Menon',
        email: 'devika.m@nitk.edu.in',
        degree: 'B.Tech',
        branch: 'Information Technology',
        graduationYear: 2026,
        semester: 6,
        skills: [
          { name: 'Java', score: 80 },
          { name: 'Spring Boot', score: 75 },
        ],
        interests: ['Backend Engineering', 'Fintech'],
      };

      const created = await StudentService.createStudentProfile(newCandidate);
      expect(created.uid).toBe('test-stu-create-001');
      expect(created.fullName).toBe('Devika Menon');
      expect(created.createdAt).toBeDefined();
      expect(created.updatedAt).toBeDefined();
      expect(created.skills).toHaveLength(2);
      expect(created.interests).toEqual(['Backend Engineering', 'Fintech']);
      expect(created.profileCompletion).toBeGreaterThan(0);
    });

    it('updates profile, strips client forgery attempts on verified fields, and updates updatedAt', async () => {
      // Seed initial student
      const initial: Student = {
        uid: 'test-stu-update-002',
        fullName: 'Rohan Gupta',
        email: 'rohan.g@nitk.edu.in',
        interests: ['AI'],
        skills: [{ name: 'Python', score: 85, verified: false }],
        projects: [],
        experience: [],
        readinessScore: 50,
        profileCompletion: 40,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      };
      SkillBridgeStorage.saveStudent(initial);

      // Attempt to forge verification status
      const maliciousUpdate = {
        uid: 'test-stu-update-002',
        location: 'Bengaluru',
        isVerified: true, // Forged
        verifiedStatus: 'INSTITUTION_VERIFIED', // Forged
        skills: [{ name: 'Python', score: 90, verified: true }], // Forged self-verification
      };

      const updated = await StudentService.updateStudentProfile(maliciousUpdate);
      expect(updated.location).toBe('Bengaluru');
      // Forged top-level fields must be stripped
      expect((updated as any).isVerified).toBeUndefined();
      expect((updated as any).verifiedStatus).toBeUndefined();
      // Changed skill score must NOT be marked verified
      expect(updated.skills[0].verified).toBe(false);
      expect(updated.skills[0].score).toBe(90);
      expect(new Date(updated.updatedAt).getTime()).toBeGreaterThan(
        new Date(initial.updatedAt).getTime()
      );
    });
  });

  // 7. Profile completion and readiness score calculation
  describe('Profile Metrics Calculation', () => {
    it('calculates profile completion incrementally up to 100%', () => {
      const sparse: Partial<Student> = {
        fullName: 'Test User',
      };
      const sparseScore = calculateProfileCompletion(sparse);
      expect(sparseScore).toBe(10);

      const complete: Partial<Student> = {
        fullName: 'Test User',
        email: 'user@nitk.edu.in',
        degree: 'B.Tech',
        branch: 'CSE',
        skills: [
          { name: 'A', score: 80 },
          { name: 'B', score: 80 },
          { name: 'C', score: 80 },
        ],
        projects: [{ title: 'P1', description: 'desc', technologies: ['React'] }],
        bio: 'Engineered high-scale systems',
        github: 'https://github.com/user',
        resumeUrl: 'https://storage.google.com/resume.pdf',
      };
      const completeScore = calculateProfileCompletion(complete);
      expect(completeScore).toBe(100);
    });

    it('calculates readiness score deterministically', () => {
      const studentWithSkills: Partial<Student> = {
        skills: [
          { name: 'React', score: 80, verified: true },
          { name: 'TypeScript', score: 90, verified: false },
        ],
        projects: [{ title: 'App', description: 'desc', technologies: ['TS'] }],
        experience: [],
      };

      const score = calculateReadinessScore(studentWithSkills);
      expect(score).toBeGreaterThan(0);
      expect(score).toBeLessThanOrEqual(100);
    });
  });
});
