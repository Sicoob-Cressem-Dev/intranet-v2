import { api } from "./api.service";

import type {
  DailyAccess,
} from "@/src/types/home.types";

import type {
  FrequentPage,
} from "@/src/types/navigation.types";

export async function getWeeklyAccess(
  signal: AbortSignal,
): Promise<DailyAccess[]> {
  const { data } = await api.get<DailyAccess[]>(
    "/v1/dashboard/acessos",
    { signal },
  );

  return data;
}

export async function getFrequentPages(
  signal: AbortSignal,
): Promise<FrequentPage[]> {
  const { data } = await api.get<{
    success: boolean;
    data: FrequentPage[];
  }>(
    "/v1/dashboard/paginas/mais-acessadas",
    {
      signal,
      params: {
        limit: 6,
      },
    },
  );

  return data.data;
}

export async function registerPageAccess(
  pagina: string,
): Promise<void> {
  await api.post(
    "/v1/dashboard/paginas/acesso",
    {
      pagina,
    },
  );
}