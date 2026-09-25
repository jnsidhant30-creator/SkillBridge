/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type IntegrationCategory =
  | 'LMS'
  | 'JOB_BOARD'
  | 'UNIVERSITY_ERP'
  | 'CERTIFICATION_PROVIDER'
  | 'CALENDAR'
  | 'MEETING_PLATFORM'
  | 'DOCUMENT_VERIFICATION'
  | 'PLACEMENT_SYSTEM';

export type IntegrationStatus =
  | 'NOT_CONFIGURED'
  | 'CONNECTED'
  | 'DISCONNECTED'
  | 'ERROR'
  | 'DISABLED';

export interface IntegrationConnector {
  id: string;
  name: string;
  category: IntegrationCategory;
  description: string;
  status: IntegrationStatus;
  enabled: boolean;
  endpointUrl?: string;
  lastSyncAt?: string;
  lastSyncStatus?: 'SUCCESS' | 'PARTIAL' | 'FAILED';
  recordsSyncedCount?: number;
  syncErrors?: string[];
  supportedEntities: string[];
  createdAt: string;
  updatedAt: string;
}

export type ExportFormat = 'JSON' | 'CSV';

export interface ExportPayload {
  entityType: string;
  format: ExportFormat;
  generatedAt: string;
  data: string; // JSON string or CSV formatted text
  fileName: string;
  recordCount: number;
}

export interface ImportValidationIssue {
  row: number;
  field: string;
  message: string;
  rawData?: any;
}

export interface ImportValidationResult {
  isValid: boolean;
  totalRecords: number;
  validRecordsCount: number;
  invalidRecordsCount: number;
  errors: ImportValidationIssue[];
  sanitizedRecords: any[];
}
