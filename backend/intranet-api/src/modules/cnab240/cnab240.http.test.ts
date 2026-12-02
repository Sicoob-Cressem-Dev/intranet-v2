import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { Buffer } from "node:buffer";
import { env } from "../../config/env";
import { app } from "../../app";
import { validarPlanilhaCnab } from "./cnab240.service";

vi.mock("./cnab240.service", () => ({
  validarPlanilhaCnab: vi.fn(),
}));

const validarMock = vi.mocked(validarPlanilhaCnab);

const jwtSecretOriginal = process.env.JWT_SECRET;
const jwtSecretTeste = "segredo-exclusivo-para-testes-de-cnab240-123456789";

const originPermitida = new URL(env.FRONTEND_URL).origin;

const endpoint = "/v1/cnab240/validar-planilha";

function cookieDeTeste(grupos: string[]): string {
  const token = jwt.sign(
    {
      sub: "usuario.teste",
      nome_completo: "FUNCIONARIO TESTE",
      department: "TI",
      physicalDeliveryOfficeName: "MATRIZ",
      email: "teste@empresa.com.br",
      ramal: "9512",
      grupos,
    },
    jwtSecretTeste,
    {
      algorithm: "HS256",
      expiresIn: "45m",
    },
  );

  return `access_token=${token}`;
}

describe("POST /v1/cnab240/validar-planilha", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_SECRET = jwtSecretTeste;
  });

  afterAll(() => {
    if (jwtSecretOriginal === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = jwtSecretOriginal;
    }
  });

  it("deve retornar 401 sem autenticação", async () => {
    const response = await request(app)
      .post(endpoint)
      .set("Origin", originPermitida);

    expect(response.status).toBe(401);
    expect(validarMock).not.toHaveBeenCalled();
  });

  it("deve retornar 403 sem permissão do AD", async () => {
    const response = await request(app)
      .post(endpoint)
      .set("Origin", originPermitida)
      .set("Cookie", cookieDeTeste(["GG_INTRANET_FULL"]));

    expect(response.status).toBe(403);
    expect(validarMock).not.toHaveBeenCalled();
  });

  it("deve permitir acesso ao grupo CNAB240", async () => {
    validarMock.mockResolvedValue({
      transferencias: [],
      totalRegistros: 0,
      valorTotal: 0,
    });

    const response = await request(app)
      .post(endpoint)
      .set("Origin", originPermitida)
      .set("Cookie", cookieDeTeste(["GG_INTRANET_CNAB240"]))
      .attach(
        "arquivo",
        Buffer.from("planilha de teste"),
        "transferencias.xlsx",
      );

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Planilha validada com sucesso.");
    expect(validarMock).toHaveBeenCalledOnce();
  });

  it("deve permitir acesso ao grupo Suporte", async () => {
    validarMock.mockResolvedValue({
      transferencias: [],
      totalRegistros: 0,
      valorTotal: 0,
    });

    const response = await request(app)
      .post(endpoint)
      .set("Origin", originPermitida)
      .set("Cookie", cookieDeTeste(["GG_USERS_SUPORTE"]))
      .attach(
        "arquivo",
        Buffer.from("planilha de teste"),
        "transferencias.xlsx",
      );

    expect(response.status).toBe(200);
    expect(validarMock).toHaveBeenCalledOnce();
  });

  it("deve retornar 400 quando não houver arquivo", async () => {
    const response = await request(app)
      .post(endpoint)
      .set("Origin", originPermitida)
      .set("Cookie", cookieDeTeste(["GG_INTRANET_CNAB240"]));

    expect(response.status).toBe(400);
    expect(validarMock).not.toHaveBeenCalled();
  });

  it("deve retornar 422 para planilha inválida", async () => {
    validarMock.mockRejectedValue(
      new Error("A planilha contém dados inválidos."),
    );

    const response = await request(app)
      .post(endpoint)
      .set("Origin", originPermitida)
      .set("Cookie", cookieDeTeste(["GG_INTRANET_CNAB240"]))
      .attach(
        "arquivo",
        Buffer.from("planilha inválida"),
        "transferencias.xlsx",
      );

    expect(response.status).toBe(422);
    expect(response.body.detail).toContain(
      "A planilha contém dados inválidos.",
    );
  });

  it("deve bloquear requisição de outra origem", async () => {
    const response = await request(app)
      .post(endpoint)
      .set("Origin", "https://site-nao-autorizado.example")
      .set("Cookie", cookieDeTeste(["GG_INTRANET_CNAB240"]));

    expect(response.status).toBe(403);
    expect(validarMock).not.toHaveBeenCalled();
  });
  it("deve retornar 413 para arquivo maior que 5 MB", async () => {
    const arquivoGrande = Buffer.alloc(5 * 1024 * 1024 + 1, 65);

    const response = await request(app)
      .post(endpoint)
      .set("Origin", originPermitida)
      .set("Cookie", cookieDeTeste(["GG_INTRANET_CNAB240"]))
      .attach("arquivo", arquivoGrande, "transferencias.xlsx");

    expect(response.status).toBe(413);
    expect(response.body.detail).toContain("5 MB");
    expect(validarMock).not.toHaveBeenCalled();
  });

  it("deve retornar 415 para extensão inválida", async () => {
    const response = await request(app)
      .post(endpoint)
      .set("Origin", originPermitida)
      .set("Cookie", cookieDeTeste(["GG_INTRANET_CNAB240"]))
      .attach("arquivo", Buffer.from("arquivo de teste"), "transferencias.txt");

    expect(response.status).toBe(415);
    expect(response.body.detail).toContain("Formato inválido");
    expect(validarMock).not.toHaveBeenCalled();
  });

  it("deve retornar 400 para campo de upload incorreto", async () => {
    const response = await request(app)
      .post(endpoint)
      .set("Origin", originPermitida)
      .set("Cookie", cookieDeTeste(["GG_INTRANET_CNAB240"]))
      .attach(
        "documento",
        Buffer.from("arquivo de teste"),
        "transferencias.xlsx",
      );

    expect(response.status).toBe(400);
    expect(validarMock).not.toHaveBeenCalled();
  });
});
