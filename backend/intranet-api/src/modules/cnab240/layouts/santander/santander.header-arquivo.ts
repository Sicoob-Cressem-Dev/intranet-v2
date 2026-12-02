import {
  alpha,
  numeric,
  spaces,
  assert240,
} from "./santander.utils";

export interface SantanderHeaderArquivoInput {
  empresaNome: string;
  empresaInscricao: string;
  codigoConvenioBanco: string;

  agencia: string;
  dvAgencia?: string;
  conta: string;
  dvConta: string;

  sequencialArquivo: number;
  dataGeracao: Date;
}

function formatarData(data: Date): string {
  const dia = String(data.getDate()).padStart(2, "0");
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const ano = String(data.getFullYear());

  return `${dia}${mes}${ano}`;
}

function formatarHora(data: Date): string {
  const hora = String(data.getHours()).padStart(2, "0");
  const minuto = String(data.getMinutes()).padStart(2, "0");
  const segundo = String(data.getSeconds()).padStart(2, "0");

  return `${hora}${minuto}${segundo}`;
}

export function gerarSantanderHeaderArquivo(
  input: SantanderHeaderArquivoInput
): string {
  const {
    empresaNome,
    empresaInscricao,
    codigoConvenioBanco,
    agencia,
    dvAgencia = "",
    conta,
    dvConta,
    sequencialArquivo,
    dataGeracao,
  } = input;

  const cnpj = empresaInscricao.replace(/\D/g, "");

  if (cnpj.length !== 14) {
    throw new Error("CNPJ da empresa deve ter 14 dígitos.");
  }

  if (
    !Number.isInteger(sequencialArquivo) ||
    sequencialArquivo < 1
  ) {
    throw new Error("Sequencial do arquivo inválido.");
  }

  if (Number.isNaN(dataGeracao.getTime())) {
    throw new Error("Data de geração inválida.");
  }

  const linha =
    numeric("033", 3) +
    "0000" +
    "0" +
    spaces(9) +
    "2" +
    numeric(cnpj, 14) +
    alpha(codigoConvenioBanco, 20) +
    numeric(agencia, 5) +
    alpha(dvAgencia, 1) +
    numeric(conta, 12) +
    alpha(dvConta, 1) +
    spaces(1) +
    alpha(empresaNome, 30) +
    alpha("SANTANDER", 30) +
    spaces(10) +
    "1" +
    formatarData(dataGeracao) +
    formatarHora(dataGeracao) +
    numeric(sequencialArquivo, 6) +
    "103" +
    "00000" +
    spaces(20) +
    spaces(20) +
    spaces(29);

  return assert240(linha, "Header do arquivo Santander");
}
