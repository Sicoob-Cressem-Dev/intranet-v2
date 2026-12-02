import { describe, it, expect } from "vitest";
import express from "express";
import request from "supertest";
import { csrfMiddleware } from "./csrf.middleware";
import { env } from "../../config/env";

function criarAppDeTeste() {
  const app = express();

  app.use(express.json());
  app.use(csrfMiddleware);

  app.get("/teste", (_req, res) => {
    res.status(200).json({ message: "OK" });
  });

  app.post("/teste", (_req, res) => {
    res.status(200).json({ message: "OK" });
  });

  return app;
}

describe("Middleware CSRF", () => {
  const app = criarAppDeTeste();

  it("deve permitir requisições GET sem Origin", async () => {
    const response = await request(app).get("/teste");

    expect(response.status).toBe(200);
  });

  it("deve permitir POST com Origin autorizado", async () => {
    const response = await request(app)
      .post("/teste")
      .set("Origin", env.FRONTEND_URL);

    expect(response.status).toBe(200);
  });

  it("deve bloquear POST com Origin não autorizado", async () => {
    const response = await request(app)
      .post("/teste")
      .set("Origin", "https://site-malicioso.com");

    expect(response.status).toBe(403);
    expect(response.body.detail).toBe("Requisição bloqueada por segurança.");
  });

  it("deve bloquear POST sem Origin e sem Referer", async () => {
    const response = await request(app).post("/teste");

    expect(response.status).toBe(403);
  });

  it("deve permitir POST com Referer autorizado", async () => {
    const response = await request(app)
      .post("/teste")
      .set("Referer", `${env.FRONTEND_URL}/auth/home`);

    expect(response.status).toBe(200);
  });

  it("deve bloquear Origin malformado", async () => {
    const response = await request(app)
      .post("/teste")
      .set("Origin", "origem-invalida");

    expect(response.status).toBe(403);
    expect(response.body.detail).toBe("Origem da requisição inválida.");
  });

  it("deve priorizar Origin sobre Referer", async () => {
    const response = await request(app)
      .post("/teste")
      .set("Origin", "https://site-malicioso.com")
      .set("Referer", `${env.FRONTEND_URL}/auth/home`);

    expect(response.status).toBe(403);
  });
});
