import { describe, expect, it, beforeEach, beforeAll } from 'vitest';
import { ApplicationService } from '../applicationService';
import { OpportunityService } from '../opportunityService';
import { SkillBridgeStorage } from '../storageService';
import { Opportunity } from '../../types/opportunity';
import { Student } from '../../types/user';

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

describe('Phase 5: Student Application Foundation Test Suite', () => {
  beforeAll(() => {
    if (typeof globalThis.localStorage === 'undefined' || !globalThis.localStorage.setItem) {
      globalThis.localStorage = new LocalStorageMock() as any;
    }
  });

  const testStudent1: Student = {
    uid: 'student-rohit-001',
    fullName: 'Rohit Sharma',
    email: 'rohit.sharma@example.edu',
    degree: 'B.Tech',
    branch: 'Computer Science',
    location: 'Bangalore',
    readinessScore: 84,
    skills: [
      { name: 'TypeScript', score: 85, verified: true },
      { name: 'React', score: 80, verified: true },
      { name: 'Cloud Infrastructure', score: 75, verified: true },
    ],
    interests: ['Cloud Engineering', 'Full Stack Development'],
    experience: [
      {
        role: 'Intern',
        company: 'Cloud Corp',
        duration: '1 year',
        description: 'Assisted in cloud systems engineering',
        verified: true,
      },
    ],
    profileCompletion: 95,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    certifications: [
      {
        id: 'cert-aws-01',
        studentId: 'student-rohit-001',
        name: 'AWS Cloud Practitioner',
        issuingOrganization: 'Amazon Web Services',
        status: 'VERIFIED',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  };

  const testStudent2: Student = {
    uid: 'student-ananya-002',
    fullName: 'Ananya Verma',
    email: 'ananya.verma@example.edu',
    degree: 'B.Tech',
    branch: 'Information Technology',
    location: 'Delhi',
    readinessScore: 90,
    skills: [
      { name: 'Python', score: 90, verified: true },
      { name: 'Data Structures', score: 88, verified: true },
    ],
    interests: ['Machine Learning', 'Data Science'],
    experience: [
      {
        role: 'Data Intern',
        company: 'AI Solutions',
        duration: '1 year',
        description: 'Engineered data pipelines',
        verified: true,
      },
    ],
    profileCompletion: 90,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    certifications: [
      {
        id: 'cert-dl-02',
        studentId: 'student-ananya-002',
        name: 'Deep Learning Specialization',
        issuingOrganization: 'DeepLearning.AI',
        status: 'VERIFIED',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  };

  const testOpportunity1: Opportunity = {
    id: 'opp-enterprise-001',
    industryId: 'company-techcorp-100',
    companyName: 'TechCorp Innovations',
    title: 'Cloud Systems Intern',
    description: 'Build high-throughput scalable microservices in TypeScript.',
    type: 'INTERNSHIP',
    location: 'Bangalore',
    workplaceType: 'HYBRID',
    requiredSkills: [
      { name: 'TypeScript', score: 80 },
      { name: 'React', score: 70 },
    ],
    eligibility: {
      minDegree: 'B.Tech',
      branches: ['Computer Science', 'Information Technology'],
      minExperienceYears: 0,
      requiredCertifications: ['AWS Cloud Practitioner'],
    },
    preferredInterests: ['Cloud Engineering'],
    deadline: '2026-12-31',
    applicationDeadline: '2026-12-31',
    status: 'PUBLISHED',
    openingsCount: 3,
    appliedCount: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  const testOpportunity2: Opportunity = {
    id: 'opp-companya-002',
    industryId: 'company-nexus-200',
    companyName: 'Nexus Global',
    title: 'Backend Systems Engineer',
    description: 'Design distributed storage nodes.',
    type: 'JOB',
    location: 'Hyderabad',
    workplaceType: 'REMOTE',
    requiredSkills: [{ name: 'Python', score: 85 }],
    eligibility: {
      minDegree: 'B.Tech',
      branches: ['Information Technology'],
      minExperienceYears: 1,
    },
    deadline: '2026-11-30',
    applicationDeadline: '2026-11-30',
    status: 'PUBLISHED',
    openingsCount: 2,
    appliedCount: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };

  beforeEach(() => {
    localStorage.clear();
    SkillBridgeStorage.setActiveRole('STUDENT');
    localStorage.setItem('skillbridge_applications', JSON.stringify([]));
    SkillBridgeStorage.saveOpportunity(testOpportunity1);
    SkillBridgeStorage.saveOpportunity(testOpportunity2);
  });

  // 1. Application creation succeeds for eligible student
  it('1. Application creation succeeds for eligible student', async () => {
    const app = await ApplicationService.createApplication(testStudent1, testOpportunity1, {
      coverLetter: 'I have extensive experience with TypeScript and cloud patterns.',
    });

    expect(app).toBeDefined();
    expect(app.id).toBe(`${testStudent1.uid}_${testOpportunity1.id}`);
    expect(app.studentId).toBe(testStudent1.uid);
    expect(app.opportunityId).toBe(testOpportunity1.id);
    expect(app.industryId).toBe(testOpportunity1.industryId);
    expect(app.status).toBe('APPLIED');
    expect(app.coverLetter).toContain('TypeScript');
  });

  // 2. Duplicate application fails (same student + opportunity)
  it('2. Duplicate application fails (same student + opportunity)', async () => {
    await ApplicationService.createApplication(testStudent1, testOpportunity1);

    await expect(
      ApplicationService.createApplication(testStudent1, testOpportunity1)
    ).rejects.toThrow(/already applied/i);
  });

  // 3. Initial application status is strictly APPLIED
  it('3. Initial application status is strictly APPLIED', async () => {
    const app = await ApplicationService.createApplication(testStudent1, testOpportunity1);
    expect(app.status).toBe('APPLIED');

    const retrieved = ApplicationService.getApplicationById(app.id);
    expect(retrieved?.status).toBe('APPLIED');
  });

  // 4. Client-supplied status other than APPLIED is rejected/ignored
  it('4. Client-supplied status other than APPLIED is rejected/ignored', async () => {
    await expect(
      ApplicationService.createApplication(testStudent1, testOpportunity1, {
        status: 'SELECTED',
      } as any)
    ).rejects.toThrow(/Client-supplied status other than APPLIED is rejected/i);

    await expect(
      ApplicationService.createApplication(testStudent1, testOpportunity1, {
        status: 'SHORTLISTED',
      } as any)
    ).rejects.toThrow(/Client-supplied status other than APPLIED is rejected/i);
  });

  // 5. Closed/Draft opportunity rejects application
  it('5. Closed/Draft opportunity rejects application', async () => {
    const draftOpp: Opportunity = {
      ...testOpportunity1,
      id: 'opp-draft-003',
      status: 'DRAFT',
    };
    SkillBridgeStorage.saveOpportunity(draftOpp);

    await expect(
      ApplicationService.createApplication(testStudent1, draftOpp)
    ).rejects.toThrow(/Opportunity must be PUBLISHED/i);

    const closedOpp: Opportunity = {
      ...testOpportunity1,
      id: 'opp-closed-004',
      status: 'CLOSED',
    };
    SkillBridgeStorage.saveOpportunity(closedOpp);

    await expect(
      ApplicationService.createApplication(testStudent1, closedOpp)
    ).rejects.toThrow(/Opportunity must be PUBLISHED/i);
  });

  // 6. Expired deadline rejects application
  it('6. Expired deadline rejects application', async () => {
    const expiredOpp: Opportunity = {
      ...testOpportunity1,
      id: 'opp-expired-005',
      status: 'PUBLISHED',
      deadline: '2020-01-01',
      applicationDeadline: '2020-01-01',
    };
    SkillBridgeStorage.saveOpportunity(expiredOpp);

    await expect(
      ApplicationService.createApplication(testStudent1, expiredOpp)
    ).rejects.toThrow(/deadline.*passed/i);
  });

  // 7. Non-student user cannot apply
  it('7. Non-student user cannot apply', async () => {
    SkillBridgeStorage.setActiveRole('INDUSTRY');
    await expect(
      ApplicationService.createApplication(testStudent1, testOpportunity1)
    ).rejects.toThrow(/Only students can apply/i);

    SkillBridgeStorage.setActiveRole('INSTITUTION');
    await expect(
      ApplicationService.createApplication(testStudent1, testOpportunity1)
    ).rejects.toThrow(/Only students can apply/i);
  });

  // 8. Unauthenticated user cannot apply
  it('8. Unauthenticated user cannot apply', async () => {
    const unauthUser = { ...testStudent1, uid: '' };
    await expect(
      ApplicationService.createApplication(unauthUser as any, testOpportunity1)
    ).rejects.toThrow(/Unauthenticated users cannot apply/i);
  });

  // 9. Student can read their own applications
  it('9. Student can read their own applications', async () => {
    const app = await ApplicationService.createApplication(testStudent1, testOpportunity1);
    const myApps = ApplicationService.getMyApplications(testStudent1.uid);

    expect(myApps.length).toBe(1);
    expect(myApps[0].id).toBe(app.id);
    expect(myApps[0].studentId).toBe(testStudent1.uid);
  });

  // 10. Student cannot read another student’s application
  it('10. Student cannot read another student’s application', async () => {
    const app1 = await ApplicationService.createApplication(testStudent1, testOpportunity1);

    // Student 1 accessing their own app succeeds
    const allowed = ApplicationService.getApplicationById(app1.id, testStudent1.uid);
    expect(allowed).toBeDefined();

    // Student 2 attempting to access Student 1's app is rejected
    expect(() => {
      ApplicationService.getApplicationById(app1.id, testStudent2.uid);
    }).toThrow(/Access denied: You may only view your own applications/i);
  });

  // 11. Industry partner can read applications for their opportunity
  it('11. Industry partner can read applications for their opportunity', async () => {
    await ApplicationService.createApplication(testStudent1, testOpportunity1);

    const indApps = ApplicationService.getIndustryApplications(
      testOpportunity1.industryId,
      testOpportunity1.id
    );

    expect(indApps.length).toBe(1);
    expect(indApps[0].industryId).toBe(testOpportunity1.industryId);
  });

  // 12. Industry partner cannot read applications for another company’s opportunity
  it('12. Industry partner cannot read applications for another company’s opportunity', async () => {
    await ApplicationService.createApplication(testStudent1, testOpportunity1);

    // Company Nexus (industryId: company-nexus-200) attempts to access TechCorp's opportunity
    expect(() => {
      ApplicationService.getIndustryApplications(
        'company-nexus-200',
        testOpportunity1.id
      );
    }).toThrow(/Permission denied: Industry partners cannot view applications for another company’s opportunity/i);
  });

  // 13. Student cannot change application status to SHORTLISTED
  it('13. Student cannot change application status to SHORTLISTED', async () => {
    const app = await ApplicationService.createApplication(testStudent1, testOpportunity1);

    expect(() => {
      ApplicationService.updateStatus(app.id, 'SHORTLISTED', 'Trying to self-shortlist', 'STUDENT');
    }).toThrow(/Permission denied: Students cannot change application status to SHORTLISTED/i);
  });

  // 14. Student cannot change application status to ACCEPTED
  it('14. Student cannot change application status to ACCEPTED', async () => {
    const app = await ApplicationService.createApplication(testStudent1, testOpportunity1);

    expect(() => {
      ApplicationService.updateStatus(app.id, 'SELECTED', 'Trying to self-select', 'STUDENT');
    }).toThrow(/Permission denied: Students cannot change application status to SELECTED/i);
  });

  // 15. Student can withdraw application if status is APPLIED
  it('15. Student can withdraw application if status is APPLIED', async () => {
    const app = await ApplicationService.createApplication(testStudent1, testOpportunity1);
    expect(app.status).toBe('APPLIED');

    const withdrawn = await ApplicationService.withdrawApplication(app.id, testStudent1.uid);
    expect(withdrawn.status).toBe('WITHDRAWN');
  });

  // 16. Student cannot withdraw application if status is SHORTLISTED/ACCEPTED/REJECTED
  it('16. Student cannot withdraw application if status is SHORTLISTED/ACCEPTED/REJECTED', async () => {
    const app = await ApplicationService.createApplication(testStudent1, testOpportunity1);

    // Recruiter shortlists the application
    ApplicationService.updateStatus(app.id, 'SHORTLISTED', 'Qualified candidate', 'INDUSTRY');

    await expect(
      ApplicationService.withdrawApplication(app.id, testStudent1.uid)
    ).rejects.toThrow(/Only applications with status "APPLIED" can be withdrawn/i);

    // Recruiter selects the candidate
    ApplicationService.updateStatus(app.id, 'SELECTED', 'Hired', 'INDUSTRY');
    await expect(
      ApplicationService.withdrawApplication(app.id, testStudent1.uid)
    ).rejects.toThrow(/Only applications with status "APPLIED" can be withdrawn/i);

    // Recruiter rejects the candidate
    ApplicationService.updateStatus(app.id, 'REJECTED', 'Position closed', 'INDUSTRY');
    await expect(
      ApplicationService.withdrawApplication(app.id, testStudent1.uid)
    ).rejects.toThrow(/Only applications with status "APPLIED" can be withdrawn/i);
  });

  // 17. Withdrawal transitions status to WITHDRAWN
  it('17. Withdrawal transitions status to WITHDRAWN', async () => {
    const app = await ApplicationService.createApplication(testStudent1, testOpportunity1);
    const withdrawnApp = await ApplicationService.withdrawApplication(app.id, testStudent1.uid);

    expect(withdrawnApp.status).toBe('WITHDRAWN');
    const fetched = ApplicationService.getApplicationById(app.id);
    expect(fetched?.status).toBe('WITHDRAWN');
  });

  // 18. Immutable fields cannot be modified on update
  it('18. Immutable fields cannot be modified on update', async () => {
    const app = await ApplicationService.createApplication(testStudent1, testOpportunity1);

    expect(() => {
      ApplicationService.updateApplication(app.id, {
        studentId: 'student-malicious-999',
      });
    }).toThrow(/Immutable field error: studentId cannot be modified/i);

    expect(() => {
      ApplicationService.updateApplication(app.id, {
        opportunityId: 'opp-different-999',
      });
    }).toThrow(/Immutable field error: opportunityId cannot be modified/i);

    expect(() => {
      ApplicationService.updateApplication(app.id, {
        industryId: 'company-fake-999',
      });
    }).toThrow(/Immutable field error: industryId cannot be modified/i);
  });

  // 19. Deterministic match score is saved with application
  it('19. Deterministic match score is saved with application', async () => {
    const app = await ApplicationService.createApplication(testStudent1, testOpportunity1);

    expect(typeof app.matchScore).toBe('number');
    expect(app.matchScore).toBeGreaterThan(0);
    expect(app.matchBreakdown).toBeDefined();
    expect(app.matchBreakdown.skillScore).toBeDefined();
    expect(app.matchBreakdown.qualificationScore).toBeDefined();
    expect(app.matchBreakdown.interestScore).toBeDefined();
    expect(app.matchBreakdown.experienceScore).toBeDefined();
    expect(app.matchBreakdown.locationScore).toBeDefined();
    expect(app.matchBreakdown.certificationScore).toBeDefined();

    // Verify weights sum up to overall score (50/15/15/10/5/5)
    const sum =
      app.matchBreakdown.skillScore +
      app.matchBreakdown.qualificationScore +
      app.matchBreakdown.interestScore +
      app.matchBreakdown.experienceScore +
      app.matchBreakdown.locationScore +
      app.matchBreakdown.certificationScore;
    expect(Math.abs(sum - app.matchScore)).toBeLessThanOrEqual(0.1);
  });

  // 20. Audit log / status history records application creation
  it('20. Audit log / status history records application creation', async () => {
    const app = await ApplicationService.createApplication(testStudent1, testOpportunity1);

    expect(app.statusHistory).toBeDefined();
    expect(app.statusHistory?.length).toBe(1);
    expect(app.statusHistory?.[0].status).toBe('APPLIED');
    expect(app.statusHistory?.[0].changedBy).toBe(testStudent1.uid);

    // Upon withdrawal, audit log appends the WITHDRAWN transition
    const withdrawn = await ApplicationService.withdrawApplication(app.id, testStudent1.uid);
    expect(withdrawn.statusHistory?.length).toBe(2);
    expect(withdrawn.statusHistory?.[1].status).toBe('WITHDRAWN');
    expect(withdrawn.statusHistory?.[1].changedBy).toBe(testStudent1.uid);
  });
});
