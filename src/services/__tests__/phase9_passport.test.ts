import { describe, it, expect, beforeEach } from 'vitest';
import { PassportService } from '../passportService';
import { SkillBridgeStorage } from '../storageService';
import { Student } from '../../types/user';
import { Project } from '../../types/project';

describe('SkillBridge Phase 9: Skill Passport & Verified Digital Portfolio', () => {
  const mockStudentWithPII: Student = {
    uid: 'stu-privacy-test-999',
    fullName: 'Ananya Sharma',
    email: 'ananya.sharma@nitk.edu.in',
    institutionId: 'inst-nitk-001',
    institutionName: 'National Institute of Technology Karnataka',
    registrationNumber: '21BCSE099',
    department: 'Computer Science & Engineering',
    degree: 'B.Tech',
    branch: 'Computer Science',
    graduationYear: 2026,
    interests: ['Cloud Architecture', 'Distributed Systems'],
    readinessScore: 85,
    profileCompletion: 90,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-06-01T00:00:00Z',
    skills: [
      { name: 'TypeScript', score: 88, category: 'Frontend', verified: true },
      { name: 'Node.js', score: 76, category: 'Backend', verified: false },
      { name: 'Docker', score: 40, category: 'DevOps', verified: false },
    ],
    certifications: [
      {
        id: 'cert-1',
        studentId: 'stu-privacy-test-999',
        name: 'AWS Certified Cloud Practitioner',
        issuingOrganization: 'Amazon Web Services',
        issueDate: '2024-05-10',
        credentialId: 'AWS-CC-84729',
        credentialUrl: 'https://aws.amazon.com/verify/84729',
        status: 'VERIFIED' as const,
        createdAt: '2024-05-10T00:00:00Z',
        updatedAt: '2024-05-10T00:00:00Z',
      },
      {
        id: 'cert-2',
        studentId: 'stu-privacy-test-999',
        name: 'Unverified Online Bootcamp Certificate',
        issuingOrganization: 'Self Paced Course',
        issueDate: '2024-01-01',
        credentialId: 'SELF-999',
        status: 'PENDING_VERIFICATION' as const, // Must be excluded from verified certifications!
        createdAt: '2024-01-01T00:00:00Z',
        updatedAt: '2024-01-01T00:00:00Z',
      },
    ],
    assessmentHistory: [
      {
        id: 'sub-test-1',
        assessmentId: 'asm-fullstack-core',
        assessmentTitle: 'Full-Stack Engineering Benchmark',
        submittedAt: '2024-06-15T10:00:00Z',
        overallScore: 82,
        passed: true,
        proctoringVerification: {
          verified: true,
          integrityScore: 98,
        },
        categoryScores: [
          { category: 'Frontend', score: 85 },
          { category: 'Backend', score: 80 },
        ],
      },
    ],
    learningCompletions: [
      {
        id: 'lrn-comp-1',
        studentId: 'stu-privacy-test-999',
        resourceId: 'res-ts-advanced',
        resourceTitle: 'Advanced TypeScript Patterns',
        skillName: 'TypeScript',
        provider: 'SkillBridge Academic',
        completedAt: '2024-07-01T12:00:00Z',
        status: 'COMPLETED',
      },
    ],
  } as any as Student;

  beforeEach(() => {
    SkillBridgeStorage.clear();
  });

  describe('1. PII Stripping & Privacy Barrier', () => {
    it('MUST strip email, registrationNumber, and internal contact data from public passport', () => {
      const sanitized = PassportService.sanitizeStudentForPassport(mockStudentWithPII, false, []);

      // Verify essential public profile data is present
      expect(sanitized.studentId).toBe('stu-privacy-test-999');
      expect(sanitized.fullName).toBe('Ananya Sharma');
      expect(sanitized.institutionName).toBe('National Institute of Technology Karnataka');
      expect(sanitized.degree).toBe('B.Tech');
      expect(sanitized.branch).toBe('Computer Science');
      expect(sanitized.graduationYear).toBe(2026);

      // CRITICAL PRIVACY CHECKS:
      // None of the private PII fields should exist on the sanitized object
      const rawObject = sanitized as any;
      expect(rawObject.email).toBeUndefined();
      expect(rawObject.phone).toBeUndefined();
      expect(rawObject.phoneNumber).toBeUndefined();
      expect(rawObject.registrationNumber).toBeUndefined();
      expect(rawObject.internalId).toBeUndefined();
      expect(rawObject.cgpa).toBeUndefined();
      expect(rawObject.gpa).toBeUndefined();
    });

    it('generates a valid cryptographic ledger hash for the passport', () => {
      const sanitized = PassportService.sanitizeStudentForPassport(mockStudentWithPII, true, []);
      expect(sanitized.ledgerHash).toMatch(/^SB-LEDGER-[A-Z0-9-]{20,}$/);
    });
  });

  describe('2. Verification Semantics for Certifications & Skills', () => {
    it('strictly filters out unverified certifications from verifiedCertifications list', () => {
      const sanitized = PassportService.sanitizeStudentForPassport(mockStudentWithPII, true, []);

      // Only cert-1 (verified: true) should be included; cert-2 (verified: false) must be rejected
      expect(sanitized.verifiedCertifications).toHaveLength(1);
      expect(sanitized.verifiedCertifications[0].id).toBe('cert-1');
      expect(sanitized.verifiedCertifications[0].name).toBe('AWS Certified Cloud Practitioner');

      const certIds = sanitized.verifiedCertifications.map((c) => c.id);
      expect(certIds).not.toContain('cert-2');
    });

    it('correctly assigns 3-tier skill verification status (VERIFIED, ASSESSED, SELF_DECLARED)', () => {
      const sanitized = PassportService.sanitizeStudentForPassport(mockStudentWithPII, true, []);

      const tsSkill = sanitized.skills.find((s) => s.name === 'TypeScript');
      expect(tsSkill).toBeDefined();
      expect(tsSkill?.status).toBe('VERIFIED');

      // Docker had score 40, verified false, no proctored assessment -> SELF_DECLARED
      const dockerSkill = sanitized.skills.find((s) => s.name === 'Docker');
      expect(dockerSkill).toBeDefined();
      expect(dockerSkill?.status).toBe('SELF_DECLARED');
    });

    it('marks skills as ASSESSED when supported by proctored assessment evidence without institutional audit', () => {
      const studentWithAssessedSkill = {
        ...mockStudentWithPII,
        skills: [
          { name: 'GraphQL', score: 78, category: 'Backend', verified: false },
        ],
        assessmentHistory: [
          {
            id: 'sub-graphql-1',
            assessmentId: 'asm-graphql-eval',
            assessmentTitle: 'GraphQL Engineering Assessment',
            submittedAt: '2024-06-20T10:00:00Z',
            overallScore: 84,
            passed: true,
            proctoringVerification: { verified: true, integrityScore: 99 },
            categoryScores: [{ category: 'Backend', score: 84 }],
          },
        ],
      } as any as Student;

      const sanitized = PassportService.sanitizeStudentForPassport(studentWithAssessedSkill, true, []);
      const gqlSkill = sanitized.skills.find((s) => s.name === 'GraphQL');
      expect(gqlSkill?.status).toBe('ASSESSED');
      expect(gqlSkill?.assessmentEvidence?.assessmentTitle).toBe('GraphQL Engineering Assessment');
    });
  });

  describe('3. Public Visibility Control', () => {
    it('returns null for public passport if student has set isPublic to false', async () => {
      // Initialize with isPublic: false
      await PassportService.setPassportVisibility('stu-privacy-test-999', false, mockStudentWithPII);

      const fetchedPublic = await PassportService.getPublicPassport('stu-privacy-test-999');
      expect(fetchedPublic).toBeNull();
    });

    it('returns public passport when isPublic is enabled', async () => {
      await PassportService.setPassportVisibility('stu-privacy-test-999', true, mockStudentWithPII);

      const fetchedPublic = await PassportService.getPublicPassport('stu-privacy-test-999');
      expect(fetchedPublic).not.toBeNull();
      expect(fetchedPublic?.isPublic).toBe(true);
      expect(fetchedPublic?.fullName).toBe('Ananya Sharma');
      // Verify PII is not leaked in the stored document
      expect((fetchedPublic as any).email).toBeUndefined();
    });
  });

  describe('4. Project Management & Student Verification Restrictions', () => {
    it('allows students to add projects, but prevents self-verification', async () => {
      const newProject = await PassportService.createProject('stu-privacy-test-999', {
        studentId: 'stu-privacy-test-999',
        title: 'Distributed Log Engine',
        description: 'High throughput streaming event buffer built in Rust.',
        technologies: ['Rust', 'Tokio', 'Raft'],
        githubUrl: 'https://github.com/ananya/log-engine',
        // Attempting to self-declare verification:
        verified: true,
      } as any);

      // Verification MUST be stripped or set to false
      expect(newProject.id).toBeDefined();
      expect(newProject.verified).toBe(false);
      expect(newProject.verifiedBy).toBeUndefined();

      const projects = await PassportService.getStudentProjects('stu-privacy-test-999');
      expect(projects).toHaveLength(1);
      expect(projects[0].title).toBe('Distributed Log Engine');
      expect(projects[0].verified).toBe(false);
    });

    it('prevents students from setting verified=true during project updates', async () => {
      const created = await PassportService.createProject('stu-privacy-test-999', {
        studentId: 'stu-privacy-test-999',
        title: 'Frontend Portfolio',
        description: 'Personal web portfolio',
        technologies: ['React', 'Tailwind'],
      });

      const updated = await PassportService.updateProject(created.id, {
        title: 'Enhanced Portfolio',
        verified: true,
        verifiedBy: 'Self',
      } as any);

      expect(updated.title).toBe('Enhanced Portfolio');
      expect(updated.verified).toBe(false);
      expect(updated.verifiedBy).toBeUndefined();
    });

    it('allows students to delete their own projects', async () => {
      const project = await PassportService.createProject('stu-privacy-test-999', {
        studentId: 'stu-privacy-test-999',
        title: 'Temporary Tool',
        description: 'To be deleted',
        technologies: ['Bash'],
      });

      await PassportService.deleteProject(project.id);
      const remaining = await PassportService.getStudentProjects('stu-privacy-test-999');
      expect(remaining.find((p) => p.id === project.id)).toBeUndefined();
    });
  });

  describe('5. Assessment & Learning Evidence Transparency without Leaking Questions', () => {
    it('includes proctored assessment metadata without question bank or response choices', () => {
      const sanitized = PassportService.sanitizeStudentForPassport(mockStudentWithPII, true, []);

      expect(sanitized.assessmentEvidence).toBeDefined();
      expect(sanitized.assessmentEvidence.length).toBeGreaterThan(0);

      const ev = sanitized.assessmentEvidence[0];
      expect(ev.assessmentTitle).toBe('Full-Stack Engineering Benchmark');
      expect(ev.overallScore).toBe(82);

      // Verify no questions or student answers leak into the public passport
      expect((ev as any).questions).toBeUndefined();
      expect((ev as any).answers).toBeUndefined();
      expect((ev as any).rawResponses).toBeUndefined();
    });

    it('includes learning completions strictly as evidence only', () => {
      const sanitized = PassportService.sanitizeStudentForPassport(mockStudentWithPII, true, []);

      expect(sanitized.learningEvidence).toBeDefined();
      expect(sanitized.learningEvidence.length).toBe(1);
      expect(sanitized.learningEvidence[0].resourceTitle).toBe('Advanced TypeScript Patterns');
      expect(sanitized.learningEvidence[0].provider).toBe('SkillBridge Academic');

      // Must be evidence only—skills are not automatically altered or inflated
      expect(sanitized.skills.find((s) => s.name === 'TypeScript')?.score).toBe(88);
    });
  });
});
