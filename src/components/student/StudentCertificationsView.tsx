import React, { useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { CertificationService } from '../../services/certificationService';
import { Certification } from '../../types/certification';
import { Student } from '../../types/user';

interface StudentCertificationsViewProps {
  student: Student;
  onOpenPassport: () => void;
}

export const StudentCertificationsView: React.FC<StudentCertificationsViewProps> = ({
  student,
  onOpenPassport,
}) => {
  const [certifications, setCertifications] = useState<Certification[]>(
    CertificationService.getCertifications(student.uid)
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [issuer, setIssuer] = useState('Oracle / Coursera / AWS');
  const [skills, setSkills] = useState('Java, Spring Boot');

  const handleAddCert = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    CertificationService.addCertification({
      studentId: student.uid,
      name: name.trim(),
      issuingOrganization: issuer.trim(),
      issueDate: '2026-05-15',
      skillsSupported: skills.split(',').map((s) => s.trim()).filter(Boolean),
    });

    setCertifications(CertificationService.getCertifications(student.uid));
    setName('');
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-xl font-bold text-slate-900">
              Verified Certifications & Accreditations
            </h1>
            <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-xs font-semibold">
              Step 2A
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Industry and academic certifications validated with tamper-evident credential identifiers (5% of matching formula).
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs transition flex items-center space-x-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add Certification</span>
          </button>
          <button
            onClick={onOpenPassport}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition flex items-center space-x-1.5 shadow-sm"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Digital Skill Passport</span>
          </button>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddCert}
          className="bg-white rounded-xl border border-indigo-200 p-5 shadow-sm space-y-4 text-xs"
        >
          <h3 className="font-bold text-sm text-slate-900">
            Record New Industry / Academic Certificate
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Certificate Name *
              </label>
              <input
                type="text"
                placeholder="e.g. AWS Certified Cloud Practitioner"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Issuing Organization
              </label>
              <input
                type="text"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1">
                Validated Skills (comma-separated)
              </label>
              <input
                type="text"
                value={skills}
                onChange={(e) => setSkills(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold"
            >
              Save Certificate
            </button>
          </div>
        </form>
      )}

      {/* Grid of Certifications */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {certifications.map((cert) => (
          <div
            key={cert.id}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3 flex flex-col justify-between"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="p-2 bg-indigo-50 text-indigo-700 rounded-lg">
                  <Award className="w-5 h-5" />
                </span>
                {cert.status === 'VERIFIED' ? (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Verified</span>
                  </span>
                ) : (
                  <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                    {cert.status.replace('_', ' ')}
                  </span>
                )}
              </div>

              <h3 className="font-bold text-sm text-slate-900">{cert.name}</h3>
              <p className="text-xs text-slate-500">{cert.issuingOrganization}</p>

              {cert.skillsSupported && cert.skillsSupported.length > 0 && (
                <div className="pt-2">
                  <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                    Accredited Skills:
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {cert.skillsSupported.map((s: string) => (
                      <span
                        key={s}
                        className="px-1.5 py-0.2 bg-slate-100 text-slate-700 rounded text-[10px] font-medium"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                Issued: {cert.issueDate || '2026-05'}
              </span>
              <span className="font-mono text-[10px]">
                ID: {cert.id.toUpperCase()}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
