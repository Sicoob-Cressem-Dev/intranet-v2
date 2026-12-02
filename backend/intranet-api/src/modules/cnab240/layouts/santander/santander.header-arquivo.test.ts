import { describe, expect, it } from "vitest";

import { gerarSantanderHeaderArquivo } from "./santander.header-arquivo";

const dadosValidos = {
  empresaNome: "EMPRESA TESTE",
  empresaInscricao: "12345678000195",
  codigoConvenioBanco: "123456",
  agencia: "1234",
  dvAgencia: "5",
  conta: "12345678",
  dvConta: "9",
  sequencialArquivo: 1,
  dataGeracao: new Date(2026, 9, 21, 10, 30, 15),
};

describe("Header do arquivo CNAB240 Santander", () => {
  it("deve gerar um registro de exatamente 240 posições", () => {
    const linha = gerarSantanderHeaderArquivo(dadosValidos);

    expect(linha).toHaveLength(240);
  });

  it("deve identificar o banco Santander e o header", () => {
    const linha = gerarSantanderHeaderArquivo(dadosValidos);

    expect(linha.slice(0, 3)).toBe("033");
    expect(linha.slice(3, 7)).toBe("0000");
    expect(linha.slice(7, 8)).toBe("0");
  });

  it("deve incluir o CNPJ e o nome da empresa", () => {
    const linha = gerarSantanderHeaderArquivo(dadosValidos);

    expect(linha).toContain("12345678000195");
    expect(linha).toContain("EMPRESA TESTE");
  });

  it("deve incluir a data e o horário de geração", () => {
    const linha = gerarSantanderHeaderArquivo(dadosValidos);

    expect(linha).toContain("21102026");
    expect(linha).toContain("103015");
  });

  it("deve rejeitar CNPJ com tamanho inválido", () => {
    expect(() =>
      gerarSantanderHeaderArquivo({
        ...dadosValidos,
        empresaInscricao: "123456",
      })
    ).toThrow("CNPJ da empresa deve ter 14 dígitos");
  });

  it("deve rejeitar sequencial inválido", () => {
    expect(() =>
      gerarSantanderHeaderArquivo({
        ...dadosValidos,
        sequencialArquivo: 0,
      })
    ).toThrow("Sequencial do arquivo inválido");
  });

  it("deve rejeitar nome de empresa maior que 30 caracteres", () => {
    expect(() =>
      gerarSantanderHeaderArquivo({
        ...dadosValidos,
        empresaNome: "A".repeat(31),
      })
    ).toThrow("Campo alfanumérico excede 30 posições");
  });

  it("deve rejeitar data de geração inválida", () => {
    expect(() =>
      gerarSantanderHeaderArquivo({
        ...dadosValidos,
        dataGeracao: new Date("data-invalida"),
      })
    ).toThrow("Data de geração inválida");
  });
});
