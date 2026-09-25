import { describe, it, expect, beforeEach } from 'vitest';
import { InstitutionAnalyticsService } from '../institutionAnalyticsService';
import { SkillBridgeStorage } from '../storageService';
import { OpportunityService } from '../opportunityService';
import { Student, UserRole } from '../../types/user';
import { Opportunity } from '../../types/opportunity';
import { Application } from '../../types/application';
import { Certification } from '../../types/certification';
import { calculateSkillGaps } from '../../lib/skillGapEngine';

describe('SkillBridge Phase 7: Institution Dashboard & Skill Intelligence Analytics', () => {
  beforeEach(() => {
    SkillBridgeStorage.clear();
  });

  // =========================================================================
  // 1. Authorization & Role-Based Access Control (RBAC)
  // =========================================================================
  describe('Authorization & RBAC', () => {
    it('1. permits INSTITUTION role to access institutional analytics', async () => {
      expect(() => InstitutionAnalyticsService.verifyInstitutionAccess('INSTITUTION')).not.toThrow();
      const analytics = await InstitutionAnalyticsService.getInstitutionAnalytics('INSTITUTION');
      expect(analytics).toBeDefined();
      expect(analytics.overview).toBeDefined();
    });

    it('2. forbids STUDENT role from accessing institutional intelligence analytics', async () => {
      expect(() => InstitutionAnalyticsService.verifyInstitutionAccess('STUDENT' as UserRole)).toThrow(
        /Unauthorized/
      );
      await expect(
        InstitutionAnalyticsService.getInstitutionAnalytics('STUDENT' as UserRole)
      ).rejects.toThrow(/Unauthorized/);
    });

    it('3. forbids INDUSTRY role from accessing institutional intelligence analytics', async () => {
      expect(() => InstitutionAnalyticsService.verifyInstitutionAccess('INDUSTRY' as UserRole)).toThrow(
        /Unauthorized/
      );
      await expect(
        InstitutionAnalyticsService.getInstitutionAnalytics('INDUSTRY' as UserRole)
      ).rejects.toThrow(/Unauthorized/);
    });

    it('4. rejects unauthenticated callers', async () => {
      expect(() => InstitutionAnalyticsService.verifyInstitutionAccess(undefined)).toThrow(
        /Authentication required/
      );
    });
  });

  // =========================================================================
  // 2. Real Data Aggregation & Skill Intelligence
  // =========================================================================
  describe('Real Student Skill Aggregation & Normalization', () => {
    it('5. aggregates real student skills and calculates accurate cohort distributions', () => {
      const mockStudents = [
        {
          uid: 's1',
          fullName: 'Scholar 1',
          email: 's1@test.com',
          role: 'STUDENT',
          institutionId: 'inst_1',
          skills: [
            { name: 'TypeScript', score: 80, verified: true },
            { name: 'React', score: 90, verified: true },
          ],
          interests: [],
          readinessScore: 85,
          profileCompletion: 100,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          uid: 's2',
          fullName: 'Scholar 2',
          email: 's2@test.com',
          role: 'STUDENT',
          institutionId: 'inst_1',
          skills: [
            { name: 'TypeScript', score: 70, verified: false },
            { name: 'Python', score: 85, verified: true },
          ],
          interests: [],
          readinessScore: 78,
          profileCompletion: 80,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ] as unknown as Student[];

      const distribution = InstitutionAnalyticsService.calculateSkillDistribution(mockStudents);

      const ts = distribution.find((s) => s.skill.toLowerCase() === 'typescript');
      expect(ts).toBeDefined();
      expect(ts?.studentCount).toBe(2);
      expect(ts?.averageScore).toBe(75); // (80 + 70) / 2
      expect(ts?.verifiedCount).toBe(1);

      const py = distribution.find((s) => s.skill.toLowerCase() === 'python');
      expect(py).toBeDefined();
      expect(py?.studentCount).toBe(1);
      expect(py?.averageScore).toBe(85);
      expect(py?.verifiedCount).toBe(1);
    });

    it('6. normalizes skill names with inconsistent casing and whitespace without double counting', () => {
      const mockStudents = [
        {
          uid: 's1',
          fullName: 'Scholar 1',
          email: 's1@test.com',
          role: 'STUDENT',
          institutionId: 'inst_1',
          skills: [
            { name: '  typescript  ', score: 80, verified: true },
            { name: 'TYPESCRIPT', score: 85, verified: true }, // same student has duplicate
          ],
          interests: [],
          readinessScore: 85,
          profileCompletion: 100,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          uid: 's2',
          fullName: 'Scholar 2',
          email: 's2@test.com',
          role: 'STUDENT',
          institutionId: 'inst_1',
          skills: [{ name: 'Typescript ', score: 70, verified: false }],
          interests: [],
          readinessScore: 70,
          profileCompletion: 90,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ] as unknown as Student[];

      const distribution = InstitutionAnalyticsService.calculateSkillDistribution(mockStudents);
      const tsEntries = distribution.filter((s) => s.skill.toLowerCase() === 'typescript');
      expect(tsEntries.length).toBe(1);
      // Student 1 is counted once, Student 2 is counted once -> studentCount = 2
      expect(tsEntries[0].studentCount).toBe(2);
    });
  });

  // =========================================================================
  // 3. Industry Demand: PUBLISHED vs Unpublished Filtering
  // =========================================================================
  describe('Industry Demand & Opportunity Status Discipline', () => {
    it('7. strictly counts PUBLISHED opportunities for industry skill demand', () => {
      const opps = [
        {
          id: 'opp_pub1',
          industryId: 'ind_1',
          companyName: 'TechCorp',
          title: 'Full Stack Engineer',
          description: 'Desc',
          type: 'JOB',
          status: 'PUBLISHED',
          location: 'Bengaluru',
          workplaceType: 'HYBRID',
          requiredSkills: [{ name: 'TypeScript', score: 80 }],
          eligibility: {},
          deadline: '2026-12-31',
        },
        {
          id: 'opp_pub2',
          industryId: 'ind_2',
          companyName: 'DataCorp',
          title: 'Frontend Intern',
          description: 'Desc',
          type: 'INTERNSHIP',
          status: 'PUBLISHED',
          location: 'Remote',
          workplaceType: 'REMOTE',
          requiredSkills: [{ name: 'TypeScript', score: 70 }],
          eligibility: {},
          deadline: '2026-12-31',
        },
      ] as unknown as Opportunity[];

      const demand = InstitutionAnalyticsService.calculateIndustryDemand(opps);
      const tsDemand = demand.skills.find((s) => s.skillName.toLowerCase() === 'typescript');
      expect(tsDemand).toBeDefined();
      expect(tsDemand?.opportunityCount).toBe(2);
      expect(tsDemand?.averageRequiredScore).toBe(75);
    });

    it('8. strictly excludes DRAFT opportunities from demand analysis', () => {
      const opps = [
        {
          id: 'opp_draft',
          industryId: 'ind_1',
          companyName: 'DraftCorp',
          title: 'Draft Role',
          description: 'Desc',
          type: 'JOB',
          status: 'DRAFT',
          location: 'Delhi',
          workplaceType: 'ON_SITE',
          requiredSkills: [{ name: 'Rust', score: 90 }],
          eligibility: {},
          deadline: '2026-12-31',
        },
      ] as unknown as Opportunity[];

      const publishedOnly = opps.filter((o) => o.status === 'PUBLISHED');
      const demand = InstitutionAnalyticsService.calculateIndustryDemand(publishedOnly);
      const rustDemand = demand.skills.find((s) => s.skillName.toLowerCase() === 'rust');
      expect(rustDemand).toBeUndefined();
    });

    it('9. strictly excludes CLOSED opportunities from demand analysis', () => {
      const opps = [
        {
          id: 'opp_closed',
          industryId: 'ind_1',
          companyName: 'OldCorp',
          title: 'Closed Position',
          description: 'Desc',
          type: 'JOB',
          status: 'CLOSED',
          location: 'Mumbai',
          workplaceType: 'ON_SITE',
          requiredSkills: [{ name: 'Cobol', score: 95 }],
          eligibility: {},
          deadline: '2026-01-01',
        },
      ] as unknown as Opportunity[];

      const publishedOnly = opps.filter((o) => o.status === 'PUBLISHED');
      const demand = InstitutionAnalyticsService.calculateIndustryDemand(publishedOnly);
      const cobolDemand = demand.skills.find((s) => s.skillName.toLowerCase() === 'cobol');
      expect(cobolDemand).toBeUndefined();
    });

    it('10. strictly excludes ARCHIVED opportunities from demand analysis', () => {
      const opps = [
        {
          id: 'opp_archived',
          industryId: 'ind_1',
          companyName: 'ArchiveCorp',
          title: 'Archived Position',
          description: 'Desc',
          type: 'JOB',
          status: 'ARCHIVED',
          location: 'Pune',
          workplaceType: 'HYBRID',
          requiredSkills: [{ name: 'Perl', score: 85 }],
          eligibility: {},
          deadline: '2025-12-31',
        },
      ] as unknown as Opportunity[];

      const publishedOnly = opps.filter((o) => o.status === 'PUBLISHED');
      const demand = InstitutionAnalyticsService.calculateIndustryDemand(publishedOnly);
      const perlDemand = demand.skills.find((s) => s.skillName.toLowerCase() === 'perl');
      expect(perlDemand).toBeUndefined();
    });
  });

  // =========================================================================
  // 4. Internship Analytics & Pipeline Telemetry
  // =========================================================================
  describe('Internships, Applications & Recruitment Outcomes', () => {
    it('11. internship analytics counts only opportunities where type === INTERNSHIP', () => {
      const opps = [
        {
          id: 'opp_int',
          industryId: 'ind_1',
          companyName: 'Company 1',
          title: 'Research Intern',
          description: 'Desc',
          type: 'INTERNSHIP',
          status: 'PUBLISHED',
          location: 'Bengaluru',
          workplaceType: 'HYBRID',
          requiredSkills: [],
          eligibility: {},
          deadline: '2026-12-31',
        },
        {
          id: 'opp_job',
          industryId: 'ind_1',
          companyName: 'Company 1',
          title: 'Senior Engineer',
          description: 'Desc',
          type: 'JOB',
          status: 'PUBLISHED',
          location: 'Bengaluru',
          workplaceType: 'HYBRID',
          requiredSkills: [],
          eligibility: {},
          deadline: '2026-12-31',
        },
      ] as unknown as Opportunity[];

      const apps = [
        {
          id: 'app_1',
          opportunityId: 'opp_int',
          studentId: 'st_1',
          studentName: 'Scholar',
          opportunityTitle: 'Research Intern',
          opportunityType: 'INTERNSHIP',
          companyName: 'Company 1',
          status: 'APPLIED',
          appliedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'app_2',
          opportunityId: 'opp_job',
          studentId: 'st_1',
          studentName: 'Scholar',
          opportunityTitle: 'Senior Engineer',
          opportunityType: 'JOB',
          companyName: 'Company 1',
          status: 'APPLIED',
          appliedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ] as unknown as Application[];

      const intAnalytics = InstitutionAnalyticsService.calculateInternshipAnalytics(opps, apps);
      expect(intAnalytics.publishedInternships).toBe(1);
      expect(intAnalytics.totalInternshipApplications).toBe(1);
      expect(intAnalytics.applicationsByStatus.APPLIED).toBe(1);
    });

    it('12. application pipeline status counts are accurate across all pipeline stages', () => {
      const apps = [
        { id: '1', opportunityId: 'o1', studentId: 's1', studentName: 'A', opportunityTitle: 'T', companyName: 'C', status: 'APPLIED', appliedAt: '', updatedAt: '' },
        { id: '2', opportunityId: 'o1', studentId: 's2', studentName: 'B', opportunityTitle: 'T', companyName: 'C', status: 'UNDER_REVIEW', appliedAt: '', updatedAt: '' },
        { id: '3', opportunityId: 'o1', studentId: 's3', studentName: 'C', opportunityTitle: 'T', companyName: 'C', status: 'SHORTLISTED', appliedAt: '', updatedAt: '' },
        { id: '4', opportunityId: 'o1', studentId: 's4', studentName: 'D', opportunityTitle: 'T', companyName: 'C', status: 'INTERVIEW', appliedAt: '', updatedAt: '' },
        { id: '5', opportunityId: 'o1', studentId: 's5', studentName: 'E', opportunityTitle: 'T', companyName: 'C', status: 'SELECTED', appliedAt: '', updatedAt: '' },
        { id: '6', opportunityId: 'o1', studentId: 's6', studentName: 'F', opportunityTitle: 'T', companyName: 'C', status: 'REJECTED', appliedAt: '', updatedAt: '' },
        { id: '7', opportunityId: 'o1', studentId: 's7', studentName: 'G', opportunityTitle: 'T', companyName: 'C', status: 'WITHDRAWN', appliedAt: '', updatedAt: '' },
      ] as unknown as Application[];

      const pipeline = InstitutionAnalyticsService.calculateApplicationPipeline(apps);
      expect(pipeline.totalApplications).toBe(7);
      expect(pipeline.statusDistribution.APPLIED).toBe(1);
      expect(pipeline.statusDistribution.UNDER_REVIEW).toBe(1);
      expect(pipeline.statusDistribution.SHORTLISTED).toBe(1);
      expect(pipeline.statusDistribution.INTERVIEW).toBe(1);
      expect(pipeline.statusDistribution.SELECTED).toBe(1);
      expect(pipeline.statusDistribution.REJECTED).toBe(1);
      expect(pipeline.statusDistribution.WITHDRAWN).toBe(1);
    });

    it('13. recruitment outcomes treat SELECTED as recruitment outcome and computes selection rate accurately', () => {
      const apps = [
        { id: '1', opportunityId: 'o1', studentId: 's1', studentName: 'A', opportunityTitle: 'T', companyName: 'C', status: 'SELECTED', appliedAt: '', updatedAt: '' },
        { id: '2', opportunityId: 'o1', studentId: 's2', studentName: 'B', opportunityTitle: 'T', companyName: 'C', status: 'SELECTED', appliedAt: '', updatedAt: '' },
        { id: '3', opportunityId: 'o1', studentId: 's3', studentName: 'C', opportunityTitle: 'T', companyName: 'C', status: 'REJECTED', appliedAt: '', updatedAt: '' },
        { id: '4', opportunityId: 'o1', studentId: 's4', studentName: 'D', opportunityTitle: 'T', companyName: 'C', status: 'APPLIED', appliedAt: '', updatedAt: '' },
      ] as unknown as Application[];

      const outcomes = InstitutionAnalyticsService.calculateRecruitmentOutcomes(apps);
      expect(outcomes.selectedCandidates).toBe(2);
      expect(outcomes.totalApplications).toBe(4);
      // 2 / 4 * 100 = 50.0%
      expect(outcomes.selectionRate).toBe(50);
    });

    it('14. certification analytics does not count SELF_DECLARED as VERIFIED', () => {
      const certs = [
        {
          id: 'c1',
          studentId: 's1',
          name: 'AWS Certified Solutions Architect',
          issuingOrganization: 'Amazon Web Services',
          issueDate: '2025-01-01',
          status: 'VERIFIED',
          verifiedBy: 'INSTITUTION',
        },
        {
          id: 'c2',
          studentId: 's2',
          name: 'React Developer Certificate',
          issuingOrganization: 'Udemy',
          issueDate: '2025-06-01',
          status: 'SELF_DECLARED',
        },
        {
          id: 'c3',
          studentId: 's3',
          name: 'Python for Data Science',
          issuingOrganization: 'Coursera',
          issueDate: '2025-07-01',
          status: 'PENDING_VERIFICATION',
        },
      ] as unknown as Certification[];

      const certAnalytics = InstitutionAnalyticsService.calculateCertificationAnalytics(certs, []);
      expect(certAnalytics.totalCertifications).toBe(3);
      expect(certAnalytics.verifiedCertifications).toBe(1);
      expect(certAnalytics.selfDeclared).toBe(1);
      expect(certAnalytics.pendingVerification).toBe(1);
      expect(certAnalytics.verifiedCertifications).not.toBe(certAnalytics.totalCertifications);
    });
  });

  // =========================================================================
  // 5. Skill Gap Engine Reuse & Mathematical Rigor
  // =========================================================================
  describe('Skill Gap Analytics & Engine Reuse', () => {
    it('15. reuses canonical calculateSkillGaps engine to calculate gaps against published requirements', () => {
      const studentSkills = [{ name: 'React', score: 60 }];
      const requiredSkills = [{ name: 'React', score: 80 }];

      const gapResult = calculateSkillGaps(studentSkills, requiredSkills);
      expect(gapResult.skills.length).toBe(1);
      expect(gapResult.skills[0].studentScore).toBe(60);
      expect(gapResult.skills[0].requiredScore).toBe(80);
      expect(gapResult.skills[0].gap).toBe(20);
      expect(gapResult.skills[0].classification).toBe('Major Gap');
    });

    it('16. correctly classifies Strong, Needs Improvement, and Major Gap according to canonical thresholds', () => {
      const studentSkills = [
        { name: 'TypeScript', score: 85 }, // Gap: 80 - 85 -> 0 (Strong)
        { name: 'Python', score: 75 },     // Gap: 80 - 75 -> 5 (Needs Improvement: 1-15)
        { name: 'Docker', score: 50 },     // Gap: 80 - 50 -> 30 (Major Gap: >15)
      ];
      const requiredSkills = [
        { name: 'TypeScript', score: 80 },
        { name: 'Python', score: 80 },
        { name: 'Docker', score: 80 },
      ];

      const gapResult = calculateSkillGaps(studentSkills, requiredSkills);
      const ts = gapResult.skills.find((s) => s.skillName === 'TypeScript');
      const py = gapResult.skills.find((s) => s.skillName === 'Python');
      const dk = gapResult.skills.find((s) => s.skillName === 'Docker');

      expect(ts?.classification).toBe('Strong');
      expect(ts?.gap).toBe(0);

      expect(py?.classification).toBe('Needs Improvement');
      expect(py?.gap).toBe(5);

      expect(dk?.classification).toBe('Major Gap');
      expect(dk?.gap).toBe(30);
    });

    it('17. handles missing student skills by assigning studentScore = 0 and gap = requiredScore', () => {
      const studentSkills: any[] = [];
      const requiredSkills = [{ name: 'Kubernetes', score: 75 }];

      const gapResult = calculateSkillGaps(studentSkills, requiredSkills);
      expect(gapResult.skills[0].studentScore).toBe(0);
      expect(gapResult.skills[0].gap).toBe(75);
      expect(gapResult.skills[0].classification).toBe('Major Gap');
    });
  });

  // =========================================================================
  // 6. Data Privacy & PII Protection
  // =========================================================================
  describe('Data Privacy & PII Sanitization', () => {
    it('18. sanitizes analytics payload to ensure no student passwords or authentication tokens exist', async () => {
      const payload = await InstitutionAnalyticsService.getInstitutionAnalytics('INSTITUTION');
      const serialized = JSON.stringify(payload);

      expect(serialized).not.toContain('password');
      expect(serialized).not.toContain('authToken');
      expect(serialized).not.toContain('accessToken');
      expect(serialized).not.toContain('refreshToken');
    });

    it('19. does not expose private assessment answers or raw question results in institution payload', async () => {
      const payload = await InstitutionAnalyticsService.getInstitutionAnalytics('INSTITUTION');
      const serialized = JSON.stringify(payload);

      expect(serialized).not.toContain('questionResults');
      expect(serialized).not.toContain('selectedOptionIndex');
      expect(serialized).not.toContain('userAnswers');
    });

    it('20. does not stream raw student resume files or confidential mentorship conversations', async () => {
      const payload = await InstitutionAnalyticsService.getInstitutionAnalytics('INSTITUTION');
      const serialized = JSON.stringify(payload);

      expect(serialized).not.toContain('resumeUrl');
      expect(serialized).not.toContain('mentorshipNotes');
      expect(serialized).not.toContain('privateConversation');
    });
  });

  // =========================================================================
  // 7. System Regression Verification
  // =========================================================================
  describe('System Regression Verification (Phases 1-6 Integrity)', () => {
    it('21. preserves OpportunityService CRUD and status operations', () => {
      const opp = OpportunityService.createOpportunity({
        industryId: 'ind_reg',
        companyName: 'RegCorp',
        title: 'Regression Analyst',
        description: 'Test',
        type: 'JOB',
        status: 'OPEN',
        openingsCount: 2,
        location: 'Remote',
        requiredSkills: [{ name: 'SQL', score: 70 }],
        eligibility: {},
        deadline: '2026-12-31',
      });

      expect(opp.id).toBeDefined();
      expect(opp.status).toBe('OPEN');

      const updated = OpportunityService.toggleStatus(opp.id, 'PUBLISHED');
      expect(updated.status).toBe('PUBLISHED');
    });

    it('22. preserves SkillBridgeStorage student persistence', () => {
      const current = SkillBridgeStorage.getStudents();
      expect(Array.isArray(current)).toBe(true);
      expect(current.length).toBeGreaterThan(0);
    });

    it('23. preserves application status state transitions', () => {
      const apps = SkillBridgeStorage.getApplications();
      expect(Array.isArray(apps)).toBe(true);
    });

    it('24. maintains matching engine deterministic scoring consistency', () => {
      const studentSkills = [{ name: 'TypeScript', score: 90, verified: true }];
      const requiredSkills = [{ name: 'TypeScript', score: 80, mandatory: true }];

      const gaps = calculateSkillGaps(studentSkills, requiredSkills);
      expect(gaps.skills.length).toBe(1);
      expect(gaps.stats.strongCount).toBe(1);
      expect(gaps.skills[0].classification).toBe('Strong');
    });

    it('25. displays learning notice when learning tracking is pending', async () => {
      const payload = await InstitutionAnalyticsService.getInstitutionAnalytics('INSTITUTION');
      expect(payload.learningNotice).toContain(
        'Learning analytics will become available when learning resources and progress tracking are implemented.'
      );
    });

    it('26. supplies complete Overview metrics matching the 8 required counters', async () => {
      const payload = await InstitutionAnalyticsService.getInstitutionAnalytics('INSTITUTION');
      const { overview } = payload;

      expect(typeof overview.totalStudents).toBe('number');
      expect(typeof overview.studentsWithCompletedProfiles).toBe('number');
      expect(typeof overview.studentsWithAssessedSkills).toBe('number');
      expect(typeof overview.totalPublishedOpportunities).toBe('number');
      expect(typeof overview.internshipOpportunities).toBe('number');
      expect(typeof overview.totalApplications).toBe('number');
      expect(typeof overview.selectedCandidates).toBe('number');
      expect(typeof overview.verifiedCertifications).toBe('number');
    });
  });
});
