
import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterAll,
} from "vitest";

import request from "supertest";
import jwt from "jsonwebtoken";

import { app } from "../../app";
import { AD_GROUPS } from "../../config/ad-groups";
import { ramaisRepository } from "./ramais.repository";

vi.mock("./ramais.repository", () => ({
  ramaisRepository: {
    listar: vi.fn(),
  },
}));

const listarMock = vi.mocked(ramaisRepository.listar);

const jwtSecretOriginal = process.env.JWT_SECRET;

const jwtSecretTeste =
  "segredo-exclusivo-para-testes-de-ramais-123456789";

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

describe("GET /v1/ramais", () => {
  beforeEach(() => {
    vi.resetAllMocks();

    process.env.JWT_SECRET = jwtSecretTeste;
  });

  afterAll(() => {
    if (jwtSecretOriginal === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = jwtSecretOriginal;
    }
  });

  it("deve retornar 401 quando o usuário não estiver autenticado", async () => {
    const response = await request(app)
      .get("/v1/ramais");

    expect(response.status).toBe(401);
    expect(listarMock).not.toHaveBeenCalled();
  });

  it.each([
    [AD_GROUPS.CNAB240],
    ["GRUPO_SEM_PERMISSAO"],
    [],
  ])(
    "deve retornar 403 para grupos não autorizados: %j",
    async (...grupos) => {
      const response = await request(app)
        .get("/v1/ramais")
        .set("Cookie", cookieDeTeste(grupos));

      expect(response.status).toBe(403);
      expect(listarMock).not.toHaveBeenCalled();
    },
  );

  it.each([
    AD_GROUPS.SUPORTE,
    AD_GROUPS.TODO_MUNDO,
  ])(
    "deve permitir acesso ao grupo %s",
    async (grupo) => {
      listarMock.mockResolvedValue([]);

      const response = await request(app)
        .get("/v1/ramais")
        .set("Cookie", cookieDeTeste([grupo]));

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ data: [] });
      expect(listarMock).toHaveBeenCalledTimes(1);
    },
  );

  it("deve permitir acesso quando o usuário pertence aos dois grupos autorizados", async () => {
    listarMock.mockResolvedValue([]);

    const response = await request(app)
      .get("/v1/ramais")
      .set(
        "Cookie",
        cookieDeTeste([
          AD_GROUPS.SUPORTE,
          AD_GROUPS.TODO_MUNDO,
        ]),
      );

    expect(response.status).toBe(200);
    expect(listarMock).toHaveBeenCalledTimes(1);
  });

  it("deve retornar os ramais com status 200", async () => {
    const ramais = [
      {
        ID: 1,
        RAMAL: "9512",
        NOME: "FUNCIONARIO TESTE",
        DEPARTAMENTO: "TI",
        EMAIL: "teste@sicoob.com.br",
        LOGIN: "TESTE",
      },
    ];

    listarMock.mockResolvedValue(ramais);

    const response = await request(app)
      .get("/v1/ramais")
      .set(
        "Cookie",
        cookieDeTeste([AD_GROUPS.TODO_MUNDO]),
      );

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: ramais });
  });

  it("deve aplicar o filtro por nome", async () => {
    listarMock.mockResolvedValue([]);

    const response = await request(app)
      .get("/v1/ramais")
      .set(
        "Cookie",
        cookieDeTeste([AD_GROUPS.TODO_MUNDO]),
      )
      .query({ nome: "ana" });

    expect(response.status).toBe(200);

    expect(listarMock).toHaveBeenCalledWith(
      expect.objectContaining({
        nome: "%ANA%",
      }),
    );
  });

  it("deve aplicar ordenação decrescente", async () => {
    listarMock.mockResolvedValue([]);

    const response = await request(app)
      .get("/v1/ramais")
      .set(
        "Cookie",
        cookieDeTeste([AD_GROUPS.TODO_MUNDO]),
      )
      .query({
        sortBy: "nome",
        sortOrder: "desc",
      });

    expect(response.status).toBe(200);

    expect(listarMock).toHaveBeenCalledWith(
      expect.objectContaining({
        sortBy: "nome",
        sortOrder: "DESC",
      }),
    );
  });

  it("deve rejeitar um campo de ordenação inválido", async () => {
    const response = await request(app)
      .get("/v1/ramais")
      .set(
        "Cookie",
        cookieDeTeste([AD_GROUPS.TODO_MUNDO]),
      )
      .query({ sortBy: "invalido" });

    expect(response.status).toBe(400);

    expect(response.body.error).toBe(
      "Parâmetros de consulta inválidos.",
    );

    expect(listarMock).not.toHaveBeenCalled();
  });

  it("deve retornar 500 quando a consulta falhar", async () => {
    listarMock.mockRejectedValue(
      new Error("Falha simulada"),
    );

    const response = await request(app)
      .get("/v1/ramais")
      .set(
        "Cookie",
        cookieDeTeste([AD_GROUPS.TODO_MUNDO]),
      );

    expect(response.status).toBe(500);

    expect(response.body.error).toBe(
      "Falha ao listar ramais.",
    );
  });
});
