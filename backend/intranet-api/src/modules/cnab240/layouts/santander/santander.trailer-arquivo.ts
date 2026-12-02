import {
  numeric,
  spaces,
  assert240,
} from "./santander.utils.js";

export interface SantanderTrailerArquivoInput {
  quantidadeLotes: number;
  quantidadeRegistros: number;
}

export function gerarSantanderTrailerArquivo(
  input: SantanderTrailerArquivoInput
): string {
  const {
    quantidadeLotes,
    quantidadeRegistros,
  } = input;

  if (
    !Number.isInteger(quantidadeLotes) ||
    quantidadeLotes < 1 ||
    quantidadeLotes > 999999
  ) {
    throw new Error("Quantidade de lotes inválida.");
  }

  if (
    !Number.isInteger(quantidadeRegistros) ||
    quantidadeRegistros < 1 ||
    quantidadeRegistros > 999999
  ) {
    throw new Error("Quantidade de registros inválida.");
  }

  if (quantidadeRegistros < quantidadeLotes * 2 + 2) {
    throw new Error(
      "Quantidade de registros incompatível com a quantidade de lotes."
    );
  }

  const linha =
    numeric("033", 3) +
    "9999" +
    "9" +
    spaces(9) +
    numeric(quantidadeLotes, 6) +
    numeric(quantidadeRegistros, 6) +
    numeric("0", 6) +
    spaces(205);

  return assert240(linha, "Trailer do arquivo Santander");
}
