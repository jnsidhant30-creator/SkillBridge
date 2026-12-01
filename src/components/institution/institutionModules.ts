export type InstitutionSectionKey =
  | 'overview'
  | 'readiness'
  | 'skills'
  | 'gaps'
  | 'demand'
  | 'supply-demand'
  | 'internships'
  | 'pipeline'
  | 'recruitment'
  | 'placements'
  | 'learning'
  | 'career-trends'
  | 'certifications';

export type InstitutionIconKey =
  | 'briefcase'
  | 'file-text'
  | 'award'
  | 'shield-check'
  | 'layout-dashboard'
  | 'bar-chart'
  | 'alert-triangle'
  | 'trending-up'
  | 'layers'
  | 'check-circle'
  | 'book-open'
  | 'compass'
  | 'building'
  | 'search'
  | 'message-square'
  | 'users';

export interface InstitutionModuleConfig {
  tabId: string;
  section?: InstitutionSectionKey;
  route: string;
  title: string;
  linkLabel?: string;
  description: string;
  iconKey: InstitutionIconKey;
  tileClass: string;
  navGroup:
    | 'Internships & Recruitment'
    | 'Institutional Oversight'
    | 'Academic Progress & Targets'
    | 'Ecosystem & Connect';
}

export interface InstitutionModuleGroup {
  id: string;
  title: string;
  description: string;
  iconKey: InstitutionIconKey;
  tileClass: string;
  modules: InstitutionModuleConfig[];
}

