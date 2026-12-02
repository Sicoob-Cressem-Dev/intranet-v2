import { describe, expect, it } from "vitest";
import { Buffer } from "node:buffer";
import ExcelJS from "exceljs";
import { parseCnabExcel } from "./parsers/excel.parser";
import {
  cnabExcelParseResultSchema,
  cnabTransferenciaSchema,
} from "./cnab240.schema";
import { validarPlanilhaCnab } from "./cnab240.service";

async function criarPlanilha(
  linhas: unknown[][],
  nomeAba = "Transferencias",
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(nomeAba);

  for (const linha of linhas) {
    sheet.addRow(linha);
  }

  const arquivo = await workbook.xlsx.writeBuffer();

  return Buffer.from(arquivo);
}

const cabecalho = ["BANCO", "AGENCIA", "CONTA", "CPF", "NOME", "VALOR"];

describe("CNAB240 - Parser Excel", () => {
  it("deve ler uma transferência válida", async () => {
    const buffer = await criarPlanilha([
      cabecalho,
      ["033", "1234", "56789", "12345678901", "Maria", 150.5],
    ]);

    const resultado = await parseCnabExcel(buffer);

    expect(resultado.totalRegistros).toBe(1);
    expect(resultado.valorTotal).toBe(150.5);
    expect(resultado.transferencias[0].nome).toBe("Maria");
    expect(resultado.transferencias[0].tipo).toBe(1);
  });

  it("deve interpretar valor monetário brasileiro", async () => {
    const buffer = await criarPlanilha([
      cabecalho,
      ["033", "1234", "56789", "12345678901", "Maria", "1.234,56"],
    ]);

    const resultado = await parseCnabExcel(buffer);

    expect(resultado.valorTotal).toBe(1234.56);
  });

  it("deve rejeitar cabeçalho inválido", async () => {
    const buffer = await criarPlanilha([
      ["NOME", "VALOR"],
      ["Maria", 150],
    ]);

    await expect(parseCnabExcel(buffer)).rejects.toThrow("Cabeçalho inválido");
  });

  it("deve rejeitar transferência incompleta", async () => {
    const buffer = await criarPlanilha([
      cabecalho,
      ["033", "1234", "", "12345678901", "Maria", 150],
    ]);

    await expect(parseCnabExcel(buffer)).rejects.toThrow(
      "Dados obrigatórios incompletos",
    );
  });

  it("deve rejeitar pagamento com valor zero", async () => {
    const buffer = await criarPlanilha([
      cabecalho,
      ["033", "1234", "56789", "12345678901", "Maria", 0],
    ]);

    await expect(parseCnabExcel(buffer)).rejects.toThrow(
      "Valor de pagamento inválido",
    );
  });

  it("deve rejeitar planilha sem aba de transferências", async () => {
    const buffer = await criarPlanilha([cabecalho], "Cadastro");

    await expect(parseCnabExcel(buffer)).rejects.toThrow(
      "A aba de transferências não foi encontrada",
    );
  });
});

describe("CNAB240 - Validação Zod", () => {
  const transferenciaValida = {
    sequencia: 1,
    cpfCnpj: "12345678901",
    banco: "033",
    agencia: "1234",
    conta: "56789",
    dvConta: "0",
    nome: "Maria Silva",
    valor: 150.5,
    tipo: 1 as const,
    descricao: "Pagamento",
  };

  it("deve aceitar uma transferência estruturalmente válida", () => {
    const resultado = cnabTransferenciaSchema.safeParse(transferenciaValida);

    expect(resultado.success).toBe(true);
  });

  it("deve rejeitar CPF/CNPJ com quantidade inválida de dígitos", () => {
    const resultado = cnabTransferenciaSchema.safeParse({
      ...transferenciaValida,
      cpfCnpj: "123",
    });

    expect(resultado.success).toBe(false);
  });

  it("deve rejeitar valores negativos", () => {
    const resultado = cnabTransferenciaSchema.safeParse({
      ...transferenciaValida,
      valor: -100,
    });

    expect(resultado.success).toBe(false);
  });

  it("deve rejeitar valores com mais de duas casas decimais", () => {
    const resultado = cnabTransferenciaSchema.safeParse({
      ...transferenciaValida,
      valor: 10.123,
    });

    expect(resultado.success).toBe(false);
  });

  it("deve rejeitar tipo de transferência inválido", () => {
    const resultado = cnabTransferenciaSchema.safeParse({
      ...transferenciaValida,
      tipo: 3,
    });

    expect(resultado.success).toBe(false);
  });

  it("deve rejeitar total de registros inconsistente", () => {
    const resultado = cnabExcelParseResultSchema.safeParse({
      transferencias: [transferenciaValida],
      totalRegistros: 2,
      valorTotal: 150.5,
    });

    expect(resultado.success).toBe(false);
  });

  it("deve rejeitar valor total inconsistente", () => {
    const resultado = cnabExcelParseResultSchema.safeParse({
      transferencias: [transferenciaValida],
      totalRegistros: 1,
      valorTotal: 200,
    });

    expect(resultado.success).toBe(false);
  });
});

describe("CNAB240 - Serviço de validação", () => {
  it("deve validar uma planilha correta", async () => {
    const buffer = await criarPlanilha([
      cabecalho,
      ["033", "1234", "56789", "12345678901", "Maria", 150.5],
    ]);

    const resultado = await validarPlanilhaCnab(buffer);

    expect(resultado.totalRegistros).toBe(1);
    expect(resultado.valorTotal).toBe(150.5);
  });

  it("deve rejeitar arquivo vazio", async () => {
    await expect(
      validarPlanilhaCnab(Buffer.alloc(0))
    ).rejects.toThrow("O arquivo Excel está vazio.");
  });

  it("deve rejeitar CPF/CNPJ com tamanho inválido", async () => {
    const buffer = await criarPlanilha([
      cabecalho,
      ["033", "1234", "56789", "123", "Maria", 150.5],
    ]);

    await expect(
      validarPlanilhaCnab(buffer)
    ).rejects.toThrow("A planilha contém dados inválidos");
  });
});
