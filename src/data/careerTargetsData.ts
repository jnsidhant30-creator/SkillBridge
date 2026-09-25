/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CareerTarget } from '../types/career';

/**
 * Canonical industry-aligned career targets.
 * Requirements reflect standard Indian academic & entry-level tech industry standards (SIH 2026).
 * No fabricated skills or arbitrary requirements.
 */
export const canonicalCareerTargets: CareerTarget[] = [
  {
    id: 'career-backend-engineer',
    title: 'Backend Software Engineer',
    description:
      'Designs, develops, and maintains server-side architecture, APIs, scalable microservices, and database systems with high reliability and performance.',
    requiredSkills: [
      { skillName: 'Java', requiredScore: 75 },
      { skillName: 'SQL', requiredScore: 70 },
      { skillName: 'REST API', requiredScore: 65 },
      { skillName: 'Spring Boot', requiredScore: 65 },
      { skillName: 'Docker', requiredScore: 60 },
    ],
    preferredSkills: [
      { skillName: 'Git', requiredScore: 70 },
      { skillName: 'Firebase', requiredScore: 60 },
    ],
    qualification: 'B.Tech / B.E. / MCA in Computer Science, IT, or related technical disciplines',
    preferredInterests: ['Backend Engineering', 'Distributed Systems', 'Cloud Architecture'],
    requiredCertifications: ['Java SE 11 Developer'],
    minimumExperienceYears: 0,
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-03-01T00:00:00Z',
  },
  {
    id: 'career-cloud-devops',
    title: 'Cloud Infrastructure & DevOps Engineer',
    description:
      'Automates deployment pipelines, provisions infrastructure as code, monitors containerized clusters, and ensures site reliability across cloud environments.',
    requiredSkills: [
      { skillName: 'Docker', requiredScore: 75 },
      { skillName: 'Linux', requiredScore: 75 },
      { skillName: 'Git', requiredScore: 70 },
      { skillName: 'Firebase', requiredScore: 65 },
      { skillName: 'Python', requiredScore: 65 },
    ],
    preferredSkills: [
      { skillName: 'Java', requiredScore: 60 },
      { skillName: 'REST API', requiredScore: 60 },
    ],
    qualification: 'B.Tech / B.E. in Computer Science, IT, Electronics, or equivalent',
    preferredInterests: ['Cloud Architecture', 'DevOps'],
    requiredCertifications: ['AWS Certified Cloud Practitioner'],
    minimumExperienceYears: 0,
    isActive: true,
    createdAt: '2026-01-05T00:00:00Z',
    updatedAt: '2026-03-01T00:00:00Z',
  },
  {
    id: 'career-fullstack-dev',
    title: 'Full-Stack Web Developer',
    description:
      'Builds comprehensive web applications spanning modern frontend component frameworks, interactive state management, serverless backends, and relational data stores.',
    requiredSkills: [
      { skillName: 'React', requiredScore: 75 },
      { skillName: 'TypeScript', requiredScore: 70 },
      { skillName: 'SQL', requiredScore: 70 },
      { skillName: 'REST API', requiredScore: 65 },
      { skillName: 'Git', requiredScore: 70 },
    ],
    preferredSkills: [
      { skillName: 'Firebase', requiredScore: 65 },
      { skillName: 'Java', requiredScore: 50 },
    ],
    qualification: 'B.Tech / B.E. / BCA / MCA in Computing or related disciplines',
    preferredInterests: ['Frontend Development', 'Full Stack'],
    minimumExperienceYears: 0,
    isActive: true,
    createdAt: '2026-01-10T00:00:00Z',
    updatedAt: '2026-03-01T00:00:00Z',
  },
  {
    id: 'career-aiml-engineer',
    title: 'AI / Machine Learning Engineer',
    description:
      'Researches, engineers, and deploys deep learning and predictive machine learning models, data preprocessing pipelines, and intelligent inference endpoints.',
    requiredSkills: [
      { skillName: 'Python', requiredScore: 80 },
      { skillName: 'Machine Learning', requiredScore: 75 },
      { skillName: 'SQL', requiredScore: 70 },
      { skillName: 'DSA', requiredScore: 70 },
    ],
    preferredSkills: [
      { skillName: 'Docker', requiredScore: 55 },
      { skillName: 'Git', requiredScore: 65 },
    ],
    qualification: 'B.Tech / M.Tech in CSE, AI & Data Science, Mathematics, or related field',
    preferredInterests: ['Machine Learning', 'Artificial Intelligence', 'Data Science'],
    minimumExperienceYears: 0,
    isActive: true,
    createdAt: '2026-01-15T00:00:00Z',
    updatedAt: '2026-03-01T00:00:00Z',
  },
];
