import { StudentAnalyticsService } from './studentAnalyticsService';
import { IndustryAnalyticsService } from './industryAnalyticsService';
import { InstitutionAnalyticsService } from './institutionAnalyticsService';
import { UserRole } from '../types/user';
import {
  DateFilterOptions,
  IndustryAnalyticsPayload,
  InstitutionFilterOptions,
  ReportMetadata,
  StudentAnalyticsPayload,
} from '../types/analytics';
import { InstitutionAnalyticsPayload } from '../types/institutionAnalytics';

export class AnalyticsService {
  // --- Student Analytics ---
  static getStudentAnalytics(
    studentIdParam?: string,
    currentUserId?: string,
    userRole: UserRole = 'STUDENT'
  ): StudentAnalyticsPayload {
    return StudentAnalyticsService.getStudentAnalytics(studentIdParam, currentUserId, userRole);
  }

  static generateStudentReport(
    reportType: 'SKILL_DEVELOPMENT' | 'CAREER_PREPARATION' | 'APPLICATION_SUMMARY',
    studentIdParam?: string,
    currentUserId?: string,
    userRole: UserRole = 'STUDENT'
  ): ReportMetadata {
    return StudentAnalyticsService.generateReport(reportType, studentIdParam, currentUserId, userRole);
  }

  // --- Industry Analytics ---
  static getIndustryAnalytics(
    industryIdParam?: string,
    userRole: UserRole = 'INDUSTRY'
  ): IndustryAnalyticsPayload {
    return IndustryAnalyticsService.getIndustryAnalytics(industryIdParam, userRole);
  }

  static generateIndustryReport(
    reportType: 'RECRUITMENT_ACTIVITY' | 'SKILL_DEMAND',
    industryIdParam?: string,
    userRole: UserRole = 'INDUSTRY'
  ): ReportMetadata {
    return IndustryAnalyticsService.generateReport(reportType, industryIdParam, userRole);
  }

  // --- Institution Analytics ---
  static async getInstitutionAnalytics(
    userRole: UserRole = 'INSTITUTION',
    institutionId?: string,
    filters?: InstitutionFilterOptions
  ): Promise<InstitutionAnalyticsPayload> {
    return InstitutionAnalyticsService.getInstitutionAnalytics(userRole, institutionId, filters);
  }

  static async generateInstitutionReport(
    reportType: 'SKILL_GAP' | 'INDUSTRY_DEMAND' | 'INTERNSHIP' | 'PLACEMENT',
    filters?: InstitutionFilterOptions,
    institutionId?: string,
    userRole: UserRole = 'INSTITUTION'
  ): Promise<ReportMetadata> {
    return InstitutionAnalyticsService.generateReport(reportType, filters, institutionId, userRole);
  }

  // --- CSV Export Helper ---
  static exportReportToCSV(report: ReportMetadata): string {
    return StudentAnalyticsService.exportReportToCSV(report);
  }

  /**
   * Browser file download trigger for CSV reports.
   */
  static triggerCSVDownload(csvContent: string, filename: string): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

export { StudentAnalyticsService, IndustryAnalyticsService, InstitutionAnalyticsService };
