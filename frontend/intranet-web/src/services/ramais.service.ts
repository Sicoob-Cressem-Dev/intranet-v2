import { api } from "./api.service";

export type Ramal = {
  ID: number;
  RAMAL: string | number | null;
  NOME: string | null;
  DEPARTAMENTO: string | null;
  EMAIL: string | null;
  LOGIN: string | null;
  EMAIL_STATUS?: "invalid";
};

export type RamaisQuery = {
  q?: string;
  nome?: string;
  ramal?: string;
  departamento?: string;
  login?: string;
  email?: string;
  sortBy?: "nome" | "ramal" | "departamento";
  sortOrder?: "asc" | "desc";
};

export async function listarRamais(
  params: RamaisQuery = {},
  signal?: AbortSignal,
): Promise<Ramal[]> {
  const response = await api.get<{ data: Ramal[] }>("/v1/ramais", {
    params,
    signal,
  });
  return Array.isArray(response.data?.data) ? response.data.data : [];
}
