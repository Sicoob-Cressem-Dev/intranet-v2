"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getMonthlyBirthdays } from "@/src/services/aniversariantes.service";
import type { MonthlyBirthday } from "@/src/types/aniversariantes.types";
import { normalizeSearch } from "@/src/utils/normalize-search";

export const MONTH_OPTIONS = Array.from({ length: 12 }, (_, index) => ({
  value: String(index + 1),
  label: new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(2024, index, 1)))
    .replace(/^./, (letter) => letter.toUpperCase()),
}));

type QueryState =
  | { key: string; status: "loading" | "error" }
  | { key: string; status: "ready"; data: MonthlyBirthday[] };

export function useAniversariantes() {
  const [month, setMonth] = useState(() =>
    Number(
      new Intl.DateTimeFormat("en-US", {
        month: "numeric",
        timeZone: "America/Sao_Paulo",
      }).format(new Date()),
    ),
  );
  const [search, setSearch] = useState("");
  const [revision, setRevision] = useState(0);
  const cache = useRef(new Map<number, MonthlyBirthday[]>());
  const query = normalizeSearch(search);
  const annual = Boolean(query);
  const scope = annual ? "annual" : String(month);
  const key = `${scope}:${revision}`;
  const [state, setState] = useState<QueryState>({ key, status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const months =
      scope === "annual"
        ? MONTH_OPTIONS.map((option) => Number(option.value))
        : [Number(scope)];

    async function load() {
      try {
        for (const mes of months) {
          if (signal.aborted) return;
          if (!cache.current.has(mes)) {
            const people = await getMonthlyBirthdays(mes, signal);
            if (signal.aborted) return;
            cache.current.set(mes, people);
          }
        }
        const data = months.flatMap((mes) => cache.current.get(mes) ?? []);
        data.sort(
          (a, b) =>
            a.MES - b.MES ||
            a.DIA - b.DIA ||
            a.NOME.localeCompare(b.NOME, "pt-BR", { sensitivity: "base" }),
        );
        if (!signal.aborted) setState({ key, status: "ready", data });
      } catch {
        if (!signal.aborted) setState({ key, status: "error" });
      }
    }

    void load();
    return () => controller.abort();
  }, [scope, key]);

  const status = state.key === key ? state.status : "loading";
  const data = useMemo(
    () => (state.key === key && state.status === "ready" ? state.data : []),
    [state, key],
  );
  const filtered = useMemo(
    () =>
      data.filter((person) =>
        [person.NOME, person.SETOR, person.RAMAL].some((value) =>
          normalizeSearch(value).includes(query),
        ),
      ),
    [data, query],
  );

  function refresh() {
    if (annual) cache.current.clear();
    else cache.current.delete(month);
    setRevision((value) => value + 1);
  }

  return {
    month,
    setMonth,
    search,
    setSearch,
    annual,
    status,
    total: data.length,
    filtered,
    refresh,
  };
}
