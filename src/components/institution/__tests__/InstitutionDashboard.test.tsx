// @vitest-environment jsdom
import React from 'react';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { InstitutionDashboard } from '../InstitutionDashboard';
import { InstitutionAnalyticsService } from '../../../services/institutionAnalyticsService';

const mockAnalyticsPayload = {
  institutionName: 'Apex Institute of Technology',
  generatedAt: new Date().toISOString(),
  overview: {
    totalStudents: 150,
    studentsWithCompletedProfiles: 120,
    studentsWithAssessedSkills: 100,
    totalPublishedOpportunities: 30,
    internshipOpportunities: 12,
    totalApplications: 85,
    selectedCandidates: 25,
    verifiedCertifications: 40,
    totalPlacementOffers: 28,
    totalAcceptedPlacements: 25,
    totalJoinedPlacements: 22,
  },
  skills: [
    { skill: 'React', studentCount: 80, averageScore: 82, verifiedCount: 60 },
    { skill: 'Python', studentCount: 75, averageScore: 78, verifiedCount: 50 },
  ],
  skillGaps: [
    {
      skillName: 'Docker',
      requiredLevel: 80,
      averageStudentLevel: 45,
      averageGap: 35,
      studentsWithGap: 40,
      gapDistribution: { strong: 5, needsImprovement: 15, majorGap: 20 },
      opportunityCount: 10,
    },
  ],
  industryDemand: {
    topDemandedSkills: [
      { skillName: 'Kubernetes', opportunityCount: 15, averageRequiredScore: 85 },
    ],
    opportunityTypes: [{ type: 'INTERNSHIP', count: 12 }],
    workModes: [{ workMode: 'HYBRID', count: 18 }],
  },
  supplyVsDemand: [
    { skill: 'Docker', studentSupplyCount: 10, industryDemandCount: 30, status: 'DEFICIT' },
  ],
  internships: {
    publishedInternships: 12,
    totalInternshipApplications: 45,
    applicationsByStatus: {
      APPLIED: 20,
      UNDER_REVIEW: 10,
      SHORTLISTED: 5,
      INTERVIEW: 5,
      SELECTED: 5,
      REJECTED: 0,
      WITHDRAWN: 0,
    },
    internshipsByLocation: [{ location: 'Bangalore', count: 8 }],
    internshipsByWorkMode: [{ workMode: 'HYBRID', count: 12 }],
  },
  applications: {
    totalApplications: 85,
    statusDistribution: {
      APPLIED: 35,
      UNDER_REVIEW: 20,
      SHORTLISTED: 10,
      INTERVIEW: 10,
      SELECTED: 10,
      REJECTED: 0,
      WITHDRAWN: 0,
    },
    statusBreakdown: {
      APPLIED: 35,
      UNDER_REVIEW: 20,
      SHORTLISTED: 10,
      INTERVIEW: 10,
      SELECTED: 10,
      REJECTED: 0,
      WITHDRAWN: 0,
    },
    topTargetRoles: [{ title: 'Full Stack Developer', count: 40 }],
  },
  recruitment: {
    totalSelected: 25,
    conversionRate: 29.4,
    selectionsByRole: [{ roleTitle: 'Software Engineer', selectedCount: 15 }],
    departmentBreakdown: [{ department: 'Computer Science', selectedCount: 20 }],
  },
  placements: {
    totalOffers: 28,
    acceptedOffers: 25,
    declinedOffers: 3,
    joined: 22,
    underProcess: 3,
    acceptanceRate: 89.3,
    joiningRate: 88,
    averagePackageLPA: 12.5,
    highestPackageLPA: 24,
    byType: {
      CAMPUS: 20,
      OFF_CAMPUS: 5,
      PPO: 3,
    },
    topRecruiters: [{ companyName: 'Acme Corp', hires: 8 }],
  },
  learning: {
    totalScholarsEnrolled: 150,
    averageProgressPercentage: 65,
    completedResourcesCount: 320,
    inProgressCount: 110,
    categoryDistribution: [{ category: 'Cloud Computing', count: 45 }],
  },
  careerTrends: {
    studentsWithTarget: 130,
    topTargets: [{ title: 'Frontend Engineer', count: 35, averageReadiness: 72 }],
  },
  certifications: {
    totalCertifications: 40,
    verified: 30,
    selfDeclared: 10,
    expired: 2,
    topIssuers: [{ issuer: 'AWS', count: 15 }],
  },
};

