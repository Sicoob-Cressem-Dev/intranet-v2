import { describe, expect, it } from "vitest";

import type { ICnabTransferencia } from "../../cnab240.types.js";
import { gerarCnab240Santander } from "./santander.generator.js";

const empresa = {
  empresaNome: "EMPRESA TESTE",
  empresaInscricao: "12345678000195",
  codigoConvenioBanco: "123456",
  agencia: "1234",
  dvAgencia: "5",
  conta: "12345678",
  dvConta: "9",
  enderecoEmpresa: "RUA TESTE",
  numeroEmpresa: "100",
  complementoEmpresa: "SALA 1",
  cidadeEmpresa: "SAO JOSE DOS CAMPOS",
  cepEmpresa: "12245",
  cepComplementoEmpresa: "000",
  ufEmpresa: "SP",
};

const transferenciaTipo1: ICnabTransferencia = {
  sequencia: 1,
  cpfCnpj: "12345678909",
  banco: "033",
  agencia: "1234",
  conta: "12345678",
  dvConta: "9",
  nome: "FAVORECIDO UM",
  valor: 150.75,
  tipo: 1,
  descricao: "PAGAMENTO UM",
};

const transferenciaTipo2: ICnabTransferencia = {
  sequencia: 2,
  cpfCnpj: "12345678000195",
  banco: "001",
  agencia: "5678",
  conta: "87654321",
  dvConta: "0",
  nome: "FAVORECIDO DOIS",
  valor: 200.25,
  tipo: 2,
  descricao: "PAGAMENTO DOIS",
};

const dadosValidos = {
  empresa,
  transferencias: [transferenciaTipo1, transferenciaTipo2],
  sequencialArquivo: 1,
  dataGeracao: new Date(2026, 9, 21, 10, 30, 15),
  dataPagamento: new Date(2026, 9, 22),
};

function obterLinhas(conteudo: string): string[] {
  return conteudo.split("\r\n").filter(Boolean);
}

describe("Gerador CNAB240 Santander", () => {
  it("deve gerar todos os registros com 240 posições", () => {
    const resultado = gerarCnab240Santander(dadosValidos);
    const linhas = obterLinhas(resultado.conteudo);

    expect(linhas.length).toBeGreaterThan(0);

    for (const linha of linhas) {
      expect(linha).toHaveLength(240);
    }
  });

  it("deve gerar dois lotes para transferências dos tipos 1 e 2", () => {
    const resultado = gerarCnab240Santander(dadosValidos);

    expect(resultado.quantidadeLotes).toBe(2);
    expect(resultado.quantidadeTransferencias).toBe(2);
  });

  it("deve gerar nove registros para duas transferências de tipos diferentes", () => {
    const resultado = gerarCnab240Santander(dadosValidos);
    const linhas = obterLinhas(resultado.conteudo);

    // Header arquivo: 1
    // Lote tipo 1: header + A + trailer = 3
    // Lote tipo 2: header + A + B + trailer = 4
    // Trailer arquivo: 1
    // Total: 9

    expect(linhas).toHaveLength(9);
    expect(resultado.quantidadeRegistros).toBe(9);
  });

  it("deve iniciar com header e terminar com trailer do arquivo", () => {
    const resultado = gerarCnab240Santander(dadosValidos);
    const linhas = obterLinhas(resultado.conteudo);

    expect(linhas[0].slice(0, 8)).toBe("03300000");
    expect(linhas.at(-1)?.slice(0, 8)).toBe("03399999");
  });

  it("deve gerar os segmentos A e B corretamente", () => {
    const resultado = gerarCnab240Santander(dadosValidos);
    const linhas = obterLinhas(resultado.conteudo);

    const segmentos = linhas
      .filter((linha) => linha.slice(7, 8) === "3")
      .map((linha) => linha.slice(13, 14));

    expect(segmentos).toEqual(["A", "A", "B"]);
  });

  it("deve calcular o valor total das transferências", () => {
    const resultado = gerarCnab240Santander(dadosValidos);

    expect(resultado.valorTotal).toBe(351);
  });

  it("deve preencher a quantidade de lotes no trailer do arquivo", () => {
    const resultado = gerarCnab240Santander(dadosValidos);
    const linhas = obterLinhas(resultado.conteudo);

    const trailerArquivo = linhas.at(-1)!;

    expect(trailerArquivo.slice(17, 23)).toBe("000002");
    expect(trailerArquivo.slice(23, 29)).toBe("000009");
  });

  it("deve gerar apenas um lote quando houver somente tipo 1", () => {
    const resultado = gerarCnab240Santander({
      ...dadosValidos,
      transferencias: [transferenciaTipo1],
    });

    expect(resultado.quantidadeLotes).toBe(1);
    expect(resultado.quantidadeRegistros).toBe(5);
  });

  it("deve gerar apenas um lote quando houver somente tipo 2", () => {
    const resultado = gerarCnab240Santander({
      ...dadosValidos,
      transferencias: [transferenciaTipo2],
    });

    expect(resultado.quantidadeLotes).toBe(1);
    expect(resultado.quantidadeRegistros).toBe(6);
  });

  it("deve rejeitar lista vazia de transferências", () => {
    expect(() =>
      gerarCnab240Santander({
        ...dadosValidos,
        transferencias: [],
      })
    ).toThrow("É necessário informar pelo menos uma transferência");
  });

  it("deve rejeitar transferência com valor negativo", () => {
    expect(() =>
      gerarCnab240Santander({
        ...dadosValidos,
        transferencias: [
          {
            ...transferenciaTipo1,
            valor: -10,
          },
        ],
      })
    ).toThrow("O valor da transferência deve ser maior que zero");
  });

  it("deve rejeitar transferência com valor zero", () => {
    expect(() =>
      gerarCnab240Santander({
        ...dadosValidos,
        transferencias: [
          {
            ...transferenciaTipo1,
            valor: 0,
          },
        ],
      })
    ).toThrow("O valor da transferência deve ser maior que zero");
  });

  it("deve rejeitar documento inválido no Segmento B", () => {
    expect(() =>
      gerarCnab240Santander({
        ...dadosValidos,
        transferencias: [
          {
            ...transferenciaTipo2,
            cpfCnpj: "123",
          },
        ],
      })
    ).toThrow("CPF/CNPJ do favorecido deve ter 11 ou 14 dígitos");
  });

  it("deve utilizar quebra de linha CRLF", () => {
    const resultado = gerarCnab240Santander(dadosValidos);

    expect(resultado.conteudo).toContain("\r\n");
    expect(resultado.conteudo.endsWith("\r\n")).toBe(true);
  });
});