export const INSTITUTION_MODULE_GROUPS: InstitutionModuleGroup[] = [
  {
    id: 'group-internships-placements',
    title: 'Internships & Placements',
    description: 'Manage postings, student applications, selection stages, and offers.',
    iconKey: 'briefcase',
    tileClass: 'bg-[#EFF6FF] text-[#1457D9] border-[#DBEAFE]',
    modules: [
      {
        tabId: 'inst-internships',
        section: 'internships',
        route: '/institution/internships',
        title: 'Internship Opportunities',
        description: 'Explore and manage published internship openings and cohort participation.',
        iconKey: 'briefcase',
        tileClass: 'bg-[#EFF6FF] text-[#1457D9] border-[#DBEAFE]',
        navGroup: 'Internships & Recruitment',
      },
      {
        tabId: 'inst-applications',
        section: 'pipeline',
        route: '/institution/applications',
        title: 'Applications',
        description: 'Review student applications, status transitions, and pipeline velocity.',
        iconKey: 'file-text',
        tileClass: 'bg-[#F0F9FF] text-[#0284C7] border-[#E0F2FE]',
        navGroup: 'Internships & Recruitment',
      },
      {
        tabId: 'inst-recruitment',
        section: 'recruitment',
        route: '/institution/recruitment',
        title: 'Recruitment Pipeline',
        description: 'Monitor candidate selections, conversion rates, and department hires.',
        iconKey: 'check-circle',
        tileClass: 'bg-[#ECFDF5] text-[#059669] border-[#D1FAE5]',
        navGroup: 'Internships & Recruitment',
      },
      {
        tabId: 'inst-placements',
        section: 'placements',
        route: '/institution/placements',
        title: 'Placements',
        description: 'Track job offers, acceptances, joining rates, and placement outcomes.',
        iconKey: 'award',
        tileClass: 'bg-[#ECFDF5] text-[#059669] border-[#D1FAE5]',
        navGroup: 'Internships & Recruitment',
      },
    ],
  },
  {
    id: 'group-students-cohorts',
    title: 'Students & Cohorts',
    description: 'Explore student profiles, cohort readiness, and learning activity.',
    iconKey: 'users',
    tileClass: 'bg-[#F0F9FF] text-[#0284C7] border-[#E0F2FE]',
    modules: [
      {
        tabId: 'discover',
        route: '/discover',
        title: 'Student Directory',
        description: 'Search verified talent profiles, skill benchmarks, and opportunities.',
        iconKey: 'search',
        tileClass: 'bg-[#EFF6FF] text-[#1457D9] border-[#DBEAFE]',
        navGroup: 'Ecosystem & Connect',
      },
      {
        tabId: 'inst-readiness',
        section: 'readiness',
        route: '/institution/readiness',
        title: 'Readiness & Cohorts',
        description: 'Inspect cohort skill summaries, gap alerts, and institutional reports.',
        iconKey: 'layout-dashboard',
        tileClass: 'bg-[#EEF6FF] text-[#1D4ED8] border-[#DBEAFE]',
        navGroup: 'Institutional Oversight',
      },
      {
        tabId: 'inst-learning',
        section: 'learning',
        route: '/institution/learning',
        title: 'Learning Progress',
        description: 'Follow cohort learning enrollments, completions, and topic engagement.',
        iconKey: 'book-open',
        tileClass: 'bg-[#F0F9FF] text-[#0284C7] border-[#E0F2FE]',
        navGroup: 'Academic Progress & Targets',
      },
    ],
  },
  {
    id: 'group-skills-certifications',
    title: 'Skills & Certifications',
    description: 'Analyze verified capabilities, curriculum gaps, and credentials.',
    iconKey: 'shield-check',
    tileClass: 'bg-[#ECFDF5] text-[#059669] border-[#D1FAE5]',
    modules: [
      {
        tabId: 'inst-skills',
        section: 'skills',
        route: '/institution/skills',
        title: 'Skill Intelligence',
        description: 'Analyze student skill proficiency and verified benchmark distributions.',
        iconKey: 'bar-chart',
        tileClass: 'bg-[#EFF6FF] text-[#2563EB] border-[#DBEAFE]',
        navGroup: 'Institutional Oversight',
      },
      {
        tabId: 'inst-gaps',
        section: 'gaps',
        route: '/institution/gaps',
        title: 'Curriculum & Skill Gaps',
        description: 'Identify missing competencies between student readiness and hiring roles.',
        iconKey: 'alert-triangle',
        tileClass: 'bg-[#FFFBEB] text-[#D97706] border-[#FEF3C7]',
        navGroup: 'Institutional Oversight',
      },
      {
        tabId: 'inst-certifications',
        section: 'certifications',
        route: '/institution/certifications',
        title: 'Certifications',
        description: 'Verify student credentials, issuers, and accreditation compliance.',
        iconKey: 'shield-check',
        tileClass: 'bg-[#F0FDFA] text-[#0D9488] border-[#CCFBF1]',
        navGroup: 'Academic Progress & Targets',
      },
    ],
  },
  {
    id: 'group-industry-careers',
    title: 'Industry & Careers',
    description: 'Track employer demand, skill supply balance, and target careers.',
    iconKey: 'trending-up',
    tileClass: 'bg-[#ECFEFF] text-[#0891B2] border-[#CFFAFE]',
    modules: [
      {
        tabId: 'inst-demand',
        section: 'demand',
        route: '/institution/demand',
        title: 'Industry Demand',
        description: 'Monitor employer skill requirements across active industry postings.',
        iconKey: 'trending-up',
        tileClass: 'bg-[#ECFEFF] text-[#0891B2] border-[#CFFAFE]',
        navGroup: 'Institutional Oversight',
      },
      {
        tabId: 'inst-supply-demand',
        section: 'supply-demand',
        route: '/institution/supply-demand',
        title: 'Supply vs Demand',
        description: 'Compare available student skills directly with industry market demand.',
        iconKey: 'layers',
        tileClass: 'bg-[#F0F9FF] text-[#0369A1] border-[#E0F2FE]',
        navGroup: 'Institutional Oversight',
      },
      {
        tabId: 'inst-career-targets',
        section: 'career-trends',
        route: '/institution/career-targets',
        title: 'Career Targets & Trends',
        description: 'Review student target career pathways and average role readiness.',
        iconKey: 'compass',
        tileClass: 'bg-[#ECFEFF] text-[#0E7490] border-[#CFFAFE]',
        navGroup: 'Academic Progress & Targets',
      },
    ],
  },
  {
    id: 'group-faculty',
    title: 'Faculty',
    description: 'Coordinate academic partnerships and joint industry programs.',
    iconKey: 'building',
    tileClass: 'bg-[#FFFBEB] text-[#D97706] border-[#FEF3C7]',
    modules: [
      {
        tabId: 'institution-collaborations',
        route: '/institution/collaborations',
        title: 'Faculty Collaborations',
        description: 'Coordinate academic partnerships and joint industry programs.',
        iconKey: 'building',
        tileClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FEF3C7]',
        navGroup: 'Ecosystem & Connect',
      },
    ],
  },
  {
    id: 'group-messages',
    title: 'Messages',
    description: 'Communicate directly with students and verified industry partners.',
    iconKey: 'message-square',
    tileClass: 'bg-[#F0FDFA] text-[#0D9488] border-[#CCFBF1]',
    modules: [
      {
        tabId: 'messages',
        route: '/messages',
        title: 'Messages',
        linkLabel: 'Open Messages',
        description: 'Communicate directly with students and verified industry partners.',
        iconKey: 'message-square',
        tileClass: 'bg-[#F0FDFA] text-[#0F766E] border-[#CCFBF1]',
        navGroup: 'Ecosystem & Connect',
      },
    ],
  },
];

export const INSTITUTION_MODULES: InstitutionModuleConfig[] = INSTITUTION_MODULE_GROUPS.flatMap(
  (group) => group.modules
);
