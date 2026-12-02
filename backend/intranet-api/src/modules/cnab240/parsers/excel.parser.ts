
import ExcelJS from "exceljs";

import type {
  ICnabExcelParseResult,
  ICnabTransferencia,
  TipoTransferenciaCnab,
} from "../cnab240.types";

type ValorCelula = ExcelJS.CellValue | undefined;

function obterValor(value: ValorCelula): string | number {
  if (value === null || value === undefined) return "";

  if (typeof value === "string" || typeof value === "number") {
    return value;
  }

  if (value instanceof Date) return value.toISOString();

  if (typeof value === "object") {
    if ("result" in value) {
      return obterValor(value.result as ValorCelula);
    }

    if ("text" in value && typeof value.text === "string") {
      return value.text;
    }

    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((item) => item.text).join("");
    }
  }

  return "";
}

function somenteNumeros(value: unknown): string {
  return String(value ?? "").replace(/\D/g, "");
}

function texto(value: unknown): string {
  return String(value ?? "").trim();
}

function normalizarTexto(value: unknown): string {
  return texto(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

function numero(value: unknown): number {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Valor monetário inválido.");
    }
    return value;
  }

  const raw = texto(value);
  if (!raw) return 0;

  const cleaned = raw.replace(/[^\d.,-]/g, "");

  let normalized = cleaned;

  if (cleaned.includes(",") && cleaned.includes(".")) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  } else if (cleaned.includes(",")) {
    normalized = cleaned.replace(",", ".");
  }

  const parsed = Number(normalized);

  if (!cleaned || !Number.isFinite(parsed)) {
    throw new Error(`Valor monetário inválido: ${raw}`);
  }

  return parsed;
}

function normalizarTipo(
  value: unknown,
  banco: string
): TipoTransferenciaCnab {
  const tipo = Number(value);

  if (tipo === 1 || tipo === 2) return tipo;

  return banco === "033" || banco === "33" ? 1 : 2;
}

function buscarAbaTransferencias(
  workbook: ExcelJS.Workbook
): ExcelJS.Worksheet {
  const aba = workbook.worksheets.find((sheet) => {
    const nome = normalizarTexto(sheet.name);

    return (
      nome.includes("TRANSFERENCIA") ||
      nome.includes("PAGAMENTO")
    );
  });

  if (!aba) {
    throw new Error(
      `A aba de transferências não foi encontrada. Abas: ${
        workbook.worksheets.map((sheet) => sheet.name).join(", ")
      }`
    );
  }

  return aba;
}

function getValue(
  row: ExcelJS.Row,
  headers: string[],
  nomesPossiveis: string[]
): string | number {
  for (const nome of nomesPossiveis) {
    const index = headers.findIndex(
      (header) => header === normalizarTexto(nome)
    );

    if (index >= 0) {
      return obterValor(row.getCell(index + 1).value);
    }
  }

  return "";
}

function lerAbaTransferencias(
  workbook: ExcelJS.Workbook
): ICnabTransferencia[] {
  const sheet = buscarAbaTransferencias(workbook);

  let headerIndex = -1;
  let headers: string[] = [];

  sheet.eachRow((row, rowNumber) => {
    if (headerIndex !== -1) return;

    const colunas: string[] = [];

    for (let col = 1; col <= row.cellCount; col++) {
      colunas.push(
        normalizarTexto(obterValor(row.getCell(col).value))
      );
    }

    if (
      colunas.includes("BANCO") &&
      colunas.includes("AGENCIA") &&
      colunas.includes("CONTA")
    ) {
      headerIndex = rowNumber;
      headers = colunas;
    }
  });

  if (headerIndex === -1) {
    throw new Error(
      "Cabeçalho inválido. São necessárias as colunas BANCO, AGENCIA e CONTA."
    );
  }

  const transferencias: ICnabTransferencia[] = [];

  for (let i = headerIndex + 1; i <= sheet.rowCount; i++) {
    const row = sheet.getRow(i);

    const banco = somenteNumeros(
      getValue(row, headers, ["BANCO", "COD_BANCO", "BANCO_FAVORECIDO"])
    );

    const agencia = somenteNumeros(
      getValue(row, headers, ["AGENCIA", "AGÊNCIA"])
    );

    const conta = somenteNumeros(
      getValue(row, headers, ["CONTA", "CONTA_CORRENTE"])
    );

    const cpfCnpj = somenteNumeros(
      getValue(row, headers, ["CPF_CNPJ", "CPF", "CNPJ"])
    );

    const nome = texto(
      getValue(row, headers, ["NOME_FAVORECIDO", "NOME", "FAVORECIDO"])
    );

    let valor: number;

    try {
      valor = numero(
        getValue(row, headers, ["VALOR", "VALOR_PAGAMENTO", "VL_PAGAMENTO"])
      );
    } catch {
      throw new Error(`Valor monetário inválido na linha ${i}.`);
    }

    if (!banco && !agencia && !conta && !cpfCnpj && !nome && !valor) {
      continue;
    }

    if (!banco || !agencia || !conta || !cpfCnpj || !nome) {
      throw new Error(`Dados obrigatórios incompletos na linha ${i}.`);
    }

    if (valor <= 0 || !Number.isFinite(valor)) {
      throw new Error(`Valor de pagamento inválido na linha ${i}.`);
    }

    transferencias.push({
      sequencia: transferencias.length + 1,
      cpfCnpj,
      banco,
      agencia,
      conta,
      dvConta: somenteNumeros(
        getValue(row, headers, ["DV", "DIGITO", "DÍGITO"])
      ).slice(-1),
      nome,
      valor,
      tipo: normalizarTipo(getValue(row, headers, ["TIPO"]), banco),
      descricao: texto(
        getValue(row, headers, ["DESCRICAO", "DESCRIÇÃO"])
      ),
    });
  }

  return transferencias;
}

export async function parseCnabExcel(
  buffer: Buffer
): Promise<ICnabExcelParseResult> {
  const workbook = new ExcelJS.Workbook();

  await workbook.xlsx.load(buffer as any);

  const transferencias = lerAbaTransferencias(workbook);

  const totalCentavos = transferencias.reduce(
    (acc, item) => acc + Math.round(item.valor * 100),
    0
  );

  return {
    transferencias,
    totalRegistros: transferencias.length,
    valorTotal: totalCentavos / 100,
  };
}
