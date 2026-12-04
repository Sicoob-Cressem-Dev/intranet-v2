import { describe, it, expect } from "vitest";
import { prepareRamal, type RamalRow } from "./ramais.rules";

const row: RamalRow = {
  ID: 1,
  RAMAL: "214",
  NOME: "Pessoa Teste",
  DEPARTAMENTO: "TI",
  EMAIL: "teste@sicoob.com.br",
  LOGIN: "abc",
};

describe("regras de visibilidade dos ramais", () => {
  it("oculta nomes e departamentos reservados", () => {
    expect(prepareRamal({ ...row, NOME: " Mônica Teste " })).toBeNull();
    expect(prepareRamal({ ...row, DEPARTAMENTO: "Sala TI" })).toBeNull();
  });

  it("oculta contatos sem informação útil", () => {
    expect(
      prepareRamal({
        ...row,
        RAMAL: "0",
        LOGIN: "teste_login",
        EMAIL: "x@example.com",
      }),
    ).toBeNull();
  });

  it("preserva contatos úteis e não expõe e-mail inválido", () => {
    expect(prepareRamal({ ...row, EMAIL: "x@example.com" })).toMatchObject({
      EMAIL: null,
      EMAIL_STATUS: "invalid",
      LOGIN: "ABC",
    });
  });

  it("preserva e-mail corporativo e distingue ausência", () => {
    expect(prepareRamal(row)?.EMAIL).toBe(row.EMAIL);
    expect(prepareRamal({ ...row, EMAIL: "sem email" })).not.toHaveProperty(
      "EMAIL_STATUS",
    );
  });
});
