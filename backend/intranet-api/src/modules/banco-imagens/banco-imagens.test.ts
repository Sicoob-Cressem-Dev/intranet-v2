import { describe, expect, it } from "vitest";
import { imageSchema, querySchema, idSchema } from "./banco-imagens.schema";
import { writesEnabled, requireWrites } from "./banco-imagens.rules";

describe("Banco de Imagens", () => {
  it("valida limites em bytes", () =>
    expect(
      imageSchema.safeParse({ titulo: "á".repeat(101), idCategoria: 1 })
        .success,
    ).toBe(false));
  it("aceita título válido", () =>
    expect(
      imageSchema.safeParse({ titulo: "Campanha", idCategoria: 1 }).success,
    ).toBe(true));
  it("rejeita data inexistente", () =>
    expect(
      imageSchema.safeParse({
        titulo: "Teste",
        idCategoria: 1,
        dtInicio: "2026-02-30",
      }).success,
    ).toBe(false));
  it("rejeita vigência invertida", () =>
    expect(
      imageSchema.safeParse({
        titulo: "Teste",
        idCategoria: 1,
        dtInicio: "2026-12-02",
        dtFim: "2026-12-01",
      }).success,
    ).toBe(false));
  it("limita paginação", () =>
    expect(querySchema.safeParse({ limite: 101 }).success).toBe(false));
  it("rejeita ordenação desconhecida", () =>
    expect(querySchema.safeParse({ ordenacao: "SQL" }).success).toBe(false));
  it("rejeita ID inválido", () =>
    expect(idSchema.safeParse("-1").success).toBe(false));
  it("bloqueia gravações em testes", () => {
    expect(writesEnabled()).toBe(false);
    expect(requireWrites).toThrow();
  });
});

import express from "express";
import request from "supertest";
import { authorizeGroups } from "../../shared/middleware/authorize-groups.middleware";
import { AD_GROUPS } from "../../config/ad-groups";
import type { AuthenticatedRequest } from "../../shared/middleware/auth.middleware";
const app = express();
app.use((req: AuthenticatedRequest, _res, next) => {
  const group = req.get("x-test-group");
  if (group)
    req.user = {
      sub: "teste",
      nome_completo: "Teste",
      department: "",
      physicalDeliveryOfficeName: "",
      email: "",
      ramal: "",
      grupos: [group],
    };
  next();
});
app.get(
  "/",
  authorizeGroups([AD_GROUPS.SUPORTE, AD_GROUPS.MARKETING]),
  (_req, res) => res.sendStatus(200),
);
describe("Permissões", () => {
  it.each([AD_GROUPS.SUPORTE, AD_GROUPS.MARKETING])(
    "autoriza %s",
    async (group) =>
      expect(
        (await request(app).get("/").set("x-test-group", group)).status,
      ).toBe(200),
  );
  it("nega Todo Mundo", async () =>
    expect(
      (await request(app).get("/").set("x-test-group", AD_GROUPS.TODO_MUNDO))
        .status,
    ).toBe(403));
  it("nega anônimo", async () =>
    expect((await request(app).get("/")).status).toBe(401));
});
