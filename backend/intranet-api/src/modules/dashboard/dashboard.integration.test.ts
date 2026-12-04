import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { app } from "../../app";
import { AD_GROUPS } from "../../config/ad-groups";
import { dashboardRepository } from "./dashboard.repository";

vi.mock("./dashboard.repository", () => ({
  dashboardRepository: {
    listarSemana: vi.fn(),
    listarPaginas: vi.fn(),
    registrarPagina: vi.fn(),
    registrarSessao: vi.fn(),
  },
}));

const secret = "dashboard-integration-test-secret-not-for-production";

function cookie(grupos: string[], expiresIn = 60) {
  return `access_token=${jwt.sign({ sub: "teste", nome_completo: "Pessoa Teste", department: "TI", physicalDeliveryOfficeName: "", email: "", ramal: "", grupos }, secret, { algorithm: "HS256", expiresIn })}`;
}

const base = "/v1/dashboard";

describe("Dashboard - integração com middlewares reais", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("JWT_SECRET", secret);
    vi.stubEnv("ACCESS_LOG_ENABLED", "true");
    vi.stubEnv("NODE_ENV", "test");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("rejeita sessão ausente", async () => {
    expect((await request(app).get(`${base}/acessos`)).status).toBe(401);
    expect(dashboardRepository.listarSemana).not.toHaveBeenCalled();
  });

  it("rejeita token expirado", async () => {
    expect(
      (
        await request(app)
          .get(`${base}/acessos`)
          .set("Cookie", cookie([AD_GROUPS.SUPORTE], -60))
      ).status,
    ).toBe(401);
  });

  it("rejeita grupo não autorizado", async () => {
    expect(
      (await request(app).get(`${base}/acessos`).set("Cookie", cookie([])))
        .status,
    ).toBe(403);
    expect(dashboardRepository.listarSemana).not.toHaveBeenCalled();
  });

  it.each([AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO])(
    "permite grupo %s",
    async (grupo) => {
      vi.mocked(dashboardRepository.listarSemana).mockResolvedValue([]);
      expect(
        (
          await request(app)
            .get(`${base}/acessos`)
            .set("Cookie", cookie([grupo]))
        ).status,
      ).toBe(200);
    },
  );

  it("não grava sessão no ambiente de testes mesmo com flag ativa", async () => {
    expect(
      (
        await request(app)
          .get("/v1/auth/me")
          .set("Cookie", cookie([AD_GROUPS.SUPORTE]))
      ).status,
    ).toBe(200);
    expect(dashboardRepository.registrarSessao).not.toHaveBeenCalled();
  });

  it("rejeita POST de origem não autorizada", async () => {
    expect(
      (
        await request(app)
          .post(`${base}/paginas/acesso`)
          .set("Origin", "https://invalid.example")
          .set("Cookie", cookie([AD_GROUPS.SUPORTE]))
          .send({ pagina: "/auth/ramais" })
      ).status,
    ).toBe(403);
    expect(dashboardRepository.registrarPagina).not.toHaveBeenCalled();
  });
});
