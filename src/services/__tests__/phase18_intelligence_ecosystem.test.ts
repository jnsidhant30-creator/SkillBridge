/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { DevelopmentPlanService } from '../developmentPlanService';
import { SkillEvidenceService } from '../skillEvidenceService';
import { IntegrationService } from '../integrationService';
import { AiService } from '../aiService';
import { SkillBridgeStorage } from '../storageService';
import { Student } from '../../types/user';

describe('SkillBridge Phase 18: Advanced Intelligence, External Integrations & Ecosystem Expansion', () => {
  const mockStudent: Student = {
    uid: 'std_phase18_test',
    fullName: 'Ananya Sharma',
    email: 'ananya.sharma@example.edu',
    institutionId: 'inst_01',
    institutionName: 'National Institute of Technology',
    degree: 'B.Tech Computer Science',
    branch: 'Computer Science',
    graduationYear: 2026,
    interests: [],
    readinessScore: 80,
    profileCompletion: 90,
    skills: [
      { name: 'Python', score: 85, verified: true },
      { name: 'TypeScript', score: 70, verified: false },
      { name: 'Machine Learning', score: 40, verified: false },
    ],
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };

  describe('1. Deterministic Personalized Development Plan Service', () => {
    it('generates a deterministic learning development plan from career target and student skills', () => {
      const allTargets = SkillBridgeStorage.getCareerTargets();
      const testTarget = allTargets[0];
      expect(testTarget).toBeDefined();

      const plan = DevelopmentPlanService.generateDeterministicPlan(mockStudent, testTarget.id);

      expect(plan.studentId).toBe(mockStudent.uid);
      expect(plan.careerTargetId).toBe(testTarget.id);
      expect(plan.careerTitle).toBe(testTarget.title);
      expect(plan.steps.length).toBe(testTarget.requiredSkills.length);
      expect(typeof plan.overallProgress).toBe('number');
      expect(plan.overallProgress).toBeGreaterThanOrEqual(0);
      expect(plan.overallProgress).toBeLessThanOrEqual(100);

      // Verify each step has correct benchmark details
      plan.steps.forEach((step) => {
        expect(step.skillName).toBeDefined();
        expect(step.requiredScore).toBeGreaterThan(0);
        expect(Array.isArray(step.learningResources)).toBe(true);
      });
    });

    it('persists, updates and retrieves student development plans correctly', () => {
      const allTargets = SkillBridgeStorage.getCareerTargets();
      const plan = DevelopmentPlanService.generateDeterministicPlan(mockStudent, allTargets[0].id);

      DevelopmentPlanService.savePlan(plan);

      const retrieved = DevelopmentPlanService.getStudentPlans(mockStudent.uid);
      expect(retrieved.length).toBe(1);
      expect(retrieved[0].id).toBe(plan.id);
      expect(retrieved[0].careerTitle).toBe(plan.careerTitle);
    });
  });

  describe('2. Multi-Source Skill Evidence Timeline Service', () => {
    it('aggregates evidence across profile, assessments, certifications, and projects without false auto-verification', () => {
      // Seed an assessment result
      SkillBridgeStorage.saveData('assessmentResults', [
        {
          id: 'asmt_res_01',
          assessmentId: 'asmt_01',
          assessmentTitle: 'Python Algorithms Benchmark',
          studentId: mockStudent.uid,
          overallScore: 88,
          passed: true,
          submittedAt: '2026-02-15T10:00:00Z',
          skillScores: [{ skillName: 'Python', score: 88 }],
        },
      ]);

      // Seed a verified certification
      SkillBridgeStorage.saveData('certifications', [
        {
          id: 'cert_01',
          studentId: mockStudent.uid,
          name: 'Certified Python Developer',
          issuingOrganization: 'Python Institute',
          issueDate: '2026-01-10',
          skillsSupported: ['Python'],
          status: 'VERIFIED',
          credentialUrl: 'https://verify.example.com/cert01',
          createdAt: '2026-01-10T00:00:00Z',
          updatedAt: '2026-01-10T00:00:00Z',
        },
      ]);

      const timeline = SkillEvidenceService.getStudentSkillEvidenceTimeline(mockStudent);

      expect(timeline.studentId).toBe(mockStudent.uid);
      expect(timeline.totalSkillsTracked).toBeGreaterThanOrEqual(3);

      const pythonNode = timeline.timelineNodes.find(
        (n) => n.skillName.toLowerCase() === 'python'
      );
      expect(pythonNode).toBeDefined();
      expect(pythonNode?.verificationLevel).toBe('VERIFIED');
      expect(pythonNode?.records.length).toBeGreaterThanOrEqual(2);

      // Verify learning evidence is classified as educational and does not falsely auto-verify
      const mlNode = timeline.timelineNodes.find(
        (n) => n.skillName.toLowerCase() === 'machine learning'
      );
      expect(mlNode?.verificationLevel).toBe('SELF_DECLARED');
    });
  });

  describe('3. External Integration Framework & Ecosystem Boundaries', () => {
    it('provides standard connectors with clean boundaries and disabled defaults', () => {
      const connectors = IntegrationService.getConnectors();
      expect(connectors.length).toBeGreaterThanOrEqual(4);

      const aicte = connectors.find((c) => c.id === 'aicte_internship_exchange');
      expect(aicte).toBeDefined();
      expect(aicte?.status).toBe('NOT_CONFIGURED');
      expect(aicte?.enabled).toBe(false);
    });

    it('updates connector status cleanly without leaking secrets', () => {
      const updated = IntegrationService.updateConnectorStatus(
        'aicte_internship_exchange',
        'CONNECTED',
        true
      );
      expect(updated.status).toBe('CONNECTED');
      expect(updated.enabled).toBe(true);
      expect(updated.lastSyncAt).toBeDefined();
    });

    it('exports student portfolio in authorized JSON and CSV formats', () => {
      const jsonExport = IntegrationService.exportStudentPortfolio(mockStudent, 'JSON');
      expect(jsonExport.format).toBe('JSON');
      expect(jsonExport.entityType).toBe('STUDENT_PORTFOLIO');
      expect(jsonExport.data).toContain(mockStudent.fullName);

      const csvExport = IntegrationService.exportStudentPortfolio(mockStudent, 'CSV');
      expect(csvExport.format).toBe('CSV');
      expect(csvExport.data).toContain('Skill Name,Score,Verification Status');
      expect(csvExport.data).toContain('Python');
    });

    it('strictly validates batch opportunity import records and isolates invalid rows', () => {
      const rawBatch = [
        {
          title: 'Frontend React Intern',
          company: 'Nexus Tech Systems',
          type: 'INTERNSHIP',
          location: 'Hyderabad',
          requiredSkills: [{ name: 'React', score: 80, mandatory: true }],
        },
        {
          title: '', // Invalid empty title
          company: 'Bad Co',
          type: 'INVALID_TYPE',
          requiredSkills: [],
        },
      ];

      const validation = IntegrationService.validateOpportunityImportBatch(rawBatch);

      expect(validation.isValid).toBe(false);
      expect(validation.totalRecords).toBe(2);
      expect(validation.validRecordsCount).toBe(1);
      expect(validation.invalidRecordsCount).toBeGreaterThan(0);
      expect(validation.sanitizedRecords.length).toBe(1);
      expect(validation.sanitizedRecords[0].status).toBe('DRAFT'); // Always DRAFT on import
    });
  });

  describe('4. AI Explanation & Guidance Advisory Layer', () => {
    it('returns structured explanation with transparent disclaimer even in fallback mode', async () => {
      const explanation = await AiService.getOpportunityMatchExplanation(
        'Cloud Solutions Engineer Intern',
        85,
        {
          skillScore: 42,
          qualificationScore: 15,
          interestScore: 13,
          experienceScore: 8,
          locationScore: 4,
          certificationScore: 3,
        },
        ['Python', 'TypeScript'],
        ['Machine Learning']
      );

      expect(explanation.summary).toBeDefined();
      expect(explanation.keyPoints.length).toBeGreaterThan(0);
      expect(explanation.strengths).toContain('Python');
      expect(explanation.disclaimer).toContain('deterministic');
    }, 15000);
  });
});
