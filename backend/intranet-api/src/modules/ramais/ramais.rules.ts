export type RamalRow = {
  ID: number;
  RAMAL: string | number | null;
  NOME: string | null;
  DEPARTAMENTO: string | null;
  EMAIL: string | null;
  LOGIN: string | null;
};

const missing = new Set([
  "",
  "-",
  "--",
  "null",
  "undefined",
  "0",
  "sem e-mail",
  "sem email",
  "s/ email",
  "teste_login",
]);

const hidden = new Set(["externo", "sala ti", "monica teste"]);

const text = (value: unknown) => String(value ?? "").trim();

const key = (value: unknown) =>
  text(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const absent = (value: unknown) => missing.has(text(value).toLowerCase());

export function prepareRamal(row: RamalRow) {
  if (hidden.has(key(row.NOME)) || hidden.has(key(row.DEPARTAMENTO)))
    return null;
  const emailMissing = absent(row.EMAIL);
  const emailValid =
    !emailMissing && /^[a-z0-9._%+-]+@sicoob\.com\.br$/i.test(text(row.EMAIL));
  if (absent(row.RAMAL) && absent(row.LOGIN) && !emailValid) return null;
  return {
    ...row,
    RAMAL: absent(row.RAMAL) ? null : row.RAMAL,
    NOME: absent(row.NOME) ? null : text(row.NOME),
    DEPARTAMENTO: absent(row.DEPARTAMENTO) ? null : text(row.DEPARTAMENTO),
    EMAIL: emailValid ? text(row.EMAIL) : null,
    LOGIN: absent(row.LOGIN) ? null : text(row.LOGIN).toUpperCase(),
    ...(emailMissing
      ? {}
      : !emailValid
        ? { EMAIL_STATUS: "invalid" as const }
        : {}),
  };
}
