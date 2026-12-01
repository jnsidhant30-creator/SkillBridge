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
    <div className={`relative flex items-center group ${className}`}>
      {/* Search icon */}
      <div className="absolute left-3.5 flex items-center pointer-events-none">
        {isLoading ? (
          <Loader2 className="w-4 h-4 text-[#1457D9] animate-spin" />
        ) : (
          <Search
            className={`w-4 h-4 transition-colors ${
              isFocused ? 'text-[#1457D9]' : 'text-[#52627A]'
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
        className="w-full bg-[#F8FBFE] border border-[#DBE8F7] rounded-lg pl-10 pr-10 py-2.5 text-sm text-[#15243D] placeholder:text-[#52627A] focus:outline-none focus:bg-white focus:border-[#1457D9] focus:ring-2 focus:ring-[#1457D9]/15 transition-colors"
        autoComplete="off"
        spellCheck="false"
      />

      {/* Clear button */}
      {value && (
        <button
          type="button"
          onClick={handleClear}
          className="absolute right-3 p-1 rounded-md text-[#52627A] hover:text-[#15243D] hover:bg-[#F1F6FC] transition-colors cursor-pointer"
          aria-label="Clear search"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
