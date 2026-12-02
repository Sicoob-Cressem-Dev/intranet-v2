import { describe, expect, it } from "vitest";

import type { ICnabTransferencia } from "../../cnab240.types.js";
import { gerarSantanderSegmentoA } from "./santander.segmento-a.js";

const transferencia: ICnabTransferencia = {
  sequencia: 1,
  cpfCnpj: "12345678909",
  banco: "033",
  agencia: "1234",
  conta: "12345678",
  dvConta: "9",
  nome: "FAVORECIDO TESTE",
  valor: 150.75,
  tipo: 1,
  descricao: "PAGAMENTO TESTE",
};

const dadosValidos = {
  transferencia,
  sequencialRegistro: 1,
  numeroLote: 1,
  dataPagamento: new Date(2026, 9, 21),
};

describe("Segmento A CNAB240 Santander", () => {
  it("deve gerar exatamente 240 posições", () => {
    const linha = gerarSantanderSegmentoA(dadosValidos);

    expect(linha).toHaveLength(240);
  });

  it("deve identificar banco, lote, registro e segmento", () => {
    const linha = gerarSantanderSegmentoA(dadosValidos);

    expect(linha.slice(0, 3)).toBe("033");
    expect(linha.slice(3, 7)).toBe("0001");
    expect(linha.slice(7, 8)).toBe("3");
    expect(linha.slice(8, 13)).toBe("00001");
    expect(linha.slice(13, 14)).toBe("A");
  });

  it("deve utilizar a câmara 000 para tipo 1", () => {
    const linha = gerarSantanderSegmentoA(dadosValidos);

    expect(linha.slice(17, 20)).toBe("000");
  });

  it("deve utilizar a câmara 018 para tipo 2", () => {
    const linha = gerarSantanderSegmentoA({
      ...dadosValidos,
      transferencia: {
        ...transferencia,
        tipo: 2,
      },
    });

    expect(linha.slice(17, 20)).toBe("018");
  });

  it("deve incluir dados do favorecido", () => {
    const linha = gerarSantanderSegmentoA(dadosValidos);

    expect(linha).toContain("FAVORECIDO TESTE");
    expect(linha).toContain("PAGAMENTO TESTE");
  });

  it("deve formatar o valor em centavos", () => {
    const linha = gerarSantanderSegmentoA(dadosValidos);

    expect(linha.slice(119, 134)).toBe("000000000015075");
  });

  it("deve incluir a data de pagamento", () => {
    const linha = gerarSantanderSegmentoA(dadosValidos);

    expect(linha).toContain("21102026");
  });

  it("deve rejeitar número do lote inválido", () => {
    expect(() =>
      gerarSantanderSegmentoA({
        ...dadosValidos,
        numeroLote: 0,
      })
    ).toThrow("Número do lote inválido");
  });

  it("deve rejeitar sequencial do registro inválido", () => {
    expect(() =>
      gerarSantanderSegmentoA({
        ...dadosValidos,
        sequencialRegistro: 0,
      })
    ).toThrow("Sequencial do registro inválido");
  });

  it("deve rejeitar tipo de transferência inválido", () => {
    expect(() =>
      gerarSantanderSegmentoA({
        ...dadosValidos,
        transferencia: {
          ...transferencia,
          tipo: 3 as 1,
        },
      })
    ).toThrow("Tipo de transferência inválido");
  });

  it("deve rejeitar valor negativo", () => {
    expect(() =>
      gerarSantanderSegmentoA({
        ...dadosValidos,
        transferencia: {
          ...transferencia,
          valor: -10,
        },
      })
    ).toThrow("Valor monetário inválido");
  });

  it("deve rejeitar nome maior que 30 caracteres", () => {
    expect(() =>
      gerarSantanderSegmentoA({
        ...dadosValidos,
        transferencia: {
          ...transferencia,
          nome: "A".repeat(31),
        },
      })
    ).toThrow("Campo alfanumérico excede 30 posições");
  });

  it("deve rejeitar data inválida", () => {
    expect(() =>
      gerarSantanderSegmentoA({
        ...dadosValidos,
        dataPagamento: new Date("invalida"),
      })
    ).toThrow("Data de pagamento inválida");
  });
});
