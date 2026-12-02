import type { ICnabTransferencia } from "../../cnab240.types.js";

import {
  alpha,
  numeric,
  money,
  spaces,
  assert240,
} from "./santander.utils.js";

export interface SantanderSegmentoAInput {
  transferencia: ICnabTransferencia;
  sequencialRegistro: number;
  numeroLote: number;
  dataPagamento: Date;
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

export function gerarSantanderSegmentoA(
  input: SantanderSegmentoAInput
): string {
  const {
    transferencia,
    sequencialRegistro,
    numeroLote,
    dataPagamento,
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

  if (
    transferencia.tipo !== 1 &&
    transferencia.tipo !== 2
  ) {
    throw new Error("Tipo de transferência inválido.");
  }

  const data = formatarData(dataPagamento);

  const camara =
    transferencia.tipo === 1 ? "000" : "018";

  const linha =
    numeric("033", 3) +
    numeric(numeroLote, 4) +
    "3" +
    numeric(sequencialRegistro, 5) +
    "A" +
    "0" +
    "00" +
    camara +
    numeric(transferencia.banco, 3) +
    numeric(transferencia.agencia, 5) +
    spaces(1) +
    numeric(transferencia.conta, 12) +
    alpha(transferencia.dvConta, 1) +
    spaces(1) +
    alpha(transferencia.nome, 30) +
    numeric("", 20) +
    data +
    "BRL" +
    numeric("", 15) +
    money(transferencia.valor, 15) +
    spaces(20) +
    data +
    numeric("", 15) +
    alpha(transferencia.descricao, 40) +
    "01" +
    spaces(5) +
    spaces(2) +
    spaces(3) +
    "0" +
    spaces(10);

  return assert240(linha, "Segmento A Santander");
}
