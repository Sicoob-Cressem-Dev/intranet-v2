"use client";

import { FaSearch } from "react-icons/fa";

type SearchInputProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  disabled?: boolean;
};

export function SearchInput({
  value,
  onChange,
  placeholder = "Pesquisar...",
  label = "Pesquisar",
  disabled = false,
}: SearchInputProps) {
  return (
    <div className="relative w-full">
      <FaSearch
        aria-hidden="true"
        className="absolute left-4 top-3.5 text-slate-400"
      />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="h-11 w-full rounded-2xl border border-slate-200 bg-white py-2 pl-11 pr-4 text-sm outline-none transition focus:border-[#00AE9D] focus:ring-4 focus:ring-[#00AE9D]/10 disabled:opacity-60"
      />
    </div>
  );
}
