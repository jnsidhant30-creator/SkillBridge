import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { CertificationService } from '../../services/certificationService';
import { Certification, CertificationStatus } from '../../types/certification';
import { Student } from '../../types/user';
import { sanitizeExternalUrl } from '../../lib/urlSafety';

interface StudentCertificationsViewProps {
  student: Student;
  onOpenPassport: () => void;
}

function renderStatusBadge(status: CertificationStatus) {
  switch (status) {
    case 'VERIFIED':
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
          <CheckCircle2 className="w-3 h-3" />
          <span>Institution Verified</span>
        </span>
      );
    case 'PENDING_VERIFICATION':
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
          <Clock className="w-3 h-3" />
          <span>Pending Verification</span>
        </span>
      );
    case 'REJECTED':
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
          <XCircle className="w-3 h-3" />
          <span>Rejected</span>
        </span>
      );
    case 'REVOKED':
      return (
        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-300 text-[10px] font-bold">
          <ShieldAlert className="w-3 h-3" />
          <span>Revoked</span>
        </span>
      );
    default:
      return (
        <span className="text-[10px] bg-slate-100 text-[#52627A] px-2 py-0.5 rounded font-semibold">
          Self-Reported (Unverified)
        </span>
      );
  }
}

export const StudentCertificationsView: React.FC<StudentCertificationsViewProps> = ({
  student,
  onOpenPassport,
}) => {
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [requestingId, setRequestingId] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [issuer, setIssuer] = useState('');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [credentialUrl, setCredentialUrl] = useState('');
  const [skills, setSkills] = useState('');

  const loadCertifications = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await CertificationService.fetchCertifications(student.uid);
      setCertifications(list);
    } catch (err: any) {
      setError(err?.message || 'Unable to load certifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (student?.uid) {
      loadCertifications();
    }
  }, [student?.uid]);

  const handleAddCert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !issuer.trim()) return;

    setSubmitting(true);
    setActionError(null);
    try {
      await CertificationService.addCertificationAsync({
        studentId: student.uid,
        name: name.trim(),
        issuingOrganization: issuer.trim(),
        issueDate: issueDate || new Date().toISOString().slice(0, 10),
        ...(credentialUrl.trim() ? { credentialUrl: credentialUrl.trim() } : {}),
        skillsSupported: skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setName('');
      setIssuer('');
      setCredentialUrl('');
      setSkills('');
      setShowAddForm(false);
      await loadCertifications();
    } catch (err: any) {
      setActionError(err?.message || 'Failed to save certificate.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestVerification = async (certId: string) => {
    setRequestingId(certId);
    setActionError(null);
    try {
      await CertificationService.requestVerificationAsync(certId);
      await loadCertifications();
    } catch (err: any) {
      setActionError(err?.message || 'Failed to request verification.');
    } finally {
      setRequestingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white p-5 rounded-lg border border-[#DBE8F7] shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-xl font-bold text-[#15243D]">
              Certifications &amp; Credential Verification
            </h1>
          </div>
          <p className="text-xs text-[#52627A] mt-1">
            Self-reported external certificates remain unverified until reviewed and signed by your verified institution.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-4 py-2 rounded-lg bg-[#1457D9] hover:bg-[#1048B8] shadow-xs text-white font-semibold text-xs transition flex items-center space-x-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Certification</span>
          </button>
          <button
            type="button"
            onClick={onOpenPassport}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition flex items-center space-x-1.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Digital Skill Passport</span>
          </button>
        </div>
      </div>

      {actionError && (
        <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleAddCert}
          className="bg-white rounded-lg border border-[#DBE8F7] p-5 shadow-sm space-y-4 text-xs"
        >
          <h3 className="font-bold text-sm text-[#15243D]">
            Record New Industry / Academic Certificate
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="font-semibold text-[#15243D] block mb-1">
                Certificate Name *
              </label>
              <input
                type="text"
                placeholder="e.g. AWS Certified Cloud Practitioner"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg text-[#15243D]"
              />
            </div>
            <div>
              <label className="font-semibold text-[#15243D] block mb-1">
                Issuing Organization *
              </label>
              <input
                type="text"
                placeholder="e.g. Amazon Web Services"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                required
                className="w-full px-3 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg text-[#15243D]"
              />
            </div>
            <div>
              <label className="font-semibold text-[#15243D] block mb-1">
                Issue Date
              </label>
              <input
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg text-[#15243D]"
              />
            </div>
            <div>
              <label className="font-semibold text-[#15243D] block mb-1">
                Credential Verification URL (optional)
              </label>
              <input
                type="url"
                placeholder="https://..."
                value={credentialUrl}
                onChange={(e) => setCredentialUrl(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg text-[#15243D]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold text-[#15243D] block mb-1">
                Validated Skills (comma-separated)
              </label>
              <input
                type="text"
                placeholder="e.g. Cloud Architecture, IAM, S3"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                className="w-full px-3 py-2 bg-[#F8FBFE] border border-slate-300 rounded-lg text-[#15243D]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-[#15243D] font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded-lg bg-[#1457D9] text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save Certificate'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="bg-white rounded-lg border border-[#DBE8F7] p-8 text-center text-xs text-[#52627A] flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-[#1457D9]" />
          <span>Loading your certifications...</span>
        </div>
      ) : error ? (
        <div role="alert" className="bg-rose-50 border border-rose-200 rounded-lg p-5 text-xs text-rose-800 flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadCertifications}
            className="px-3 py-1.5 bg-[#1457D9] text-white rounded-md font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : certifications.length === 0 ? (
        <div className="bg-white rounded-lg border border-[#DBE8F7] p-8 text-center space-y-2">
          <Award className="w-8 h-8 text-[#52627A] mx-auto" />
          <p className="text-sm font-semibold text-[#15243D]">No certifications added yet</p>
          <p className="text-xs text-[#52627A]">
            Add external certificates to submit them for verification by your affiliated institution.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {certifications.map((cert) => {
            const safeUrl = sanitizeExternalUrl(cert.credentialUrl);
            return (
              <div
                key={cert.id}
                className="bg-white rounded-lg border border-[#DBE8F7] p-5 shadow-sm space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="p-2 bg-[#EAF4FF] text-[#1457D9] rounded-lg">
                      <Award className="w-5 h-5" />
                    </span>
                    {renderStatusBadge(cert.status)}
                  </div>

                  <h3 className="font-bold text-sm text-[#15243D]">{cert.name}</h3>
                  <p className="text-xs text-[#52627A]">{cert.issuingOrganization}</p>

                  {cert.verificationNotes && (
                    <p className="text-[11px] text-[#52627A] bg-[#F8FBFE] border border-[#DBE8F7] rounded p-2">
                      {cert.verificationNotes}
                    </p>
                  )}

                  {cert.skillsSupported && cert.skillsSupported.length > 0 && (
                    <div className="pt-1">
                      <span className="text-[11px] font-semibold text-[#52627A] block mb-1">
                        Claimed Skills:
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {cert.skillsSupported.map((s: string) => (
                          <span
                            key={s}
                            className="px-1.5 py-0.5 bg-slate-100 text-[#15243D] rounded text-[10px] font-medium"
                          >
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-[#DBE8F7] space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-[#52627A]">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      Issued: {cert.issueDate || 'Not set'}
                    </span>
                    {safeUrl && (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#1457D9] hover:underline font-semibold"
                      >
                        <span>Credential</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {(cert.status === 'SELF_DECLARED' || cert.status === 'REJECTED') && (
                    <button
                      type="button"
                      disabled={requestingId === cert.id}
                      onClick={() => handleRequestVerification(cert.id)}
                      className="w-full py-1.5 px-3 rounded bg-[#EFF6FF] hover:bg-[#DCEBFF] border border-[#DBE8F7] text-[#1457D9] text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>
                        {requestingId === cert.id
                          ? 'Submitting Request...'
                          : 'Request Institutional Verification'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
