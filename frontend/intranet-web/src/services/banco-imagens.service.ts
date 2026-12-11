import { api } from "./api.service";
import type {
  Categoria,
  Filtros,
  Lista,
} from "@/src/types/banco-imagens.types";

const base = "/v1/banco-imagens";

export const bancoImagensApi = {
  categorias: async (signal?: AbortSignal) =>
    (await api.get<Categoria[]>(`${base}/categorias`, { signal })).data,
  configuracao: async (signal?: AbortSignal) =>
    (
      await api.get<{
        gravacaoHabilitada: boolean;
      }>(`${base}/configuracao`, { signal })
    ).data,
  listar: async (f: Filtros, signal?: AbortSignal) =>
    (
      await api.get<Lista>(base, {
        signal,
        params: {
          ...f,
          idCategoria: f.idCategoria || undefined,
          orientacao: f.orientacao || undefined,
          limite: 12,
        },
      })
    ).data,
  preview: (id: number) =>
    `${api.defaults.baseURL?.replace(/\/$/, "")}${base}/${id}/preview`,
  async baixar(id: number, nome: string) {
    const { data } = await api.get<Blob>(`${base}/${id}/download`, {
      responseType: "blob",
      timeout: 60000,
    });
    const url = URL.createObjectURL(data);
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  salvar: (id: number | null, data: FormData) =>
    id === null
      ? api.post(base, data, { timeout: 60000 })
      : api.put(`${base}/${id}`, data, { timeout: 60000 }),
  status: (id: number, stAtivo: string) =>
    api.patch(`${base}/${id}/status`, { stAtivo }),
  destaque: (id: number, stDestaque: string) =>
    api.patch(`${base}/${id}/destaque`, { stDestaque }),
  excluir: (id: number) => api.delete(`${base}/${id}`),
};
