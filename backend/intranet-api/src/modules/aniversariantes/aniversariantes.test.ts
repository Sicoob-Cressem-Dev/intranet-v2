import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { app } from "../../app";
import { AD_GROUPS } from "../../config/ad-groups";
import { aniversariantesRepository } from "./aniversariantes.repository";

vi.mock("./aniversariantes.repository", () => ({
  aniversariantesRepository: { listarHoje: vi.fn(), listarPorMes: vi.fn() },
}));

const hoje = vi.mocked(aniversariantesRepository.listarHoje);

const mes = vi.mocked(aniversariantesRepository.listarPorMes);

const original = process.env.JWT_SECRET;

const secret = "segredo-exclusivo-testes-aniversariantes-123456789";

function cookie(grupos: string[] = [AD_GROUPS.TODO_MUNDO]) {
  return `access_token=${jwt.sign({ sub: "usuario.teste", nome_completo: "FUNCIONARIO TESTE", department: "TI", physicalDeliveryOfficeName: "MATRIZ", email: "teste@example.com", ramal: "1000", grupos }, secret, { algorithm: "HS256", expiresIn: "45m" })}`;
}

const pessoa = { NOME: "PESSOA TESTE", SETOR: "TI", RAMAL: "1000" };

const diaUrl = "/v1/aniversariantes/hoje";

const mesUrl = "/v1/aniversariantes";

describe("Módulo de Aniversariantes", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    process.env.JWT_SECRET = secret;
  });

  afterAll(() => {
    if (original === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = original;
  });

  describe("Consulta diária", () => {
    it("retorna 401 sem sessão", async () => {
      expect((await request(app).get(diaUrl)).status).toBe(401);
      expect(hoje).not.toHaveBeenCalled();
    });

    it("retorna 403 sem permissão", async () => {
      expect(
        (await request(app).get(diaUrl).set("Cookie", cookie([]))).status,
      ).toBe(403);
      expect(hoje).not.toHaveBeenCalled();
    });

    it.each([AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO])(
      "permite grupo %s",
      async (grupo) => {
        hoje.mockResolvedValue([]);
        const res = await request(app)
          .get(diaUrl)
          .set("Cookie", cookie([grupo]));
        expect(res.status).toBe(200);
        expect(res.body).toEqual({ total: 0, data: [] });
      },
    );

    it("retorna aniversariantes", async () => {
      hoje.mockResolvedValue([pessoa]);
      const res = await request(app).get(diaUrl).set("Cookie", cookie());
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ total: 1, data: [pessoa] });
    });

    it("normaliza ramais nulos e numéricos", async () => {
      hoje.mockResolvedValue([
        { ...pessoa, RAMAL: null },
        { ...pessoa, RAMAL: 1000 },
      ]);
      const res = await request(app).get(diaUrl).set("Cookie", cookie());
      expect(res.status).toBe(200);
      expect(
        res.body.data.map((item: { RAMAL: string }) => item.RAMAL),
      ).toEqual(["", "1000"]);
    });

    it("retorna 500 sem expor detalhes", async () => {
      hoje.mockRejectedValue(new Error("Falha simulada"));
      const res = await request(app).get(diaUrl).set("Cookie", cookie());
      expect(res.status).toBe(500);
      expect(res.body.error).toBe("Falha ao listar aniversariantes do dia.");
    });
  });

  describe("Consulta mensal", () => {
    it("retorna 401 sem sessão", async () => {
      expect((await request(app).get(mesUrl).query({ mes: 12 })).status).toBe(
        401,
      );
      expect(mes).not.toHaveBeenCalled();
    });

    it("retorna 403 sem permissão", async () => {
      expect(
        (
          await request(app)
            .get(mesUrl)
            .query({ mes: 12 })
            .set("Cookie", cookie([]))
        ).status,
      ).toBe(403);
      expect(mes).not.toHaveBeenCalled();
    });

    it("retorna aniversariantes do mês", async () => {
      const row = { ...pessoa, DIA: 15, MES: 12 };
      mes.mockResolvedValue([row]);
      const res = await request(app)
        .get(mesUrl)
        .query({ mes: 12 })
        .set("Cookie", cookie());
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ total: 1, data: [row] });
      expect(mes).toHaveBeenCalledWith(12);
    });

    it.each(["1", "01", "12"])("aceita mês %s", async (value) => {
      mes.mockResolvedValue([]);
      expect(
        (
          await request(app)
            .get(mesUrl)
            .query({ mes: value })
            .set("Cookie", cookie())
        ).status,
      ).toBe(200);
      expect(mes).toHaveBeenCalledWith(Number(value));
    });

    it.each(["0", "13", "-1", "1.5", "abc", ""])(
      "rejeita mês %s",
      async (value) => {
        expect(
          (
            await request(app)
              .get(mesUrl)
              .query({ mes: value })
              .set("Cookie", cookie())
          ).status,
        ).toBe(400);
        expect(mes).not.toHaveBeenCalled();
      },
    );

    it("rejeita ausência de mês", async () => {
      expect(
        (await request(app).get(mesUrl).set("Cookie", cookie())).status,
      ).toBe(400);
      expect(mes).not.toHaveBeenCalled();
    });

    it("rejeita mês duplicado", async () => {
      expect(
        (
          await request(app)
            .get(`${mesUrl}?mes=1&mes=2`)
            .set("Cookie", cookie())
        ).status,
      ).toBe(400);
      expect(mes).not.toHaveBeenCalled();
    });

    it("retorna 500 sem expor detalhes", async () => {
      mes.mockRejectedValue(new Error("Falha simulada"));
      const res = await request(app)
        .get(mesUrl)
        .query({ mes: 12 })
        .set("Cookie", cookie());
      expect(res.status).toBe(500);
      expect(res.body.error).toBe("Falha ao listar aniversariantes do mês.");
    });
  });
});
