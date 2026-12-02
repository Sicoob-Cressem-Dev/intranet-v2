import { describe, expect, it } from "vitest";

import { gerarSantanderHeaderLote } from "./santander.header-lote";

const dadosValidos = {
  empresaNome: "EMPRESA TESTE",
  empresaInscricao: "12345678000195",
  codigoConvenioBanco: "123456",

  agencia: "1234",
  dvAgencia: "5",
  conta: "12345678",
  dvConta: "9",

  numeroLote: 1,
  formaLancamento: "01" as const,

  enderecoEmpresa: "RUA TESTE",
  numeroEmpresa: "100",
  complementoEmpresa: "SALA 1",
  cidadeEmpresa: "SAO JOSE DOS CAMPOS",
  cepEmpresa: "12245",
  cepComplementoEmpresa: "000",
  ufEmpresa: "SP",
};

describe("Header do lote CNAB240 Santander", () => {
  it("deve gerar exatamente 240 posições", () => {
    const linha = gerarSantanderHeaderLote(dadosValidos);

    expect(linha).toHaveLength(240);
  });

  it("deve identificar o banco, lote e tipo de registro", () => {
    const linha = gerarSantanderHeaderLote(dadosValidos);

    expect(linha.slice(0, 3)).toBe("033");
    expect(linha.slice(3, 7)).toBe("0001");
    expect(linha.slice(7, 8)).toBe("1");
  });

  it("deve utilizar a forma de lançamento 01", () => {
    const linha = gerarSantanderHeaderLote(dadosValidos);

    expect(linha.slice(11, 13)).toBe("01");
  });

  it("deve permitir a forma de lançamento 41", () => {
    const linha = gerarSantanderHeaderLote({
      ...dadosValidos,
      formaLancamento: "41",
    });

    expect(linha.slice(11, 13)).toBe("41");
  });

  it("deve incluir os dados da empresa", () => {
    const linha = gerarSantanderHeaderLote(dadosValidos);

    expect(linha).toContain("EMPRESA TESTE");
    expect(linha).toContain("12345678000195");
    expect(linha).toContain("RUA TESTE");
  });

  it("deve rejeitar CNPJ com tamanho inválido", () => {
    expect(() =>
      gerarSantanderHeaderLote({
        ...dadosValidos,
        empresaInscricao: "123456",
      })
    ).toThrow("CNPJ da empresa deve ter 14 dígitos");
  });

  it("deve rejeitar número de lote inválido", () => {
    expect(() =>
      gerarSantanderHeaderLote({
        ...dadosValidos,
        numeroLote: 0,
      })
    ).toThrow("Número do lote inválido");
  });

  it("deve rejeitar nome da empresa maior que 30 caracteres", () => {
    expect(() =>
      gerarSantanderHeaderLote({
        ...dadosValidos,
        empresaNome: "A".repeat(31),
      })
    ).toThrow("Campo alfanumérico excede 30 posições");
  });

  it("deve rejeitar forma de lançamento inválida", () => {
    expect(() =>
      gerarSantanderHeaderLote({
        ...dadosValidos,
        formaLancamento: "99" as "01",
      })
    ).toThrow("Forma de lançamento inválida");
  });
});
