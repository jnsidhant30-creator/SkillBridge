import { describe, expect, it } from 'vitest';
import { calculateMatchScore } from '../matchingEngine';
import { Opportunity } from '../../types/opportunity';
import { Student } from '../../types/user';

const mockOpportunity: Opportunity = {
  id: 'opp-1',
  industryId: 'ind-1',
  companyName: 'CloudScale Systems',
  title: 'Backend Engineering Intern',
  description: 'Design robust microservices',
  type: 'INTERNSHIP',
  location: 'Bangalore',
  workplaceType: 'HYBRID',
  requiredSkills: [
    { name: 'Java', score: 80 },
    { name: 'SQL', score: 75 },
    { name: 'Spring Boot', score: 70 },
  ],
  eligibility: {
    minDegree: 'B.Tech',
    branches: ['Computer Science', 'Information Technology'],
    minExperienceYears: 0,
  },
  deadline: '2026-10-31',
  status: 'OPEN',
  openingsCount: 3,
  appliedCount: 12,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
};

const mockStudent: Student = {
  uid: 'stu-siddhant',
  fullName: 'Siddhant Jain',
  email: 'siddhant.jain@example.com',
  degree: 'B.Tech',
  branch: 'Computer Science and Engineering',
  location: 'Bangalore',
  interests: ['Backend Development', 'Microservices', 'Distributed Systems'],
  skills: [
    { name: 'Java', score: 82 },
    { name: 'SQL', score: 75 },
    { name: 'Spring Boot', score: 40 },
    { name: 'React', score: 68 },
    { name: 'Firebase', score: 80 },
    { name: 'DSA', score: 55 },
  ],
  projects: [
    {
      title: 'Distributed Task Queue',
      description: 'Java high-throughput worker pool',
      technologies: ['Java', 'Redis'],
    },
  ],
  experience: [
    {
      role: 'Backend Intern',
      company: 'TechCorp',
      duration: '3 Months',
      description: 'Built REST APIs',
    },
  ],
  readinessScore: 67,
  profileCompletion: 85,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
};

describe('MatchingEngine', () => {
  it('calculates deterministic score within 0 - 100', () => {
    const result = calculateMatchScore(mockStudent, mockOpportunity);
    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(100);
    expect(result.breakdown.skillScore).toBeLessThanOrEqual(50);
    expect(result.breakdown.qualificationScore).toBeLessThanOrEqual(15);
    expect(result.breakdown.interestScore).toBeLessThanOrEqual(15);
    expect(result.breakdown.experienceScore).toBeLessThanOrEqual(10);
    expect(result.breakdown.locationScore).toBeLessThanOrEqual(5);
    expect(result.breakdown.certificationScore).toBeLessThanOrEqual(5);
  });

  it('identifies strengths and gaps accurately', () => {
    const result = calculateMatchScore(mockStudent, mockOpportunity);
    expect(result.strengths).toContain('Java');
    expect(result.strengths).toContain('SQL');
    expect(result.gaps).toContain('Spring Boot');
    expect(result.explanation).toContain('Spring Boot');
  });

  it('gives 100% skill score if student satisfies all required skills', () => {
    const candidate: Student = {
      ...mockStudent,
      skills: [
        { name: 'Java', score: 90 },
        { name: 'SQL', score: 85 },
        { name: 'Spring Boot', score: 80 },
      ],
    };
    const result = calculateMatchScore(candidate, mockOpportunity);
    expect(result.breakdown.skillScore).toBe(50);
  });
});
