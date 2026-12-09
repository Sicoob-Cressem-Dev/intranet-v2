export type { Birthday } from "./aniversariantes.types";

export interface DailyAccess {
  DIA: string;
  ACESSOS: number;
}

export type LoadState<T> =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: T };
