"use client";

export type FilterOption = { value: string; label: string };
type FilterSelectProps = {
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
  label: string;
  disabled?: boolean;
};

export function FilterSelect({
  value,
  onChange,
  options,
  label,
  disabled = false,
}: FilterSelectProps) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled}
      className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-700 outline-none transition focus:border-[#00AE9D] focus:ring-4 focus:ring-[#00AE9D]/10 disabled:opacity-60"
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
