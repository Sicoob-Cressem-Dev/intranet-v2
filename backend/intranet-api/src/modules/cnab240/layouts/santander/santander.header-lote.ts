import {
  alpha,
  numeric,
  spaces,
  assert240,
} from "./santander.utils";

export interface SantanderHeaderLoteInput {
  empresaNome: string;
  empresaInscricao: string;
  codigoConvenioBanco: string;

  agencia: string;
  dvAgencia?: string;
  conta: string;
  dvConta: string;

  numeroLote: number;
  formaLancamento: "01" | "41";

  enderecoEmpresa: string;
  numeroEmpresa: string;
  complementoEmpresa?: string;
  cidadeEmpresa: string;
  cepEmpresa: string;
  cepComplementoEmpresa: string;
  ufEmpresa: string;
}

export function gerarSantanderHeaderLote(
  input: SantanderHeaderLoteInput
): string {
  const {
    empresaNome,
    empresaInscricao,
    codigoConvenioBanco,
    agencia,
    dvAgencia = "",
    conta,
    dvConta,
    numeroLote,
    formaLancamento,
    enderecoEmpresa,
    numeroEmpresa,
    complementoEmpresa = "",
    cidadeEmpresa,
    cepEmpresa,
    cepComplementoEmpresa,
    ufEmpresa,
  } = input;

  const cnpj = empresaInscricao.replace(/\D/g, "");

  if (cnpj.length !== 14) {
    throw new Error("CNPJ da empresa deve ter 14 dígitos.");
  }

  if (
    !Number.isInteger(numeroLote) ||
    numeroLote < 1 ||
    numeroLote > 9999
  ) {
    throw new Error("Número do lote inválido.");
  }

  if (
    formaLancamento !== "01" &&
    formaLancamento !== "41"
  ) {
    throw new Error("Forma de lançamento inválida.");
  }

  const linha =
    numeric("033", 3) +
    numeric(numeroLote, 4) +
    "1" +
    "C20" +
    formaLancamento +
    "046" +
    spaces(1) +
    "2" +
    numeric(cnpj, 14) +
    alpha(codigoConvenioBanco, 20) +
    numeric(agencia, 5) +
    alpha(dvAgencia, 1) +
    numeric(conta, 12) +
    alpha(dvConta, 1) +
    spaces(1) +
    alpha(empresaNome, 30) +
    spaces(40) +
    alpha(enderecoEmpresa, 30) +
    numeric(numeroEmpresa, 5) +
    alpha(complementoEmpresa, 15) +
    alpha(cidadeEmpresa, 20) +
    numeric(cepEmpresa, 5) +
    numeric(cepComplementoEmpresa, 3) +
    alpha(ufEmpresa, 2) +
    spaces(18);

  return assert240(linha, "Header do lote Santander");
}
