import axios from "axios";

export function idReembolsoDaRota(valor: string | string[] | undefined) {
  if (typeof valor !== "string" || !/^[1-9]\d*$/.test(valor)) return null;

  const id = Number(valor);
  return Number.isSafeInteger(id) ? id : null;
}

export const formatarReais = (valor: number) =>
  valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function formatarReaisDigitados(valor: string) {
  if (!/\d/.test(valor)) return "";

  const reais = reaisDigitados(valor);
  return Number.isFinite(reais) ? formatarReais(reais) : null;
}

export function reaisDigitados(valor: string) {
  const digitos = valor.replace(/\D/g, "");
  if (!digitos) return NaN;

  const centavos = Number(digitos);
  const reais = centavos / 100;
  return Number.isSafeInteger(centavos) && Math.round(reais * 100) === centavos
    ? reais
    : NaN;
}

export function formatarDataReembolso(data: string | null) {
  if (!data) return "—";

  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

export function numeroDigitado(value: string): number {
  const normalized = value.includes(",")
    ? value.replace(/\./g, "").replace(",", ".")
    : value;
  return /^\d+(\.\d{1,2})?$/.test(normalized.trim()) ? Number(normalized) : NaN;
}

export function mensagemReembolso(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message: unknown =
      error.response?.data?.error ?? error.response?.data?.detail;
    if (typeof message === "string") return message;
  }
  return "Não foi possível concluir a operação. Confira sua conexão e tente novamente.";
}

export const hojeLocal = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(
    new Date(),
  );
