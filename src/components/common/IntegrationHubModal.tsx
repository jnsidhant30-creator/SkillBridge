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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-800 bg-slate-900/80">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                External Integrations & Ecosystem Gateway
                <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  SkillBridge Standard
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Secure integration boundaries, controlled data export, and authoritative batch validation.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-slate-800 bg-slate-950/40 px-6">
          <button
            onClick={() => setActiveTab('CONNECTORS')}
            className={`py-3.5 px-4 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'CONNECTORS'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Link2 className="w-4 h-4" />
            Active Connectors ({connectors.length})
          </button>
          <button
            onClick={() => setActiveTab('EXPORT')}
            className={`py-3.5 px-4 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'EXPORT'
                ? 'border-indigo-500 text-indigo-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Download className="w-4 h-4" />
            Authorized Data Export
          </button>
          {currentUserRole !== 'STUDENT' && (
            <button
              onClick={() => setActiveTab('IMPORT')}
              className={`py-3.5 px-4 text-xs font-semibold border-b-2 transition flex items-center gap-2 ${
                activeTab === 'IMPORT'
                  ? 'border-indigo-500 text-indigo-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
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
                ? 'bg-emerald-500/10 text-emerald-300 border-b border-emerald-500/20'
                : 'bg-rose-500/10 text-rose-300 border-b border-rose-500/20'
            }`}
          >
            {notification.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            {notification.message}
          </div>
        )}

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-slate-900">
          {activeTab === 'CONNECTORS' && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-800/40 border border-slate-700/50 rounded-xl text-xs text-slate-300 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-200">Zero Secret Leakage Architecture</p>
                  <p className="text-slate-400 mt-0.5">
                    External API keys are strictly maintained server-side. Connectors establish clean data boundaries
                    without granting external services direct write privileges to Firestore.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {connectors.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 bg-slate-800/60 border border-slate-700/60 rounded-xl flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h4 className="text-sm font-semibold text-white">{c.name}</h4>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            c.status === 'CONNECTED'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : 'bg-slate-700 text-slate-400 border-slate-600'
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 line-clamp-2">{c.description}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {c.supportedEntities.map((ent) => (
                          <span
                            key={ent}
                            className="text-[10px] px-2 py-0.5 bg-slate-900 border border-slate-700/60 rounded text-slate-300 font-mono"
                          >
                            {ent}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-700/40 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {c.lastSyncAt ? `Synced ${new Date(c.lastSyncAt).toLocaleTimeString()}` : 'Never synced'}
                      </span>
                      <button
                        onClick={() => handleToggleConnector(c.id, c.status, c.enabled)}
                        className={`text-xs px-3 py-1.5 rounded-lg font-medium transition ${
                          c.enabled
                            ? 'bg-slate-700 hover:bg-slate-600 text-slate-200'
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white'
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
              <div className="p-4 bg-slate-800/40 border border-slate-700/50 rounded-xl">
                <h4 className="text-sm font-semibold text-white mb-1">Authorized Data Portability</h4>
                <p className="text-xs text-slate-400">
                  Export authorized records under your profile/organization in open standards (JSON or CSV) for
                  external audits, academic portfolios, and record-keeping.
                </p>
              </div>

              <div className="space-y-3">
                <label className="text-xs font-semibold text-slate-300">Select Export Format</label>
                <div className="grid grid-cols-2 gap-4 max-w-md">
                  <button
                    onClick={() => setSelectedFormat('JSON')}
                    className={`p-3 rounded-xl border text-left flex items-center gap-3 transition ${
                      selectedFormat === 'JSON'
                        ? 'bg-indigo-500/10 border-indigo-500 text-indigo-300'
                        : 'bg-slate-800/40 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <FileText className="w-5 h-5 text-indigo-400" />
                    <div>
                      <div className="text-xs font-bold">Standard JSON</div>
                      <div className="text-[10px] text-slate-400">Full schema & metadata</div>
                    </div>
                  </button>

                  <button
                    onClick={() => setSelectedFormat('CSV')}
                    className={`p-3 rounded-xl border text-left flex items-center gap-3 transition ${
                      selectedFormat === 'CSV'
                        ? 'bg-indigo-500/10 border-indigo-500 text-indigo-300'
                        : 'bg-slate-800/40 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <FileSpreadsheet className="w-5 h-5 text-indigo-400" />
                    <div>
                      <div className="text-xs font-bold">Tabular CSV</div>
                      <div className="text-[10px] text-slate-400">Spreadsheet compatible</div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={handleExportData}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-600/20 transition"
                >
                  <Download className="w-4 h-4" />
                  Generate & Download {selectedFormat} Export
                </button>
              </div>
            </div>
          )}

          {activeTab === 'IMPORT' && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-800/40 border border-slate-700/50 rounded-xl text-xs text-slate-300">
                <p className="font-medium text-slate-200 mb-1">Batch Opportunity Schema Validator</p>
                <p className="text-slate-400">
                  Paste raw JSON batch arrays to validate required skills, scoring thresholds, and company parameters
                  before importing. All imported opportunities automatically land in DRAFT status for enterprise review.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1.5">JSON Payload</label>
                <textarea
                  value={importJsonText}
                  onChange={(e) => setImportJsonText(e.target.value)}
                  placeholder={`[\n  {\n    "title": "Cloud Backend Intern",\n    "company": "Tech Innovations Ltd",\n    "type": "INTERNSHIP",\n    "location": "Bengaluru",\n    "requiredSkills": [\n      {"name": "Node.js", "score": 75},\n      {"name": "TypeScript", "score": 80}\n    ]\n  }\n]`}
                  className="w-full h-40 bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-xs text-slate-300 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleValidateImport}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl flex items-center gap-2 transition"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Validate Batch Schema
                </button>
              </div>

              {validationResult && (
                <div
                  className={`p-4 rounded-xl border ${
                    validationResult.isValid
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                      : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold">
                      {validationResult.isValid
                        ? `Validation Passed: ${validationResult.validRecordsCount} valid records ready.`
                        : `Validation Issues Detected: ${validationResult.errors.length} errors found.`}
                    </span>
                  </div>
                  {validationResult.errors.length > 0 && (
                    <ul className="text-xs space-y-1 list-disc pl-4 text-rose-300">
                      {validationResult.errors.map((err, idx) => (
                        <li key={idx}>
                          Row {err.row}: <span className="font-semibold">{err.field}</span> — {err.message}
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
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/80 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            SkillBridge v1.18 • Independent Architecture
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition"
          >
            Close Gateway
          </button>
        </div>
      </div>
    </div>
  );
};