describe('InstitutionDashboard Action Card Grid & Navigation', () => {
  beforeEach(() => {
    vi.spyOn(InstitutionAnalyticsService, 'getInstitutionAnalytics').mockResolvedValue(
      mockAnalyticsPayload as any
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders Institution Dashboard heading above the compact Students, Applications, and Placements summary strip', async () => {
    render(<InstitutionDashboard />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Institution Dashboard' })).toBeDefined();
    });

    const summary = screen.getByLabelText('Institution summary');
    expect(summary).toBeDefined();
    expect(summary.textContent).toContain('Students');
    expect(summary.textContent).toContain('150');
    expect(summary.textContent).toContain('Applications');
    expect(summary.textContent).toContain('85');
    expect(summary.textContent).toContain('Placements');
    expect(summary.textContent).toContain('28');
  });

  it('renders responsive 3-column grid of 6 group cards containing all 15 direct module links', async () => {
    render(<InstitutionDashboard />);

    await waitFor(() => {
      expect(screen.getByLabelText('Institution modules')).toBeDefined();
    });

    const grid = screen.getByLabelText('Institution modules');
    expect(grid.className).toContain('grid-cols-1');
    expect(grid.className).toContain('md:grid-cols-2');
    expect(grid.className).toContain('lg:grid-cols-3');

    const groupCards = Array.from(grid.querySelectorAll('article'));
    expect(groupCards.length).toBe(6);

    const groupedSummary = groupCards.map((card) => ({
      title: card.querySelector('h2')?.textContent?.trim(),
      links: Array.from(card.querySelectorAll('a')).map((a) => a.textContent?.trim()),
    }));

    expect(groupedSummary).toEqual([
      {
        title: 'Internships & Placements',
        links: ['Internship Opportunities', 'Applications', 'Recruitment Pipeline', 'Placements'],
      },
      {
        title: 'Students & Cohorts',
        links: ['Student Directory', 'Readiness & Cohorts', 'Learning Progress'],
      },
      {
        title: 'Skills & Certifications',
        links: ['Skill Intelligence', 'Curriculum & Skill Gaps', 'Certifications'],
      },
      {
        title: 'Industry & Careers',
        links: ['Industry Demand', 'Supply vs Demand', 'Career Targets & Trends'],
      },
      {
        title: 'Faculty',
        links: ['Faculty Collaborations'],
      },
      {
        title: 'Messages',
        links: ['Open Messages'],
      },
    ]);

    expect(grid.querySelectorAll('a').length).toBe(15);
  });

  it('navigates to a module view when a card is clicked and returns via Back to Dashboard', async () => {
    render(<InstitutionDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Curriculum & Skill Gaps')).toBeDefined();
    });

    const skillGapsCard = screen.getByRole('link', { name: 'Curriculum & Skill Gaps' });
    expect(skillGapsCard.getAttribute('href')).toBe('/institution/gaps');

    fireEvent.click(skillGapsCard);

    await waitFor(() => {
      expect(screen.getByText('Industry Skill Gap Analytics')).toBeDefined();
    });
    const backLink = screen.getByRole('link', { name: /Back to Dashboard/i });
    expect(backLink.getAttribute('href')).toBe('/institution/dashboard');

    fireEvent.click(backLink);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Institution Dashboard' })).toBeDefined();
    });
  });

  it('calls onNavigateTab for all external route links across cards', async () => {
    const onNavigateTab = vi.fn();
    render(<InstitutionDashboard onNavigateTab={onNavigateTab} />);

    await waitFor(() => {
      expect(screen.getByText('Faculty Collaborations')).toBeDefined();
    });

    fireEvent.click(screen.getByRole('link', { name: 'Faculty Collaborations' }));
    expect(onNavigateTab).toHaveBeenCalledWith('institution-collaborations');

    fireEvent.click(screen.getByRole('link', { name: 'Student Directory' }));
    expect(onNavigateTab).toHaveBeenCalledWith('discover');

    fireEvent.click(screen.getByRole('link', { name: 'Open Messages' }));
    expect(onNavigateTab).toHaveBeenCalledWith('messages');
  });

  it('opens and renders all 12 internal Institution modules individually via initialSection prop', async () => {
    const modules = [
      { section: 'readiness', expectedText: 'Top Cohort Skills' },
      { section: 'skills', expectedText: 'Student Skill Distribution' },
      { section: 'gaps', expectedText: 'Industry Skill Gap Analytics' },
      { section: 'demand', expectedText: 'Most Requested Skills (Published Postings Only)' },
      { section: 'supply-demand', expectedText: 'Student Supply vs Industry Demand' },
      { section: 'internships', expectedText: 'Published Internships' },
      { section: 'pipeline', expectedText: 'Application Pipeline Telemetry' },
      { section: 'recruitment', expectedText: 'Recruitment Outcomes' },
      { section: 'placements', expectedText: 'Placement & Offer Outcomes' },
      { section: 'learning', expectedText: 'Cohort Learning Activity & Skill Progression' },
      { section: 'career-trends', expectedText: 'Student Career Target Trends' },
      { section: 'certifications', expectedText: 'Certification & Accreditation Analytics' },
    ];

    for (const mod of modules) {
      const { unmount } = render(<InstitutionDashboard initialSection={mod.section} />);
      await waitFor(() => {
        expect(screen.getByText(mod.expectedText)).toBeDefined();
      });
      expect(screen.getByRole('link', { name: /Back to Dashboard/i })).toBeDefined();
      unmount();
    }
  });
});
