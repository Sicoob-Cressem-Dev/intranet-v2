import { api } from "./api.service";
import type {
  Birthday,
  MonthlyBirthday,
} from "@/src/types/aniversariantes.types";
import { normalizeSearch } from "@/src/utils/normalize-search";

const hidden = new Set(["externo", "sala ti", "monica teste"]);

function visible(person: Birthday): boolean {
  return (
    Boolean(person.NOME.trim()) &&
    !hidden.has(normalizeSearch(person.NOME)) &&
    !hidden.has(normalizeSearch(person.SETOR))
  );
}

export async function getBirthdays(signal: AbortSignal): Promise<Birthday[]> {
  const { data } = await api.get<{ total: number; data: Birthday[] }>(
    "/v1/aniversariantes/hoje",
    { signal },
  );
  return data.data.filter(visible);
}

export async function getMonthlyBirthdays(
  mes: number,
  signal: AbortSignal,
): Promise<MonthlyBirthday[]> {
  const { data } = await api.get<{ total: number; data: MonthlyBirthday[] }>(
    "/v1/aniversariantes",
    { params: { mes }, signal },
  );
  return data.data.filter(visible);
}
