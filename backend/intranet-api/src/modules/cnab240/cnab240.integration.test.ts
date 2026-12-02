
import {
  describe,
  it,
  expect,
  beforeEach,
  afterAll,
} from "vitest";

import request from "supertest";
import jwt from "jsonwebtoken";
import ExcelJS from "exceljs";

import { app } from "../../app";
import { env } from "../../config/env";

const endpoint = "/v1/cnab240/validar-planilha";

const jwtSecretOriginal = process.env.JWT_SECRET;

const jwtSecretTeste =
  "segredo-exclusivo-para-testes-cnab-integracao-123456789";

const originPermitida = new URL(env.FRONTEND_URL).origin;

function cookieDeTeste(): string {
  const token = jwt.sign(
    {
      sub: "usuario.teste",
      nome_completo: "FUNCIONARIO TESTE",
      department: "TI",
      physicalDeliveryOfficeName: "MATRIZ",
      email: "teste@empresa.com.br",
      ramal: "9512",
      grupos: ["GG_INTRANET_CNAB240"],
    },
    jwtSecretTeste,
    {
      algorithm: "HS256",
      expiresIn: "45m",
    }
  );

  return `access_token=${token}`;
}

async function criarPlanilhaTeste(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();

  const sheet = workbook.addWorksheet("TRANSFERENCIAS");

  sheet.addRow([
    "BANCO",
    "AGENCIA",
    "CONTA",
    "CPF_CNPJ",
    "NOME_FAVORECIDO",
    "VALOR",
    "DV",
    "TIPO",
    "DESCRICAO",
  ]);

  sheet.addRow([
    "033",
    "1234",
    "123456",
    "12345678909",
    "FUNCIONARIO TESTE",
    150.75,
    "1",
    1,
    "PAGAMENTO TESTE",
  ]);

  sheet.addRow([
    "756",
    "4321",
    "654321",
    "98765432100",
    "OUTRO FUNCIONARIO",
    200.25,
    "2",
    2,
    "PAGAMENTO TESTE",
  ]);

  const arquivo = await workbook.xlsx.writeBuffer();

  return Buffer.from(arquivo);
}

describe("Integração real do CNAB240", () => {
  beforeEach(() => {
    process.env.JWT_SECRET = jwtSecretTeste;
  });

  afterAll(() => {
    if (jwtSecretOriginal === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = jwtSecretOriginal;
    }
  });

  it("deve receber e validar uma planilha Excel real", async () => {
    const planilha = await criarPlanilhaTeste();

    const response = await request(app)
      .post(endpoint)
      .set("Origin", originPermitida)
      .set("Cookie", cookieDeTeste())
      .attach(
        "arquivo",
        planilha,
        "transferencias-teste.xlsx"
      );

    expect(response.status).toBe(200);

    expect(response.body.message).toBe(
      "Planilha validada com sucesso."
    );

    expect(response.body.data.totalRegistros).toBe(2);

    expect(response.body.data.valorTotal).toBe(351);

    expect(response.body.data.transferencias).toHaveLength(2);

    expect(
      response.body.data.transferencias[0].nome
    ).toBe("FUNCIONARIO TESTE");

    expect(
      response.body.data.transferencias[0].valor
    ).toBe(150.75);

    expect(
      response.body.data.transferencias[1].valor
    ).toBe(200.25);
  });
});
