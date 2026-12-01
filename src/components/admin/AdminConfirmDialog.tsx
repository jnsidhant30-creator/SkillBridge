/**
 * AdminConfirmDialog Component
 * SkillBridge Platform
 *
 * Accessible confirmation dialog for sensitive administrative actions.
 * Supports required reason inputs for rejections and suspensions.
 */

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, X, ShieldAlert, Loader2 } from 'lucide-react';

interface AdminConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'primary' | 'success';
  requireReason?: boolean;
  reasonLabel?: string;
  reasonPlaceholder?: string;
  isLoading?: boolean;
  onConfirm: (reason?: string) => void;
  onCancel: () => void;
}

export const AdminConfirmDialog: React.FC<AdminConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  requireReason = false,
  reasonLabel = 'Reason (Required)',
  reasonPlaceholder = 'Please explain the reason for this administrative decision...',
  isLoading = false,
  onConfirm,
  onCancel,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (requireReason && (!reason || reason.trim().length < 5)) {
      setError('Please provide a specific reason (at least 5 characters).');
      return;
    }
    setError('');
    onConfirm(reason.trim());
  };

  const getVariantStyles = () => {
    switch (variant) {
      case 'danger':
        return {
          icon: <ShieldAlert className="w-6 h-6 text-rose-600" />,
          iconBg: 'bg-rose-50 text-rose-600 border-rose-200',
          btn: 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs',
        };
      case 'warning':
        return {
          icon: <AlertTriangle className="w-5 h-5 text-amber-700" />,
          iconBg: 'bg-amber-50 text-amber-700 border-amber-200',
          btn: 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs',
        };
      case 'success':
        return {
          icon: <CheckCircle2 className="w-5 h-5 text-emerald-700" />,
          iconBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          btn: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs',
        };
      default:
        return {
          icon: <CheckCircle2 className="w-5 h-5 text-[#1457D9]" />,
          iconBg: 'bg-[#EFF6FF] text-[#1457D9] border-[#DBE8F7]',
          btn: 'bg-[#1457D9] hover:bg-[#1048B8] text-white shadow-xs',
        };
    }
  };

  const styles = getVariantStyles();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F2347]/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="bg-white rounded-lg max-w-lg w-full p-6 shadow-md border border-[#DBE8F7] relative"
      >
        <button
          onClick={onCancel}
          disabled={isLoading}
          className="absolute top-4 right-4 text-[#52627A] hover:text-[#15243D] p-1.5 rounded-lg transition-colors cursor-pointer"
          aria-label="Close dialog"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-start gap-3.5">
          <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border ${styles.iconBg}`}>
            {styles.icon}
          </div>
          <div className="flex-1 pr-6">
            <h3 className="text-base font-bold text-[#15243D]">{title}</h3>
            <p className="text-xs sm:text-sm text-[#52627A] mt-1 leading-relaxed">{message}</p>
          </div>
        </div>

        {requireReason && (
          <div className="mt-4 space-y-1.5">
            <label htmlFor="admin-confirm-reason" className="block text-xs font-semibold text-[#15243D]">{reasonLabel}</label>
            <textarea
              id="admin-confirm-reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError('');
              }}
              placeholder={reasonPlaceholder}
              className="w-full text-xs sm:text-sm p-3 rounded-lg border border-[#DBE8F7] text-[#15243D] placeholder-[#8A97AA] focus:outline-none focus:border-[#1457D9] focus:ring-2 focus:ring-[#1457D9]/15 resize-none transition-colors"
            />
            {error && <p className="text-[11px] text-rose-600 font-semibold">{error}</p>}
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-[#EDF3FA] flex flex-col-reverse sm:flex-row gap-2.5 sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="px-4 py-2 rounded-lg border border-[#DBE8F7] bg-white hover:bg-[#F1F6FC] font-semibold text-xs text-[#4B5F7B] hover:text-[#15243D] transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isLoading || (requireReason && reason.trim().length < 5)}
            className={`flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg font-semibold text-xs transition-colors cursor-pointer ${
              requireReason && reason.trim().length < 5 ? 'opacity-50 cursor-not-allowed bg-slate-200 text-slate-500' : styles.btn
            }`}
          >
            {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
