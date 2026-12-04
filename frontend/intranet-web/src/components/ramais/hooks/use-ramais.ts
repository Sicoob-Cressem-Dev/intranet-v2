import { useEffect, useMemo, useState } from "react";
import {
  listarRamais,
  type Ramal,
  type RamaisQuery,
} from "@/src/services/ramais.service";
import { normalizeSearch } from "@/src/utils/normalize-search";
import { usePagination } from "@/src/hooks/use-pagination";

const defaults = {
  busca: "",
  nome: "",
  departamento: "",
  login: "",
  sortBy: "nome" as NonNullable<RamaisQuery["sortBy"]>,
  sortOrder: "asc" as NonNullable<RamaisQuery["sortOrder"]>,
};

export function useRamais() {
  const [ramais, setRamais] = useState<Ramal[]>([]);
  const [filters, setFilters] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [reload, setReload] = useState(0);
  const { sortBy, sortOrder } = filters;

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError("");
      try {
        const data = await listarRamais(
          { sortBy, sortOrder },
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setRamais(data);
          setLoaded(true);
        }
      } catch {
        if (!controller.signal.aborted)
          setError("Não foi possível carregar os ramais. Tente novamente.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [sortBy, sortOrder, reload]);

  const departments = useMemo(
    () =>
      Array.from(
        new Set(
          ramais
            .map((item) => item.DEPARTAMENTO?.trim())
            .filter((value): value is string => Boolean(value)),
        ),
      ).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [ramais],
  );

  const filtered = useMemo(
    () =>
      ramais.filter((item) => {
        const matches = (value: unknown, query: string) =>
          normalizeSearch(value).includes(normalizeSearch(query));
        return (
          (!filters.departamento ||
            item.DEPARTAMENTO?.trim() === filters.departamento) &&
          matches(item.NOME, filters.nome) &&
          matches(item.LOGIN, filters.login) &&
          [
            item.NOME,
            item.RAMAL,
            item.DEPARTAMENTO,
            item.EMAIL,
            item.LOGIN,
          ].some((value) => matches(value, filters.busca))
        );
      }),
    [ramais, filters],
  );

  const pagination = usePagination(filtered);

  function updateFilter<K extends keyof typeof defaults>(
    key: K,
    value: (typeof defaults)[K],
  ) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    pagination.resetPage();
  }

  function clearFilters() {
    setFilters(defaults);
    pagination.resetPage();
  }
  return {
    ramais,
    filters,
    loading,
    error,
    loaded,
    departments,
    filtered,
    pagination,
    updateFilter,
    clearFilters,
    refetch: () => setReload((v) => v + 1),
  };
}
