/**
 * AdminLoadingState Component
 * SkillBridge Platform
 *
 * Professional skeleton loader for metric cards and tables.
 */

import React from 'react';

interface AdminLoadingStateProps {
  rows?: number;
  type?: 'table' | 'cards' | 'chart';
}

export const AdminLoadingState: React.FC<AdminLoadingStateProps> = ({ rows = 5, type = 'table' }) => {
  if (type === 'cards') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white rounded-lg p-5 border border-[#DBE8F7] shadow-2xs">
            <div className="flex justify-between items-start">
              <div className="space-y-2">
                <div className="h-3 w-20 bg-[#EFF6FF] rounded" />
                <div className="h-7 w-16 bg-[#DBE8F7] rounded-md" />
              </div>
              <div className="w-10 h-10 bg-[#EFF6FF] rounded-lg border border-[#DBE8F7]" />
            </div>
            <div className="h-3 w-32 bg-[#F1F6FC] rounded mt-4" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg border border-[#DBE8F7] p-6 space-y-4 shadow-2xs">
      <div className="flex justify-between items-center pb-4 border-b border-[#EDF3FA]">
        <div className="h-5 w-40 bg-[#DBE8F7] rounded-md" />
        <div className="h-9 w-32 bg-[#F1F6FC] rounded-md border border-[#DBE8F7]" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="flex items-center justify-between py-2.5 border-b border-[#EDF3FA] last:border-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] border border-[#DBE8F7] shrink-0" />
              <div className="space-y-1.5">
                <div className="h-4 w-44 bg-[#DBE8F7] rounded-md" />
                <div className="h-3 w-28 bg-[#F1F6FC] rounded" />
              </div>
            </div>
            <div className="h-6 w-20 bg-[#EFF6FF] rounded" />
            <div className="h-8 w-24 bg-[#DBE8F7] rounded-md hidden sm:block" />
          </div>
        ))}
      </div>
    </div>
  );
};
