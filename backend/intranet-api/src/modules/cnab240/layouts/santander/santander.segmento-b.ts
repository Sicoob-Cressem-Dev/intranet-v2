import type { ICnabTransferencia } from "../../cnab240.types.js";

import {
  alpha,
  numeric,
  money,
  spaces,
  assert240,
} from "./santander.utils.js";

export interface SantanderSegmentoBInput {
  transferencia: ICnabTransferencia;
  sequencialRegistro: number;
  numeroLote: number;
  dataPagamento: Date;

  enderecoEmpresa: string;
  numeroEmpresa: string;
  complementoEmpresa?: string;
  cidadeEmpresa: string;
  cepEmpresa: string;
  cepComplementoEmpresa: string;
  ufEmpresa: string;
}

function formatarData(data: Date): string {
  if (Number.isNaN(data.getTime())) {
    throw new Error("Data de pagamento inválida.");
  }

  const dia = String(data.getDate()).padStart(2, "0");
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const ano = String(data.getFullYear());

  return `${dia}${mes}${ano}`;
}

export function gerarSantanderSegmentoB(
  input: SantanderSegmentoBInput
): string {
  const {
    transferencia,
    sequencialRegistro,
    numeroLote,
    dataPagamento,
    enderecoEmpresa,
    numeroEmpresa,
    complementoEmpresa = "",
    cidadeEmpresa,
    cepEmpresa,
    cepComplementoEmpresa,
    ufEmpresa,
  } = input;

  if (
    !Number.isInteger(numeroLote) ||
    numeroLote < 1 ||
    numeroLote > 9999
  ) {
    throw new Error("Número do lote inválido.");
  }

  if (
    !Number.isInteger(sequencialRegistro) ||
    sequencialRegistro < 1 ||
    sequencialRegistro > 99999
  ) {
    throw new Error("Sequencial do registro inválido.");
  }

  const documento = transferencia.cpfCnpj.replace(/\D/g, "");

  if (documento.length !== 11 && documento.length !== 14) {
    throw new Error(
      "CPF/CNPJ do favorecido deve ter 11 ou 14 dígitos."
    );
  }

  const tipoInscricao = documento.length === 11 ? "1" : "2";

  const data = formatarData(dataPagamento);

  const linha =
    numeric("033", 3) +
    numeric(numeroLote, 4) +
    "3" +
    numeric(sequencialRegistro, 5) +
    "B" +
    spaces(3) +
    tipoInscricao +
    numeric(documento, 14) +
    alpha(enderecoEmpresa, 30) +
    numeric(numeroEmpresa, 5) +
    alpha(complementoEmpresa, 15) +
    spaces(15) +
    alpha(cidadeEmpresa, 20) +
    numeric(cepEmpresa, 5) +
    numeric(cepComplementoEmpresa, 3) +
    alpha(ufEmpresa, 2) +
    data +
    money(transferencia.valor, 15) +
    numeric("", 15) +
    numeric("", 15) +
    numeric("", 15) +
    numeric("", 15) +
    "0000           " +
    "0" +
    "0000          ";

  return assert240(linha, "Segmento B Santander");
}
