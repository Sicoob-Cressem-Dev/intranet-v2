export interface Birthday {
  NOME: string;
  SETOR: string;
  RAMAL: string;
}

export interface DailyAccess {
  DIA: string;
  ACESSOS: number;
}

export type LoadState<T> =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: T };
