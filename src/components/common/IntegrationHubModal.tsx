/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import {
 Layers,
 Download,
 UploadCloud,
 CheckCircle2,
 AlertCircle,
 Clock,
 RefreshCw,
 X,
 FileText,
 FileSpreadsheet,
 Link2,
 ShieldCheck,
 Building,
 GraduationCap,
 Briefcase,
} from 'lucide-react';
import { IntegrationService } from '../../services/integrationService';
import { IntegrationConnector, ExportFormat, ImportValidationResult } from '../../types/integration';
import { Student, UserRole } from '../../types/user';

interface IntegrationHubModalProps {
 isOpen: boolean;
 onClose: () => void;
 currentUserRole: UserRole;
 studentData?: Student;
 currentUserId: string;
}

export const IntegrationHubModal: React.FC<IntegrationHubModalProps> = ({
 isOpen,
 onClose,
 currentUserRole,
 studentData,
 currentUserId,
}) => {
 const [activeTab, setActiveTab] = useState<'CONNECTORS' | 'EXPORT' | 'IMPORT'>('CONNECTORS');
 const [connectors, setConnectors] = useState<IntegrationConnector[]>(() =>
 IntegrationService.getConnectors()
 );
 const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('JSON');
 const [importJsonText, setImportJsonText] = useState<string>('');
 const [validationResult, setValidationResult] = useState<ImportValidationResult | null>(null);
 const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(
 null
 );

 const handleToggleConnector = (id: string, currentStatus: string, currentEnabled: boolean) => {
 try {
 const nextStatus = currentEnabled ? 'DISABLED' : 'CONNECTED';
 const updated = IntegrationService.updateConnectorStatus(id, nextStatus, !currentEnabled);
 setConnectors((prev) => prev.map((c) => (c.id === id ? updated : c)));
 setNotification({
 type: 'success',
 message: `Integration "${updated.name}" is now ${updated.status}.`,
 });
 setTimeout(() => setNotification(null), 4000);
 } catch (err: any) {
 setNotification({ type: 'error', message: err.message || 'Failed to update connector.' });
 }
 };

 const handleExportData = () => {
 try {
 let payload;
 if (currentUserRole === 'STUDENT' && studentData) {
 payload = IntegrationService.exportStudentPortfolio(studentData, selectedFormat);
 } else if (currentUserRole === 'INDUSTRY') {
 payload = IntegrationService.exportIndustryRecruitmentData(currentUserId, selectedFormat);
 } else {
 // Institution / Admin export
 payload = {
 entityType: 'INSTITUTION_ECOSYSTEM',
 format: selectedFormat,
 generatedAt: new Date().toISOString(),
 data: JSON.stringify({ message: 'Aggregate institution cohort analytics export' }, null, 2),
 fileName: `SkillBridge_Institution_Export_${Date.now()}.${selectedFormat.toLowerCase()}`,
 recordCount: 1,
 };
 }

 // Trigger browser download
 const mime = selectedFormat === 'JSON' ? 'application/json' : 'text/csv';
 const blob = new Blob([payload.data], { type: mime });
 const url = URL.createObjectURL(blob);
 const a = document.createElement('a');
 a.href = url;
 a.download = payload.fileName;
 document.body.appendChild(a);
 a.click();
 document.body.removeChild(a);
 URL.revokeObjectURL(url);

 setNotification({
 type: 'success',
 message: `Successfully exported ${payload.recordCount} records as ${selectedFormat}.`,
 });
 setTimeout(() => setNotification(null), 4000);
 } catch (err: any) {
 setNotification({ type: 'error', message: err.message || 'Export failed.' });
 }
 };

 const handleValidateImport = () => {
 try {
 const parsed = JSON.parse(importJsonText);
 const result = IntegrationService.validateOpportunityImportBatch(parsed);
 setValidationResult(result);
 } catch {
 setValidationResult({
 isValid: false,
 totalRecords: 0,
 validRecordsCount: 0,
 invalidRecordsCount: 1,
 errors: [{ row: 0, field: 'syntax', message: 'Malformed JSON input. Please provide a valid JSON array.' }],
 sanitizedRecords: [],
 });
 }
 };

 if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2347]/45 p-4">
      <div className="bg-white border border-[#DBE8F7] rounded-lg w-full max-w-4xl max-h-[90vh] flex flex-col shadow-md overflow-hidden text-[#15243D]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DBE8F7] bg-white">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-[#EFF6FF] border border-[#DBE8F7] rounded-lg text-[#1457D9]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#15243D] flex items-center gap-2">
                External Integrations &amp; Ecosystem Gateway
                <span className="text-[11px] px-2.5 py-0.5 rounded-md font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  SkillBridge Standard
                </span>
              </h2>
              <p className="text-xs text-[#52627A]">
                Integration boundaries, controlled data export, and batch schema validation.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close integrations modal"
            className="p-2 text-[#52627A] hover:text-[#15243D] rounded-lg hover:bg-[#F1F6FC] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-[#DBE8F7] bg-[#F8FBFE] px-6">
          <button
            type="button"
            onClick={() => setActiveTab('CONNECTORS')}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'CONNECTORS'
                ? 'border-[#1457D9] text-[#1457D9]'
                : 'border-transparent text-[#52627A] hover:text-[#15243D]'
            }`}
          >
            <Link2 className="w-4 h-4" />
            Active Connectors ({connectors.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('EXPORT')}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'EXPORT'
                ? 'border-[#1457D9] text-[#1457D9]'
                : 'border-transparent text-[#52627A] hover:text-[#15243D]'
            }`}
          >
            <Download className="w-4 h-4" />
            Authorized Data Export
          </button>
          {currentUserRole !== 'STUDENT' && (
            <button
              type="button"
              onClick={() => setActiveTab('IMPORT')}
              className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors flex items-center gap-2 cursor-pointer ${
                activeTab === 'IMPORT'
                  ? 'border-[#1457D9] text-[#1457D9]'
                  : 'border-transparent text-[#52627A] hover:text-[#15243D]'
              }`}
            >
              <UploadCloud className="w-4 h-4" />
              Batch Data Validation
            </button>
          )}
        </div>

        {/* Notification banner */}
        {notification && (
          <div
            className={`px-6 py-3 text-xs flex items-center gap-2 ${
              notification.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-b border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-b border-rose-200'
            }`}
          >
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            )}
            {notification.message}
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-[#F8FBFE]">
          {activeTab === 'CONNECTORS' && (
            <div className="space-y-4">
              <div className="p-4 bg-white border border-[#DBE8F7] rounded-lg text-xs text-[#4B5F7B] flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#1457D9] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[#15243D]">Server-Managed Integration Boundaries</p>
                  <p className="text-[#52627A] mt-0.5 leading-relaxed">
                    External credentials are maintained server-side. Connectors establish scoped data boundaries
                    without granting external services direct write privileges to Firestore.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {connectors.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 bg-white border border-[#DBE8F7] rounded-lg flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h4 className="text-sm font-semibold text-[#15243D]">{c.name}</h4>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${
                            c.status === 'CONNECTED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-[#F1F6FC] text-[#52627A] border-[#DBE8F7]'
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#52627A] line-clamp-2 leading-relaxed">{c.description}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {c.supportedEntities.map((ent) => (
                          <span
                            key={ent}
                            className="text-[11px] px-2 py-0.5 bg-[#F8FBFE] border border-[#DBE8F7] rounded text-[#4B5F7B] font-mono"
                          >
                            {ent}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#DBE8F7] flex items-center justify-between">
                      <span className="text-[11px] text-[#52627A] flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {c.lastSyncAt ? `Synced ${new Date(c.lastSyncAt).toLocaleTimeString()}` : 'Never synced'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleConnector(c.id, c.status, c.enabled)}
                        className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                          c.enabled
                            ? 'bg-[#F1F6FC] hover:bg-[#DBE8F7] text-[#15243D] border border-[#DBE8F7]'
                            : 'bg-[#1457D9] hover:bg-[#1048B8] text-white'
                        }`}
                      >
                        {c.enabled ? 'Disconnect' : 'Connect'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'EXPORT' && (
            <div className="space-y-6">
              <div className="p-4 bg-white border border-[#DBE8F7] rounded-lg">
                <h4 className="text-sm font-semibold text-[#15243D] mb-1">Authorized Data Portability</h4>
                <p className="text-xs text-[#52627A] leading-relaxed">
                  Export authorized records under your profile or organization in standard JSON or CSV formats for
                  audits, academic portfolios, and institutional record-keeping.
                </p>
              </div>

              <div className="space-y-3">
                <label className="text-xs font-semibold text-[#15243D]">Select Export Format</label>
                <div className="grid grid-cols-2 gap-4 max-w-md">
                  <button
                    type="button"
                    onClick={() => setSelectedFormat('JSON')}
                    className={`p-3 rounded-lg border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                      selectedFormat === 'JSON'
                        ? 'bg-[#EFF6FF] border-[#1457D9] text-[#1457D9]'
                        : 'bg-white border-[#DBE8F7] text-[#52627A] hover:text-[#15243D]'
                    }`}
                  >
                    <FileText className="w-5 h-5 text-[#1457D9]" />
                    <div>
                      <div className="text-xs font-semibold text-[#15243D]">Standard JSON</div>
                      <div className="text-[11px] text-[#52627A]">Full schema &amp; metadata</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedFormat('CSV')}
                    className={`p-3 rounded-lg border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                      selectedFormat === 'CSV'
                        ? 'bg-[#EFF6FF] border-[#1457D9] text-[#1457D9]'
                        : 'bg-white border-[#DBE8F7] text-[#52627A] hover:text-[#15243D]'
                    }`}
                  >
                    <FileSpreadsheet className="w-5 h-5 text-[#1457D9]" />
                    <div>
                      <div className="text-xs font-semibold text-[#15243D]">Tabular CSV</div>
                      <div className="text-[11px] text-[#52627A]">Spreadsheet compatible</div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleExportData}
                  className="px-5 py-2.5 bg-[#1457D9] hover:bg-[#1048B8] text-white text-xs font-semibold rounded-lg flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Generate &amp; Download {selectedFormat} Export
                </button>
              </div>
            </div>
          )}

          {activeTab === 'IMPORT' && (
            <div className="space-y-4">
              <div className="p-4 bg-white border border-[#DBE8F7] rounded-lg text-xs text-[#4B5F7B]">
                <p className="font-semibold text-[#15243D] mb-1">Batch Opportunity Schema Validator</p>
                <p className="text-[#52627A] leading-relaxed">
                  Paste raw JSON batch arrays to validate required skills, scoring thresholds, and company parameters
                  before importing. All imported opportunities start in DRAFT status for review.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#15243D] block mb-1.5">JSON Payload</label>
                <textarea
                  value={importJsonText}
                  onChange={(e) => setImportJsonText(e.target.value)}
                  placeholder={`[\n  {\n    "title": "Cloud Backend Intern",\n    "company": "Tech Innovations Ltd",\n    "type": "INTERNSHIP",\n    "location": "Bengaluru",\n    "requiredSkills": [\n      {"name": "Node.js", "score": 75},\n      {"name": "TypeScript", "score": 80}\n    ]\n  }\n]`}
                  className="w-full h-40 bg-white border border-[#DBE8F7] rounded-lg p-3 font-mono text-xs text-[#15243D] focus:outline-none focus:border-[#1457D9] focus:ring-2 focus:ring-[#1457D9]/15"
                />
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleValidateImport}
                  className="px-4 py-2 bg-[#1457D9] hover:bg-[#1048B8] text-white text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Validate Batch Schema
                </button>
              </div>

              {validationResult && (
                <div
                  className={`p-4 rounded-lg border ${
                    validationResult.isValid
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold">
                      {validationResult.isValid
                        ? `Validation Passed: ${validationResult.validRecordsCount} valid records ready.`
                        : `Validation Issues Detected: ${validationResult.errors.length} errors found.`}
                    </span>
                  </div>
                  {validationResult.errors.length > 0 && (
                    <ul className="text-xs space-y-1 list-disc pl-4 text-rose-700">
                      {validationResult.errors.map((err, idx) => (
                        <li key={idx}>
                          Row {err.row}: <span className="font-semibold">{err.field}</span>: {err.message}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#DBE8F7] bg-white flex items-center justify-between">
          <span className="text-[11px] text-[#52627A]">
            SkillBridge Integrations
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-[#F1F6FC] text-[#15243D] border border-[#DBE8F7] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Close Gateway
          </button>
        </div>
      </div>
    </div>
  );
};
