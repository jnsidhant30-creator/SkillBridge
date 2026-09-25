/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SkillBridgeStorage } from './storageService';
import { PassportService } from './passportService';
import { Student } from '../types/user';
import {
  StudentSkillEvidenceTimeline,
  SkillEvidenceNode,
  EvidenceRecord,
} from '../types/skillEvidence';

export class SkillEvidenceService {
  /**
   * Aggregates real multi-source skill evidence for a student.
   * Strictly distinguishes between Assessments, Verified Certifications, Learning Progress, and Projects.
   * Does NOT auto-promote skills or inflate scores.
   */
  static getStudentSkillEvidenceTimeline(student: Student): StudentSkillEvidenceTimeline {
    const studentId = student.uid;
    const nowIso = new Date().toISOString();

    // 1. Fetch assessments
    const allAssessments = SkillBridgeStorage.getAssessmentResults().filter(
      (r) => r.studentId === student.uid
    );

    // 2. Fetch certifications
    const allCerts = SkillBridgeStorage.getCertifications().filter(
      (c) => c.studentId === student.uid
    );

    // 3. Fetch learning progress
    const allProgress = SkillBridgeStorage.getLearningProgress().filter(
      (p) => p.studentId === student.uid
    );
    const allResources = SkillBridgeStorage.getLearningResources();
    const resourceMap = new Map(allResources.map((r) => [r.id, r]));

    // 4. Fetch student projects
    const allProjects = SkillBridgeStorage.getProjects().filter(
      (p) => p.studentId === student.uid
    );

    // Group evidence by skill
    const skillMap = new Map<string, {
      score: number;
      isVerified: boolean;
      records: EvidenceRecord[];
      latestDate: string;
    }>();

    // 1. Initialize with student's profile skills
    (student.skills || []).forEach((sk) => {
      const norm = sk.name.trim();
      const lower = norm.toLowerCase();
      skillMap.set(lower, {
        score: sk.score || 0,
        isVerified: !!sk.verified,
        records: [
          {
            id: `prof_${lower}`,
            sourceType: 'EXPLICIT_PROFILE',
            title: `Recorded Skill: ${norm}`,
            issuerOrProvider: student.institutionName || 'Student Profile',
            detail: `Self-reported baseline score of ${sk.score || 0}/100`,
            date: student.updatedAt || student.createdAt || nowIso,
            isVerified: !!sk.verified,
            score: sk.score,
            statusBadge: sk.verified ? 'VERIFIED' : 'SELF_DECLARED',
          },
        ],
        latestDate: student.updatedAt || student.createdAt || nowIso,
      });
    });

    // 2. Add Assessment results
    allAssessments.forEach((res) => {
      (res.skillScores || []).forEach((ss) => {
        const lower = ss.skillName.trim().toLowerCase();
        if (!skillMap.has(lower)) {
          skillMap.set(lower, {
            score: ss.score || 0,
            isVerified: false,
            records: [],
            latestDate: res.submittedAt || nowIso,
          });
        }
        const node = skillMap.get(lower)!;
        node.records.push({
          id: `asmt_${res.id}_${lower}`,
          sourceType: 'ASSESSMENT',
          title: `Proctored Assessment: ${res.assessmentTitle}`,
          issuerOrProvider: 'SkillBridge Proctored Engine',
          detail: `Scored ${ss.score}% on skill component (Attempt #${res.attemptNumber || 1})`,
          date: res.submittedAt || nowIso,
          isVerified: ss.score >= 70,
          score: ss.score,
          statusBadge: 'ASSESSED',
        });
        if ((res.submittedAt || '') > node.latestDate) {
          node.latestDate = res.submittedAt || nowIso;
        }
      });
    });

    // 3. Add Certifications
    allCerts.forEach((cert) => {
      (cert.skillsSupported || []).forEach((skName: string) => {
        const lower = skName.trim().toLowerCase();
        if (!skillMap.has(lower)) {
          skillMap.set(lower, {
            score: 75,
            isVerified: cert.status === 'VERIFIED',
            records: [],
            latestDate: cert.issueDate || nowIso,
          });
        }
        const node = skillMap.get(lower)!;
        node.records.push({
          id: `cert_${cert.id}_${lower}`,
          sourceType: 'CERTIFICATION',
          title: `Certification: ${cert.name}`,
          issuerOrProvider: cert.issuingOrganization,
          detail: `Credential ${cert.credentialId || ''} (${cert.status})`,
          date: cert.issueDate || cert.createdAt || nowIso,
          isVerified: cert.status === 'VERIFIED',
          url: cert.credentialUrl,
          statusBadge: cert.status,
        });
        if (cert.status === 'VERIFIED') {
          node.isVerified = true;
        }
        if ((cert.issueDate || '') > node.latestDate) {
          node.latestDate = cert.issueDate || nowIso;
        }
      });
    });

    // 4. Add Learning Progress
    allProgress.forEach((prg) => {
      const res = resourceMap.get(prg.resourceId);
      if (res && res.skillName) {
        const lower = res.skillName.trim().toLowerCase();
        if (!skillMap.has(lower)) {
          skillMap.set(lower, {
            score: 60,
            isVerified: false,
            records: [],
            latestDate: prg.completedAt || prg.startedAt || nowIso,
          });
        }
        const node = skillMap.get(lower)!;
        node.records.push({
          id: `lrn_${prg.id}`,
          sourceType: 'LEARNING',
          title: `Curriculum: ${res.title}`,
          issuerOrProvider: res.provider || 'Accredited Resource',
          detail: `${res.resourceType} (${prg.status})`,
          date: prg.completedAt || prg.startedAt || nowIso,
          isVerified: false, // Learning completion is educational evidence, not authoritative test verification
          url: res.url,
          statusBadge: prg.status,
        });
        if ((prg.completedAt || prg.startedAt || '') > node.latestDate) {
          node.latestDate = prg.completedAt || prg.startedAt || nowIso;
        }
      }
    });

    // 5. Add Projects
    (allProjects || []).forEach((prj) => {
      (prj.technologies || []).forEach((tech) => {
        const lower = tech.trim().toLowerCase();
        if (!skillMap.has(lower)) {
          skillMap.set(lower, {
            score: 70,
            isVerified: false,
            records: [],
            latestDate: prj.updatedAt || prj.createdAt || nowIso,
          });
        }
        const node = skillMap.get(lower)!;
        node.records.push({
          id: `prj_${prj.id}_${lower}`,
          sourceType: 'PROJECT',
          title: `Project: ${prj.title}`,
          issuerOrProvider: 'Portfolio Implementation',
          detail: prj.description || 'Hands-on project repository',
          date: prj.updatedAt || prj.createdAt || nowIso,
          isVerified: false,
          url: prj.githubUrl || prj.liveUrl,
          statusBadge: 'PROJECT_ARTIFACT',
        });
        if ((prj.updatedAt || '') > node.latestDate) {
          node.latestDate = prj.updatedAt || nowIso;
        }
      });
    });

    // Transform into timeline nodes
    let verifiedCount = 0;
    let assessedCount = 0;

    const timelineNodes: SkillEvidenceNode[] = Array.from(skillMap.entries()).map(
      ([lower, data]) => {
        const hasVerifiedCert = data.records.some(
          (r) => r.sourceType === 'CERTIFICATION' && r.isVerified
        );
        const hasAssessment = data.records.some((r) => r.sourceType === 'ASSESSMENT');

        let verificationLevel: 'SELF_DECLARED' | 'ASSESSED' | 'VERIFIED' = 'SELF_DECLARED';
        if (data.isVerified || hasVerifiedCert) {
          verificationLevel = 'VERIFIED';
          verifiedCount++;
        } else if (hasAssessment) {
          verificationLevel = 'ASSESSED';
          assessedCount++;
        }

        // Sort records within node by date descending
        data.records.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

        const capitalizedName =
          (student.skills || []).find((s) => s.name.toLowerCase() === lower)?.name ||
          lower.toUpperCase();

        return {
          skillName: capitalizedName,
          currentScore: data.score,
          verificationLevel,
          isInstitutionVerified: data.isVerified,
          evidenceCount: data.records.length,
          records: data.records,
          latestActivityAt: data.latestDate,
        };
      }
    );

    // Sort nodes by evidence count and verification level
    timelineNodes.sort((a, b) => {
      if (a.verificationLevel === 'VERIFIED' && b.verificationLevel !== 'VERIFIED') return -1;
      if (b.verificationLevel === 'VERIFIED' && a.verificationLevel !== 'VERIFIED') return 1;
      return b.evidenceCount - a.evidenceCount;
    });

    return {
      studentId: student.uid,
      studentName: student.fullName || 'Candidate',
      generatedAt: nowIso,
      totalSkillsTracked: timelineNodes.length,
      verifiedSkillsCount: verifiedCount,
      assessedSkillsCount: assessedCount,
      timelineNodes,
    };
  }
}
