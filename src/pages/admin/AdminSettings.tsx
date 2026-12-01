/**
 * AdminSettings Page (Platform Configuration)
 * SkillBridge Platform
 *
 * Operational platform configuration: support contacts, maintenance mode,
 * accreditation policies, and paging preferences.
 */

import React, { useEffect, useState } from 'react';
import {
  Settings,
  ShieldCheck,
  AlertTriangle,
  Save,
  CheckCircle2,
  Mail,
  Phone,
  Sliders,
} from 'lucide-react';
import { AdminService } from '../../services/adminService';
import { AdminPlatformSettings } from '../../types/admin';
import { AdminLoadingState } from '../../components/admin/AdminLoadingState';
import { useFirebaseAuth } from '../../context/AuthContext';

export const AdminSettings: React.FC = () => {
  const { currentUser } = useFirebaseAuth();
  const [settings, setSettings] = useState<AdminPlatformSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    AdminService.getPlatformSettings()
      .then(setSettings)
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    setMessage(null);

    try {
      const actorUid = currentUser?.uid || 'admin';
      const res = await AdminService.updatePlatformSettings(settings, actorUid);
      if (res.success) {
        setMessage({ type: 'success', text: 'Platform configuration updated and audited successfully.' });
      } else {
        setMessage({ type: 'error', text: res.error || 'Failed to update settings.' });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Error communicating with database.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return <AdminLoadingState rows={4} />;
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-[#15243D] tracking-tight">Platform Operational Settings</h2>
        <p className="text-xs text-[#52627A] mt-0.5">
          Configure statewide support contacts, registration policies, and maintenance mode parameters.
        </p>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-md text-xs font-medium flex items-center justify-between border ${
            message.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <span>{message.text}</span>
          <button onClick={() => setMessage(null)} className="text-[#52627A] hover:text-[#52627A] font-bold ml-4">✕</button>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-5">
        {/* Card 1: Branding & Support Contact */}
        <div className="bg-white rounded-lg border border-[#DBE8F7] p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 pb-2.5 border-b border-[#DBE8F7]">
            <Mail className="w-4 h-4 text-[#15243D]" />
            <h3 className="text-sm font-semibold text-[#15243D]">Platform Identity & Public Support</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
            <div>
              <label className="block font-medium text-[#15243D] mb-1">Platform Official Title</label>
              <input
                type="text"
                required
                value={settings.platformName}
                onChange={(e) => setSettings({ ...settings, platformName: e.target.value })}
                className="w-full p-2 rounded-md border border-slate-300 focus:outline-hidden focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block font-medium text-[#15243D] mb-1">Support Official Email</label>
              <input
                type="email"
                required
                value={settings.supportEmail}
                onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                className="w-full p-2 rounded-md border border-slate-300 focus:outline-hidden focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block font-medium text-[#15243D] mb-1">Helpline Phone Number</label>
              <input
                type="text"
                value={settings.contactPhone || ''}
                onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
                className="w-full p-2 rounded-md border border-slate-300 focus:outline-hidden focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block font-medium text-[#15243D] mb-1">Default Records Paging Size</label>
              <select
                value={settings.defaultPaginationSize}
                onChange={(e) => setSettings({ ...settings, defaultPaginationSize: Number(e.target.value) })}
                className="w-full p-2 rounded-md border border-slate-300 focus:outline-hidden focus:ring-1 focus:ring-slate-900"
              >
                <option value={10}>10 items per page</option>
                <option value={20}>20 items per page</option>
                <option value={50}>50 items per page</option>
              </select>
            </div>
          </div>
        </div>

        {/* Card 2: Accreditation & Verification Policies */}
        <div className="bg-white rounded-lg border border-[#DBE8F7] p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 pb-2.5 border-b border-[#DBE8F7]">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-semibold text-[#15243D]">Regulatory Accreditation Policies</h3>
          </div>

          <div className="space-y-2.5 text-xs">
            <label className="flex items-start gap-3 p-3 rounded-md border border-[#DBE8F7] hover:bg-[#F8FBFE] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.requireInstitutionApproval}
                onChange={(e) => setSettings({ ...settings, requireInstitutionApproval: e.target.checked })}
                className="mt-0.5 rounded text-[#15243D] focus:ring-slate-900"
              />
              <div>
                <span className="font-semibold text-[#15243D] block">Require Strict Institutional Accreditation</span>
                <span className="text-[#52627A] block text-[11px] mt-0.5">
                  Academic institution accounts must be manually accredited by a platform administrator before granting candidate verification authority.
                </span>
              </div>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-md border border-[#DBE8F7] hover:bg-[#F8FBFE] cursor-pointer">
              <input
                type="checkbox"
                checked={settings.requireIndustryApproval}
                onChange={(e) => setSettings({ ...settings, requireIndustryApproval: e.target.checked })}
                className="mt-0.5 rounded text-[#15243D] focus:ring-slate-900"
              />
              <div>
                <span className="font-semibold text-[#15243D] block">Require Corporate Partner Approval</span>
                <span className="text-[#52627A] block text-[11px] mt-0.5">
                  Industry recruiter accounts remain in pending state until company identity and employment sponsorship are vetted.
                </span>
              </div>
            </label>
          </div>
        </div>

        {/* Card 3: Maintenance Notice */}
        <div className="bg-white rounded-lg border border-[#DBE8F7] p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 pb-2.5 border-b border-[#DBE8F7]">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <h3 className="text-sm font-semibold text-[#15243D]">Maintenance Notice</h3>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.maintenanceMode}
                onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
                className="rounded text-[#15243D] focus:ring-slate-900"
              />
              <span className="font-semibold text-[#15243D]">Display Scheduled Maintenance Notice</span>
            </label>

            {settings.maintenanceMode && (
              <div>
                <label className="block font-medium text-[#15243D] mb-1">Banner Announcement Text</label>
                <textarea
                  rows={2}
                  value={settings.maintenanceMessage || ''}
                  onChange={(e) => setSettings({ ...settings, maintenanceMessage: e.target.value })}
                  placeholder="Platform will undergo maintenance..."
                  className="w-full p-2 rounded-md border border-slate-300 focus:outline-hidden focus:ring-1 focus:ring-slate-900 resize-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* Submit Bar */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-[#1457D9] hover:bg-[#1048B8] text-white rounded-lg text-xs font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving & Auditing...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
