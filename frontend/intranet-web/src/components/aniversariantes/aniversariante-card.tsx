import type { MonthlyBirthday } from "@/src/types/aniversariantes.types";

export function AniversarianteCard({ person }: { person: MonthlyBirthday }) {
  const initials = person.NOME.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const date = `${String(person.DIA).padStart(2, "0")}/${String(person.MES).padStart(2, "0")}`;
  const ramal = person.RAMAL.trim();
  const hasRamal = Boolean(ramal && ramal !== "0");

  return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-nowrap">
      <div
        aria-hidden="true"
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-emerald-800"
      >
        {initials}
      </div>
      <div className="min-w-0 flex-1">
        <p className="wrap-break-word text-sm font-bold text-slate-900">
          {person.NOME}
        </p>
        <p className="text-xs text-slate-600">{person.SETOR || "—"}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <span className="rounded-full bg-primary px-3 py-1 text-xs font-bold text-white">
          Data {date}
        </span>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${hasRamal ? "bg-secondary/10 text-emerald-800" : "bg-fourth/10 text-fourth"}`}
        >
          {hasRamal ? `Ramal ${ramal}` : "Sem ramal"}
        </span>
      </div>
    </li>
  );
}
