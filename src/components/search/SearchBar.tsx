import React, { useCallback, useRef, useState } from 'react';
import { Search, X, Loader2 } from 'lucide-react';

interface SearchBarProps {
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  onSearch: (value: string) => void;
  isLoading?: boolean;
  className?: string;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  placeholder = 'Search…',
  value,
  onChange,
  onSearch,
  isLoading = false,
  className = '',
}) => {
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isFocused, setIsFocused] = useState(false);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const v = e.target.value;
      onChange(v);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        onSearch(v);
      }, 400);
    },
    [onChange, onSearch]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      onSearch(value);
    }
    if (e.key === 'Escape') {
      onChange('');
      onSearch('');
    }
  };

  const handleClear = () => {
    onChange('');
    onSearch('');
  };

  return (
    <div
      className={`relative flex items-center group ${className}`}
    >
      {/* Glow ring on focus */}
      <div
        className={`absolute inset-0 rounded-2xl transition-all duration-300 pointer-events-none ${
          isFocused
            ? 'ring-2 ring-indigo-500/50 shadow-lg shadow-indigo-500/10'
            : 'ring-1 ring-slate-700/60'
        }`}
      />

      {/* Search icon */}
      <div className="absolute left-4 flex items-center pointer-events-none">
        {isLoading ? (
          <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />
        ) : (
          <Search
            className={`w-4 h-4 transition-colors ${
              isFocused ? 'text-indigo-400' : 'text-slate-500'
            }`}
          />
        )}
      </div>

      <input
        id="discover-search-input"
        type="text"
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        placeholder={placeholder}
        className="w-full bg-slate-800/80 border border-slate-700/60 rounded-2xl pl-11 pr-10 py-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:bg-slate-800 transition-all"
        autoComplete="off"
        spellCheck="false"
      />

      {/* Clear button */}
      {value && (
        <button
          type="button"
          onClick={handleClear}
          className="absolute right-3.5 p-1 rounded-full text-slate-500 hover:text-slate-300 hover:bg-slate-700 transition"
          aria-label="Clear search"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
