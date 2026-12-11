import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import express from "express";
import { dashboardRoutes } from "./dashboard.routes";
import { dashboardRepository } from "./dashboard.repository";
import { AD_GROUPS } from "../../config/ad-groups";
import type { AuthenticatedRequest } from "../../shared/middleware/auth.middleware";
import { AppError } from "../../shared/errors/app-error";
import { limitar } from "./dashboard.service";

vi.mock("./dashboard.repository", () => ({
  dashboardRepository: {
    listarSemana: vi.fn(),
    listarPaginas: vi.fn(),
    registrarPagina: vi.fn(),
    registrarSessao: vi.fn(),
  },
}));

const app = express();

app.use(express.json());

app.use((req: AuthenticatedRequest, _res, next) => {
  if (req.get("x-test-user"))
    req.user = {
      sub: "teste",
      nome_completo: "Pessoa Teste",
      department: "TI",
      physicalDeliveryOfficeName: "",
      email: "",
      ramal: "",
      grupos: [req.get("x-test-group") ?? AD_GROUPS.TODO_MUNDO],
    };
  next();
});

app.use("/v1/dashboard", dashboardRoutes);

app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    res
      .status(err instanceof AppError ? err.statusCode : 500)
      .json({ error: err instanceof AppError ? err.message : "Erro interno" });
  },
);

const base = "/v1/dashboard";

describe("Dashboard", () => {
  beforeEach(() => vi.resetAllMocks());

  it("rejeita consulta sem usuário", async () => {
    expect((await request(app).get(`${base}/acessos`)).status).toBe(401);
  });

  it("retorna gráfico", async () => {
    vi.mocked(dashboardRepository.listarSemana).mockResolvedValue([
      { DIA: "SEG", ACESSOS: 2 },
    ]);
    const res = await request(app)
      .get(`${base}/acessos`)
      .set("x-test-user", "1");
    expect(res.body).toEqual([{ DIA: "SEG", ACESSOS: 2 }]);
  });

  it("restringe consulta de atalhos à identidade e páginas permitidas", async () => {
    vi.mocked(dashboardRepository.listarPaginas).mockResolvedValue([]);
    const res = await request(app)
      .get(`${base}/paginas/mais-acessadas?limit=6`)
      .set("x-test-user", "1");
    expect(res.status).toBe(200);
    expect(dashboardRepository.listarPaginas).toHaveBeenCalledWith(
      "teste",
      [
        "/auth/ramais",
        "/auth/aniversariantes",
        "/auth/solicitacao_patrocinio",
        "/auth/gerenciamento_patrocinio",
        "/auth/solicitacao_reembolso",
        "/auth/gerenciamento_reembolso",
      ],
      6,
    );
  });

  it.each(["0", "13", "abc", "1.5"])("rejeita limite %s", async (limit) => {
    expect(
      (
        await request(app)
          .get(`${base}/paginas/mais-acessadas?limit=${limit}`)
          .set("x-test-user", "1")
      ).status,
    ).toBe(400);
  });

  it("ignora Home", async () => {
    expect(
      (
        await request(app)
          .post(`${base}/paginas/acesso`)
          .set("x-test-user", "1")
          .send({ pagina: "/auth/home" })
      ).status,
    ).toBe(204);
  });

  it("rejeita página sem permissão", async () => {
    expect(
      (
        await request(app)
          .post(`${base}/paginas/acesso`)
          .set("x-test-user", "1")
          .set("x-test-group", "OUTRO")
          .send({ pagina: "/auth/ramais" })
      ).status,
    ).toBe(403);
  });

  it.each([
    "/auth/ramais",
    "/auth/solicitacao_patrocinio",
    "/auth/gerenciamento_patrocinio",
    "/auth/solicitacao_reembolso",
    "/auth/gerenciamento_reembolso",
  ])("reconhece %s e desabilita a gravação em testes", async (pagina) => {
    const res = await request(app)
      .post(`${base}/paginas/acesso`)
      .set("x-test-user", "1")
      .send({ pagina });
    expect(res.body.registrado).toBe(false);
    expect(dashboardRepository.registrarPagina).not.toHaveBeenCalled();
  });

  it.each(["/auth/banco_imagens", "/auth/banco_imagens_administracao"])("autoriza Marketing em %s", async (pagina) => {
    const res = await request(app).post(`${base}/paginas/acesso`).set("x-test-user", "1").set("x-test-group", AD_GROUPS.MARKETING).send({ pagina });
    expect(res.status).toBe(200);
    expect(res.body.registrado).toBe(false);
    const denied = await request(app).post(`${base}/paginas/acesso`).set("x-test-user", "1").send({ pagina });
    expect(denied.status).toBe(403);
  });

  it("rejeita parâmetros na página", async () => {
    expect(
      (
        await request(app)
          .post(`${base}/paginas/acesso`)
          .set("x-test-user", "1")
          .send({ pagina: "/auth/ramais?cpf=123" })
      ).status,
    ).toBe(400);
  });

  it("limita texto sem cortar Unicode", () =>
    expect(limitar("áé", 3)).toBe("á"));
});
