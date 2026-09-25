/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SkillBridgeStorage } from './storageService';
import { OpportunityService } from './opportunityService';
import {
  IntegrationConnector,
  IntegrationCategory,
  IntegrationStatus,
  ExportPayload,
  ExportFormat,
  ImportValidationResult,
  ImportValidationIssue,
} from '../types/integration';
import { Student } from '../types/user';

export class IntegrationService {
  private static DEFAULT_CONNECTORS: IntegrationConnector[] = [
    {
      id: 'aicte_internship_exchange',
      name: 'AICTE / National Internship Exchange',
      category: 'JOB_BOARD',
      description: 'Standardized sync boundary for national internship opportunities.',
      status: 'NOT_CONFIGURED',
      enabled: false,
      supportedEntities: ['OPPORTUNITIES', 'APPLICATIONS'],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'swayam_nptel_catalog',
      name: 'SWAYAM / NPTEL Course Ledger',
      category: 'CERTIFICATION_PROVIDER',
      description: 'Accredited national digital learning and certification credit exchange.',
      status: 'NOT_CONFIGURED',
      enabled: false,
      supportedEntities: ['CERTIFICATIONS', 'LEARNING_RESOURCES'],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'institution_sis_erp',
      name: 'University Student Information System (SIS/ERP)',
      category: 'UNIVERSITY_ERP',
      description: 'Secure student cohort roster and academic verification connector.',
      status: 'NOT_CONFIGURED',
      enabled: false,
      supportedEntities: ['STUDENTS', 'COHORTS'],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    {
      id: 'calendar_scheduling',
      name: 'Enterprise Interview & Mentorship Calendar',
      category: 'CALENDAR',
      description: 'Automated calendar scheduling integration for recruiter and mentor sessions.',
      status: 'NOT_CONFIGURED',
      enabled: false,
      supportedEntities: ['INTERVIEWS', 'MENTORSHIP_SESSIONS'],
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
  ];

  /**
   * Retrieves all configured integration connectors.
   */
  static getConnectors(): IntegrationConnector[] {
    const stored = SkillBridgeStorage.getData<IntegrationConnector>('integrations');
    if (stored.length === 0) {
      SkillBridgeStorage.saveData('integrations', this.DEFAULT_CONNECTORS);
      return this.DEFAULT_CONNECTORS;
    }
    return stored;
  }

  /**
   * Updates an integration connector status.
   */
  static updateConnectorStatus(
    id: string,
    status: IntegrationStatus,
    enabled: boolean
  ): IntegrationConnector {
    const connectors = this.getConnectors();
    const idx = connectors.findIndex((c) => c.id === id);
    if (idx === -1) {
      throw new Error(`Connector "${id}" not found.`);
    }

    connectors[idx] = {
      ...connectors[idx],
      status,
      enabled,
      updatedAt: new Date().toISOString(),
      lastSyncAt: status === 'CONNECTED' ? new Date().toISOString() : connectors[idx].lastSyncAt,
    };

    SkillBridgeStorage.saveData('integrations', connectors);
    return connectors[idx];
  }

  /**
   * Export authorized data for Student Portfolio (JSON or CSV).
   */
  static exportStudentPortfolio(student: Student, format: ExportFormat = 'JSON'): ExportPayload {
    const nowIso = new Date().toISOString();
    const studentAssessments = SkillBridgeStorage.getAssessmentResults().filter(
      (r) => r.studentId === student.uid
    );
    const studentCerts = SkillBridgeStorage.getCertifications().filter(
      (c) => c.studentId === student.uid
    );
    const studentApplications = SkillBridgeStorage.getApplications().filter(
      (a) => a.studentId === student.uid
    );

    const payloadObject = {
      system: 'SkillBridge Ecosystem',
      exportType: 'STUDENT_SKILL_PORTFOLIO',
      exportedAt: nowIso,
      profile: {
        id: student.uid,
        name: student.fullName,
        email: student.email,
        institutionName: student.institutionName,
        degree: student.degree,
        branch: student.branch,
        graduationYear: student.graduationYear,
        skills: student.skills,
      },
      assessments: studentAssessments.map((a) => ({
        assessmentTitle: a.assessmentTitle,
        overallScore: a.overallScore,
        submittedAt: a.submittedAt,
      })),
      certifications: studentCerts.map((c) => ({
        name: c.name,
        issuer: c.issuingOrganization,
        status: c.status,
        issueDate: c.issueDate,
      })),
      applicationsCount: studentApplications.length,
    };

    if (format === 'CSV') {
      const headers = ['Skill Name', 'Score', 'Verification Status'];
      const rows = (student.skills || []).map((s) => [
        `"${s.name}"`,
        s.score || 0,
        s.verified ? 'VERIFIED' : 'SELF_DECLARED',
      ]);
      const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      return {
        entityType: 'STUDENT_PORTFOLIO',
        format: 'CSV',
        generatedAt: nowIso,
        data: csvContent,
        fileName: `SkillBridge_Portfolio_${student.uid}.csv`,
        recordCount: student.skills?.length || 0,
      };
    }

    return {
      entityType: 'STUDENT_PORTFOLIO',
      format: 'JSON',
      generatedAt: nowIso,
      data: JSON.stringify(payloadObject, null, 2),
      fileName: `SkillBridge_Portfolio_${student.uid}.json`,
      recordCount: 1,
    };
  }

  /**
   * Export authorized data for Industry Recruitment (JSON or CSV).
   */
  static exportIndustryRecruitmentData(industryId: string, format: ExportFormat = 'JSON'): ExportPayload {
    const nowIso = new Date().toISOString();
    const opps = OpportunityService.getOpportunities({ industryId });
    const oppIds = new Set(opps.map((o) => o.id));
    const apps = SkillBridgeStorage.getApplications().filter(
      (a) => oppIds.has(a.opportunityId) || a.industryId === industryId
    );

    if (format === 'CSV') {
      const headers = ['Application ID', 'Opportunity Title', 'Candidate Name', 'Status', 'Match Score', 'Applied Date'];
      const rows = apps.map((a) => [
        `"${a.id}"`,
        `"${a.opportunityTitle || ''}"`,
        `"${a.studentName || ''}"`,
        `"${a.status}"`,
        a.matchScore || 0,
        `"${a.appliedAt || a.updatedAt || ''}"`,
      ]);
      const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      return {
        entityType: 'INDUSTRY_RECRUITMENT',
        format: 'CSV',
        generatedAt: nowIso,
        data: csvContent,
        fileName: `SkillBridge_Recruitment_${industryId}.csv`,
        recordCount: apps.length,
      };
    }

    const payload = {
      system: 'SkillBridge Ecosystem',
      exportType: 'INDUSTRY_RECRUITMENT_SUMMARY',
      industryId,
      exportedAt: nowIso,
      opportunitiesCount: opps.length,
      totalApplications: apps.length,
      applications: apps,
    };

    return {
      entityType: 'INDUSTRY_RECRUITMENT',
      format: 'JSON',
      generatedAt: nowIso,
      data: JSON.stringify(payload, null, 2),
      fileName: `SkillBridge_Recruitment_${industryId}.json`,
      recordCount: apps.length,
    };
  }

  /**
   * Validates external JSON or CSV opportunity/skill batch import records.
   * Strictly enforces schema boundaries, prevents score/verification spoofing.
   */
  static validateOpportunityImportBatch(rawRecords: any[]): ImportValidationResult {
    const issues: ImportValidationIssue[] = [];
    const sanitizedRecords: any[] = [];

    if (!Array.isArray(rawRecords) || rawRecords.length === 0) {
      return {
        isValid: false,
        totalRecords: 0,
        validRecordsCount: 0,
        invalidRecordsCount: 0,
        errors: [{ row: 0, field: 'root', message: 'Import file must contain a non-empty array of records.' }],
        sanitizedRecords: [],
      };
    }

    rawRecords.forEach((item, index) => {
      const rowNum = index + 1;
      const title = typeof item.title === 'string' ? item.title.trim() : '';
      const company = typeof item.company === 'string' ? item.company.trim() : '';
      const type = typeof item.type === 'string' ? item.type.trim().toUpperCase() : 'INTERNSHIP';
      const location = typeof item.location === 'string' ? item.location.trim() : 'Remote';
      const skills = Array.isArray(item.requiredSkills) ? item.requiredSkills : [];

      if (!title || title.length < 3) {
        issues.push({ row: rowNum, field: 'title', message: 'Title is required (min 3 characters).' });
      }

      if (!company || company.length < 2) {
        issues.push({ row: rowNum, field: 'company', message: 'Company name is required.' });
      }

      if (!['INTERNSHIP', 'JOB', 'PROJECT', 'MENTORSHIP'].includes(type)) {
        issues.push({ row: rowNum, field: 'type', message: `Invalid opportunity type: "${type}".` });
      }

      // Sanitize required skills
      const sanitizedSkills: { name: string; score: number; mandatory: boolean }[] = [];
      skills.forEach((sk: any, sIdx: number) => {
        const skName = typeof sk.name === 'string' ? sk.name.trim() : '';
        const score = Number(sk.score) || 70;
        if (!skName) {
          issues.push({ row: rowNum, field: `requiredSkills[${sIdx}]`, message: 'Skill name cannot be empty.' });
        } else {
          sanitizedSkills.push({
            name: skName,
            score: Math.min(100, Math.max(1, score)),
            mandatory: Boolean(sk.mandatory !== false),
          });
        }
      });

      if (issues.filter((i) => i.row === rowNum).length === 0) {
        sanitizedRecords.push({
          id: `imp_opp_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
          title,
          company,
          type,
          location,
          requiredSkills: sanitizedSkills,
          status: 'DRAFT', // Imported opportunities always start as DRAFT for enterprise review
          createdAt: new Date().toISOString(),
        });
      }
    });

    return {
      isValid: issues.length === 0,
      totalRecords: rawRecords.length,
      validRecordsCount: sanitizedRecords.length,
      invalidRecordsCount: issues.length,
      errors: issues,
      sanitizedRecords,
    };
  }
}
