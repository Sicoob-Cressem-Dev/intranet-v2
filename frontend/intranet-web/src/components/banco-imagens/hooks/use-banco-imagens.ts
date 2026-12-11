import { useEffect, useState } from "react";
import { bancoImagensApi as api } from "@/src/services/banco-imagens.service";
import type {
  Categoria,
  Filtros,
  Lista,
} from "@/src/types/banco-imagens.types";

export const initialFilters = (admin: boolean): Filtros => ({
  busca: "",
  idCategoria: "",
  orientacao: "",
  status: admin ? "TODOS" : "ATIVOS",
  destaque: "TODOS",
  ordenacao: "RECENTES",
  pagina: 1,
});

export function useBancoImagens(admin: boolean, allowed: boolean) {
  const [filters, setFilters] = useState(() => initialFilters(admin));
  const [categories, setCategories] = useState<Categoria[]>([]);
  const [list, setList] = useState<Lista | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [writes, setWrites] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!allowed) return;
    const c = new AbortController();
    Promise.all([api.categorias(c.signal), api.configuracao(c.signal)])
      .then(([cats, config]) => {
        if (!c.signal.aborted) {
          setCategories(cats);
          setWrites(config.gravacaoHabilitada);
        }
      })
      .catch(() => {
        if (!c.signal.aborted) setError("Falha ao carregar configurações.");
      });
    return () => c.abort();
  }, [allowed]);
  useEffect(() => {
    if (!allowed) return;
    const c = new AbortController();
    api
      .listar(filters, c.signal)
      .then((data) => {
        if (!c.signal.aborted) {
          setList(data);
          setError("");
        }
      })
      .catch(() => {
        if (!c.signal.aborted) {
          setList(null);
          setError("Não foi possível consultar as imagens.");
        }
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [filters, revision, allowed]);
  function update(p: Partial<Filtros>) {
    setLoading(true);
    setFilters((old) => ({ ...old, ...p, pagina: p.pagina ?? 1 }));
  }
  function clear() {
    setLoading(true);
    setFilters(initialFilters(admin));
  }
  function refresh() {
    setLoading(true);
    setRevision((v) => v + 1);
  }
  return {
    filters,
    categories,
    list,
    loading,
    error,
    writes,
    update,
    clear,
    refresh,
  };
}
