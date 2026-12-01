import { describe, expect, it, beforeEach, beforeAll } from 'vitest';
import { calculateMatchScore } from '../../lib/matchingEngine';
import { MatchingService } from '../matchingService';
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

describe('Phase 4: Deterministic Opportunity Matching Integration', () => {
 beforeAll(() => {
 if (typeof globalThis.localStorage === 'undefined' || !globalThis.localStorage.setItem) {
 globalThis.localStorage = new LocalStorageMock() as any;
 }
 });
 const baseOpportunity: Opportunity = {
 id: 'opp-cloud-eng',
 industryId: 'ind-google',
 companyName: 'Google Cloud Labs',
 title: 'Cloud Systems Associate',
 description: 'Build enterprise infrastructure with scalable services',
 type: 'INTERNSHIP',
 location: 'Bangalore',
 workplaceType: 'HYBRID',
 requiredSkills: [
 { name: 'Java', score: 80 },
 { name: 'Kubernetes', score: 70 },
 ],
 eligibility: {
 minDegree: 'B.Tech',
 branches: ['Computer Science', 'Information Technology'],
 minExperienceYears: 1,
 requiredCertifications: ['Google Cloud Associate Cloud Engineer'],
 },
 preferredInterests: ['Cloud Computing', 'Distributed Systems'],
 deadline: '2026-12-31',
 status: 'PUBLISHED',
 openingsCount: 5,
 appliedCount: 10,
 createdAt: '2026-01-01',
 updatedAt: '2026-01-01',
 };

 const baseStudent: Student = {
 uid: 'stu-alex-101',
 fullName: 'Alex Morgan',
 email: 'alex.morgan@univ.edu',
 degree: 'B.Tech',
 branch: 'Computer Science',
 location: 'Bangalore',
 interests: ['Cloud Computing', 'Networking'],
 skills: [
 { name: 'Java', score: 85 },
 { name: 'Kubernetes', score: 75 },
 ],
 experience: [
 {
 role: 'DevOps Intern',
 company: 'ScaleCo',
 duration: '1 Year',
 description: 'Managed Kubernetes clusters',
 },
 ],
 certifications: [
 {
 id: 'cert-gcp-001',
 studentId: 'stu-alex-101',
 name: 'Google Cloud Associate Cloud Engineer',
 issuingOrganization: 'Google Cloud',
 issueDate: '2025-06-01',
 status: 'VERIFIED',
 createdAt: '2025-06-01',
 updatedAt: '2025-06-01',
 },
 ],
 readinessScore: 90,
 profileCompletion: 95,
 createdAt: '2026-01-01',
 updatedAt: '2026-01-01',
 };

 beforeEach(() => {
 SkillBridgeStorage.clear();
 // Seed student and opportunity
 SkillBridgeStorage.saveStudent(baseStudent);
 SkillBridgeStorage.setCurrentStudentId(baseStudent.uid);
 SkillBridgeStorage.saveOpportunity(baseOpportunity);
 SkillBridgeStorage.setActiveRole('STUDENT');
 });

 // ====================================================
 // 1. DETERMINISTIC FORMULA WEIGHTING (50/15/15/10/5/5)
 // ====================================================
 it('strictly validates component score ceilings: Skill=50, Qual=15, Int=15, Exp=10, Loc=5, Cert=5', () => {
 const result = calculateMatchScore(baseStudent, baseOpportunity);

 expect(result.breakdown.skillScore).toBeLessThanOrEqual(50);
 expect(result.breakdown.qualificationScore).toBeLessThanOrEqual(15);
 expect(result.breakdown.interestScore).toBeLessThanOrEqual(15);
 expect(result.breakdown.experienceScore).toBeLessThanOrEqual(10);
 expect(result.breakdown.locationScore).toBeLessThanOrEqual(5);
 expect(result.breakdown.certificationScore).toBeLessThanOrEqual(5);
 expect(result.overallScore).toBeLessThanOrEqual(100);
 });

 // ====================================================
 // 2. PERFECT MATCH SCENARIO (Expected: 100.00)
 // ====================================================
 it('Scenario 1: Perfect Match Student achieves exactly 100.00', () => {
 const result = calculateMatchScore(baseStudent, baseOpportunity);

 expect(result.breakdown.skillScore).toBe(50.00);
 expect(result.breakdown.qualificationScore).toBe(15.00);
 expect(result.breakdown.interestScore).toBe(15.00);
 expect(result.breakdown.experienceScore).toBe(10.00);
 expect(result.breakdown.locationScore).toBe(5.00);
 expect(result.breakdown.certificationScore).toBe(5.00);
 expect(result.overallScore).toBe(100.00);
 });

 // ====================================================
 // 3. ZERO TECHNICAL MATCH SCENARIO (Expected: 50.00)
 // ====================================================
 it('Scenario 2: Zero Technical Match Student achieves exactly 50.00', () => {
 const zeroSkillStudent: Student = {
 ...baseStudent,
 skills: [], // No matching skills
 };

 const result = calculateMatchScore(zeroSkillStudent, baseOpportunity);

 expect(result.breakdown.skillScore).toBe(0.00);
 expect(result.breakdown.qualificationScore).toBe(15.00);
 expect(result.breakdown.interestScore).toBe(15.00);
 expect(result.breakdown.experienceScore).toBe(10.00);
 expect(result.breakdown.locationScore).toBe(5.00);
 expect(result.breakdown.certificationScore).toBe(5.00);
 expect(result.overallScore).toBe(50.00);
 });

 // ====================================================
 // 4. UNVERIFIED CERTIFICATION SCENARIO (Expected: Cert=0)
 // ====================================================
 it('Scenario 3: Unverified Certification (SELF_DECLARED) yields certification score of 0', () => {
 const selfDeclaredStudent: Student = {
 ...baseStudent,
 certifications: [
 {
 id: 'cert-unverified-1',
 studentId: 'stu-alex-101',
 name: 'Google Cloud Associate Cloud Engineer',
 issuingOrganization: 'Google Cloud',
 issueDate: '2025-06-01',
 status: 'SELF_DECLARED', // Not verified!
 createdAt: '2025-06-01',
 updatedAt: '2025-06-01',
 },
 ],
 };

 const result = calculateMatchScore(selfDeclaredStudent, baseOpportunity);

 expect(result.breakdown.certificationScore).toBe(0.00);
 expect(result.overallScore).toBe(95.00); // 100 - 5 = 95
 });

 // ====================================================
 // 5. MISSING QUALIFICATION BEHAVIOR
 // ====================================================
 it('awards 0 points for qualification when degree/branch mismatches', () => {
 const mismatchedStudent: Student = {
 ...baseStudent,
 degree: 'B.Com', // Not B.Tech
 branch: 'Accounting',
 };

 const result = calculateMatchScore(mismatchedStudent, baseOpportunity);

 expect(result.breakdown.qualificationScore).toBe(0.00);
 expect(result.overallScore).toBe(85.00); // 100 - 15 = 85
 });

 // ====================================================
 // 6. LOCATION MATCHING: REMOTE VS IN-PERSON
 // ====================================================
 it('awards 5 points for REMOTE opportunities regardless of student location', () => {
 const remoteOpp: Opportunity = {
 ...baseOpportunity,
 workplaceType: 'REMOTE',
 location: 'Remote, Worldwide',
 };

 const distantStudent: Student = {
 ...baseStudent,
 location: 'Tokyo, Japan',
 };

 const result = calculateMatchScore(distantStudent, remoteOpp);
 expect(result.breakdown.locationScore).toBe(5.00);
 });

 it('awards 0 points when on-site location mismatches student location', () => {
 const onSiteOpp: Opportunity = {
 ...baseOpportunity,
 workplaceType: 'ON_SITE',
 location: 'Mumbai',
 };

 const distantStudent: Student = {
 ...baseStudent,
 location: 'Delhi',
 };

 const result = calculateMatchScore(distantStudent, onSiteOpp);
 expect(result.breakdown.locationScore).toBe(0.00);
 });

 // ====================================================
 // 7. ROUNDING TO 2 DECIMAL PLACES
 // ====================================================
 it('correctly rounds partial skill fulfillment and overall scores to 2 decimal places', () => {
 const partialStudent: Student = {
 ...baseStudent,
 skills: [
 { name: 'Java', score: 53 }, // 53 / 80 = 0.6625
 { name: 'Kubernetes', score: 41 }, // 41 / 70 = 0.585714...
 ],
 };

 const result = calculateMatchScore(partialStudent, baseOpportunity);

 // Sum of ratios = 0.6625 + 0.5857142857 = 1.2482142857
 // Avg ratio = 1.2482142857 / 2 = 0.6241071428
 // Skill score = 0.6241071428 * 50 = 31.205357... -> 31.21
 expect(result.breakdown.skillScore).toBe(31.21);
 expect(result.overallScore).toBe(81.21); // 31.21 + 15 + 15 + 10 + 5 + 5 = 81.21
 expect(result.overallScore.toString()).toMatch(/^\d+(\.\d{1,2})?$/);
 });

 // ====================================================
 // 7b. UNASSESSED VS ASSESSED ZERO SCORE
 // ====================================================
 it('distinguishes between completely missing (unassessed) skills and assessed zero scores', () => {
 const unassessedStudent: Student = {
 ...baseStudent,
 skills: [
 { name: 'Java', score: 80 }
 // Kubernetes is completely missing
 ],
 };

 const assessedZeroStudent: Student = {
 ...baseStudent,
 skills: [
 { name: 'Java', score: 80 },
 { name: 'Kubernetes', score: 0 } // Assessed, but scored 0
 ],
 };

 const res1 = calculateMatchScore(unassessedStudent, baseOpportunity);
 const res2 = calculateMatchScore(assessedZeroStudent, baseOpportunity);

 // Both yield same technical skill score because 0 and missing both act as 0
 expect(res1.breakdown.skillScore).toBe(res2.breakdown.skillScore);

 // But isAssessed distinguishes them
 const k8sUnassessed = res1.skillBreakdown.find(s => s.name === 'Kubernetes');
 expect(k8sUnassessed?.isAssessed).toBe(false);
 expect(k8sUnassessed?.studentScore).toBe(0);

 const k8sAssessed = res2.skillBreakdown.find(s => s.name === 'Kubernetes');
 expect(k8sAssessed?.isAssessed).toBe(true);
 expect(k8sAssessed?.studentScore).toBe(0);
 });

 // ====================================================
 // 8. SERVICE: REJECTION OF UNPUBLISHED OPPORTUNITIES
 // ====================================================
 it('Scenario 4: Rejects matching attempt against CLOSED or DRAFT opportunities', async () => {
 const closedOpp: Opportunity = {
 ...baseOpportunity,
 id: 'opp-closed-99',
 status: 'CLOSED',
 };
 SkillBridgeStorage.saveOpportunity(closedOpp);

 await expect(
 MatchingService.calculateOpportunityMatch('opp-closed-99')
 ).rejects.toThrow(/Cannot calculate match for an unpublished/);

 const draftOpp: Opportunity = {
 ...baseOpportunity,
 id: 'opp-draft-99',
 status: 'DRAFT',
 };
 SkillBridgeStorage.saveOpportunity(draftOpp);

 await expect(
 MatchingService.calculateOpportunityMatch('opp-draft-99')
 ).rejects.toThrow(/Cannot calculate match for an unpublished/);
 });

 // ====================================================
 // 9. SERVICE: REJECTION OF CROSS-STUDENT / NON-STUDENT
 // ====================================================
 it('Scenario 5: Rejects non-student role callers with permission denied', async () => {
 SkillBridgeStorage.setActiveRole('INDUSTRY');

 await expect(
 MatchingService.calculateOpportunityMatch(baseOpportunity.id)
 ).rejects.toThrow(/Permission denied: Only students can calculate opportunity matches/);
 });

 // ====================================================
 // 10. SKILL GAP ENGINE INTEGRATION & DIAGNOSTICS
 // ====================================================
 it('integrates skill gaps and diagnostic status using skillGapEngine', () => {
 const studentWithGap: Student = {
 ...baseStudent,
 skills: [
 { name: 'Java', score: 85 }, // Meets requirement (Strong)
 { name: 'Kubernetes', score: 30 }, // Gap = 40 (Major Gap)
 ],
 };

 const result = calculateMatchScore(studentWithGap, baseOpportunity);

 expect(result.strengths).toContain('Java');
 expect(result.gaps).toContain('Kubernetes');
 expect(result.skillGaps?.skills.find((s) => s.skillName === 'Kubernetes')?.classification).toBe('Major Gap');
 expect(result.skillGaps?.skills.find((s) => s.skillName === 'Java')?.classification).toBe('Strong');
 expect(result.explanation).toContain('Java');
 expect(result.explanation).toContain('Kubernetes');
 });
});
