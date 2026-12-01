/**
 * AdminDataTable Component
 * SkillBridge Platform
 *
 * Responsive, accessible data table with integrated search, filter bars,
 * sorting, pagination, empty state, and action slots.
 */

import React, { useState } from 'react';
import { Search, ChevronLeft, ChevronRight, ArrowUpDown, Filter } from 'lucide-react';
import { AdminEmptyState } from './AdminEmptyState';

export interface Column<T> {
  key: string;
  header: string;
  render?: (item: T) => React.ReactNode;
  sortable?: boolean;
  className?: string;
}

interface AdminDataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (item: T) => string;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  filtersSlot?: React.ReactNode;
  actionsSlot?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  pageSize?: number;
}

export function AdminDataTable<T>({
  data,
  columns,
  keyExtractor,
  searchPlaceholder = 'Search records...',
  searchValue,
  onSearchChange,
  filtersSlot,
  actionsSlot,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search criteria or filters.',
  pageSize = 10,
}: AdminDataTableProps<T>) {
  const [currentPage, setCurrentPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const filteredData = React.useMemo(() => {
    if (!searchValue || !searchValue.trim()) return data;
    const term = searchValue.toLowerCase().trim();
    return data.filter((item: any) => {
      if (!item || typeof item !== 'object') return false;
      return Object.values(item).some((val) => {
        if (val === null || val === undefined) return false;
        if (typeof val === 'string' || typeof val === 'number') {
          return String(val).toLowerCase().includes(term);
        }
        return false;
      });
    });
  }, [data, searchValue]);

  const sortedData = React.useMemo(() => {
    if (!sortKey) return filteredData;
    return [...filteredData].sort((a: any, b: any) => {
      const valA = a[sortKey] ?? '';
      const valB = b[sortKey] ?? '';
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });
  }, [filteredData, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize));
  const paginatedData = sortedData.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="bg-white rounded-lg border border-[#DBE8F7] shadow-2xs overflow-hidden">
      {/* Search & Actions Bar */}
      <div className="p-3 sm:p-3.5 border-b border-[#DBE8F7] flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center justify-between bg-[#F8FBFE]">
        <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center flex-1">
          {onSearchChange !== undefined && (
            <div className="relative min-w-[240px] flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#52627A] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchValue || ''}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder={searchPlaceholder}
                className="w-full text-xs sm:text-sm pl-9 pr-3 py-2 bg-white rounded-lg border border-[#DBE8F7] text-[#15243D] placeholder-[#8A97AA] focus:outline-none focus:ring-2 focus:ring-[#1457D9]/15 focus:border-[#1457D9] transition-colors"
              />
            </div>
          )}
          {filtersSlot}
        </div>
        {actionsSlot && <div className="flex items-center gap-2 self-end sm:self-auto">{actionsSlot}</div>}
      </div>

      {/* Table Content */}
      {paginatedData.length === 0 ? (
        <div className="p-6">
          <AdminEmptyState title={emptyTitle} description={emptyDescription} />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#15243D]">
            <thead className="bg-[#F8FBFE] text-[11px] font-semibold text-[#52627A] border-b border-[#DBE8F7]">
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    scope="col"
                    onClick={() => col.sortable && handleSort(col.key)}
                    className={`px-3.5 py-2.5 select-none ${col.sortable ? 'cursor-pointer hover:bg-[#F1F6FC] transition-colors' : ''} ${col.className || ''}`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>{col.header}</span>
                      {col.sortable && <ArrowUpDown className="w-3.5 h-3.5 text-[#52627A] shrink-0" />}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF3FA]">
              {paginatedData.map((item) => (
                <tr key={keyExtractor(item)} className="hover:bg-[#F8FBFE] transition-colors">
                  {columns.map((col) => (
                    <td key={col.key} className={`px-3.5 py-2.5 align-middle ${col.className || ''}`}>
                      {col.render ? col.render(item) : (item as any)[col.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination Bar */}
      {sortedData.length > 0 && (
        <div className="p-2.5 sm:p-3 border-t border-[#DBE8F7] flex flex-col sm:flex-row gap-2.5 items-center justify-between text-xs text-[#52627A] bg-[#F8FBFE]">
          <div>
            Showing <span className="font-semibold text-[#15243D]">{(currentPage - 1) * pageSize + 1}</span> to{' '}
            <span className="font-semibold text-[#15243D]">
              {Math.min(currentPage * pageSize, sortedData.length)}
            </span>{' '}
            of <span className="font-semibold text-[#15243D]">{sortedData.length}</span> records
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              aria-label="Previous page"
              className="p-1.5 rounded-lg border border-[#DBE8F7] bg-white text-[#4B5F7B] hover:text-[#1457D9] hover:border-[#1457D9] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1 font-semibold text-[#15243D] text-xs tabular-nums">
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              aria-label="Next page"
              className="p-1.5 rounded-lg border border-[#DBE8F7] bg-white text-[#4B5F7B] hover:text-[#1457D9] hover:border-[#1457D9] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
