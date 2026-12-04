import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import express from "express";
import request from "supertest";
import { accessLogMiddleware } from "./access-log.middleware";
import type { AuthenticatedRequest } from "./auth.middleware";
import { dashboardRepository } from "../../modules/dashboard/dashboard.repository";
import { gravacaoHabilitada } from "../../modules/dashboard/dashboard.service";

vi.mock("../../modules/dashboard/dashboard.repository", () => ({
  dashboardRepository: { registrarSessao: vi.fn() },
}));

vi.mock(
  "../../modules/dashboard/dashboard.service",
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import("../../modules/dashboard/dashboard.service")
    >()),
    gravacaoHabilitada: vi.fn(),
  }),
);

const app = express();

app.get(
  "/me",
  (req: AuthenticatedRequest, _res, next) => {
    if (req.get("x-test-user"))
      req.user = {
        sub: "teste",
        nome_completo: "Pessoa Teste",
        department: "TI",
        physicalDeliveryOfficeName: "",
        email: "",
        ramal: "",
        grupos: [],
      };
    next();
  },
  accessLogMiddleware,
  (_req, res) => {
    res.sendStatus(200);
  },
);

describe("Middleware de registro de sessão", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(gravacaoHabilitada).mockReturnValue(true);
  });
  afterEach(() => vi.restoreAllMocks());

  it("não registra usuário ausente", async () => {
    expect((await request(app).get("/me")).status).toBe(200);
    expect(dashboardRepository.registrarSessao).not.toHaveBeenCalled();
  });

  it("não registra com flag desabilitada", async () => {
    vi.mocked(gravacaoHabilitada).mockReturnValue(false);
    await request(app).get("/me").set("x-test-user", "1");
    expect(dashboardRepository.registrarSessao).not.toHaveBeenCalled();
  });

  it("encaminha identidade autenticada e user agent ao repository", async () => {
    expect(
      (
        await request(app)
          .get("/me")
          .set("x-test-user", "1")
          .set("User-Agent", "Teste")
      ).status,
    ).toBe(200);
    expect(dashboardRepository.registrarSessao).toHaveBeenCalledWith(
      { usuario: "teste", nomeCompleto: "Pessoa Teste" },
      expect.any(String),
      "Teste",
    );
  });

  it("preserva resposta quando auditoria falha", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(dashboardRepository.registrarSessao).mockRejectedValue(
      new Error("Falha simulada"),
    );
    expect((await request(app).get("/me").set("x-test-user", "1")).status).toBe(
      200,
    );
    expect(log).toHaveBeenCalled();
  });
});
