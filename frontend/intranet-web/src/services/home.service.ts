import { api } from "./api.service";
import type { Birthday } from "@/src/types/home.types";
import { normalizeSearch } from "@/src/utils/normalize-search";

const hidden = new Set(["externo", "sala ti", "monica teste"]);

export async function getBirthdays(signal: AbortSignal): Promise<Birthday[]> {
  const { data } = await api.get<{ total: number; data: Birthday[] }>(
    "/v1/aniversariantes/hoje",
    { signal },
  );
  return data.data.filter(
    (p) =>
      !hidden.has(normalizeSearch(p.NOME)) &&
      !hidden.has(normalizeSearch(p.SETOR)),
  );
}
