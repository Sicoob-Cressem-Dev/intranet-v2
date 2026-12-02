import { numeric, money, spaces, assert240 } from "./santander.utils.js";

export interface SantanderTrailerLoteInput {
  numeroLote: number;
  quantidadeRegistrosDetalhe: number;
  valorTotal: number;
}

export function gerarSantanderTrailerLote(
  input: SantanderTrailerLoteInput,
): string {
  const { numeroLote, quantidadeRegistrosDetalhe, valorTotal } = input;

  if (!Number.isInteger(numeroLote) || numeroLote < 1 || numeroLote > 9999) {
    throw new Error("Número do lote inválido.");
  }

  if (
    !Number.isInteger(quantidadeRegistrosDetalhe) ||
    quantidadeRegistrosDetalhe < 1
  ) {
    throw new Error("Quantidade de registros de detalhe inválida.");
  }

  const quantidadeRegistrosLote = quantidadeRegistrosDetalhe + 2;

  const linha =
    numeric("033", 3) +
    numeric(numeroLote, 4) +
    "5" +
    spaces(9) +
    numeric(quantidadeRegistrosLote, 6) +
    money(valorTotal, 18) +
    numeric("", 18) +
    spaces(171) +
    spaces(10);

  return assert240(linha, "Trailer do lote Santander");
}
