import React from 'react';

export interface AdminBannerState {
  type: 'success' | 'warning' | 'error';
  message: string;
  onRetry?: () => void;
}

interface AdminActionBannerProps {
  banner: AdminBannerState | null;
  onDismiss: () => void;
}

const BANNER_STYLES: Record<AdminBannerState['type'], string> = {
  success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-50 text-amber-900 border-amber-300',
  error: 'bg-rose-50 text-rose-800 border-rose-200',
};

export const AdminActionBanner: React.FC<AdminActionBannerProps> = ({ banner, onDismiss }) => {
  if (!banner) return null;

  return (
    <div
      role={banner.type === 'success' ? 'status' : 'alert'}
      className={`p-3.5 rounded-md text-xs font-medium flex items-center justify-between gap-3 border ${BANNER_STYLES[banner.type]}`}
    >
      <span>{banner.message}</span>
      <div className="flex items-center gap-2 shrink-0">
        {banner.onRetry && (
          <button
            type="button"
            onClick={banner.onRetry}
            className="px-2.5 py-1 bg-[#1457D9] hover:bg-[#1048B8] text-white rounded text-[11px] font-semibold cursor-pointer"
          >
            Retry Sync
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          className="text-[#52627A] hover:text-[#15243D] font-bold px-1 cursor-pointer"
          aria-label="Dismiss notification"
        >
          ✕
        </button>
      </div>
    </div>
  );
};
