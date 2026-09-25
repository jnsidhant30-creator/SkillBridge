/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type EvidenceSourceType =
  | 'ASSESSMENT'
  | 'CERTIFICATION'
  | 'LEARNING'
  | 'PROJECT'
  | 'EXPLICIT_PROFILE';

export interface EvidenceRecord {
  id: string;
  sourceType: EvidenceSourceType;
  title: string;
  issuerOrProvider: string;
  detail: string;
  date: string;
  isVerified: boolean;
  score?: number;
  url?: string;
  statusBadge?: string;
}

export interface SkillEvidenceNode {
  skillName: string;
  currentScore: number;
  verificationLevel: 'SELF_DECLARED' | 'ASSESSED' | 'VERIFIED';
  isInstitutionVerified: boolean;
  evidenceCount: number;
  records: EvidenceRecord[];
  latestActivityAt: string;
}

export interface StudentSkillEvidenceTimeline {
  studentId: string;
  studentName: string;
  generatedAt: string;
  totalSkillsTracked: number;
  verifiedSkillsCount: number;
  assessedSkillsCount: number;
  timelineNodes: SkillEvidenceNode[];
}
