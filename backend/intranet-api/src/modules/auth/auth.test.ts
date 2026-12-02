import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { loginSchema } from "./auth.schema";
import express from "express";
import cookieParser from "cookie-parser";
import request from "supertest";
import jwt from "jsonwebtoken";
import { createAuthRoutes } from "./auth.routes";
import type { AdAuthenticator } from "./auth.service";
import { authorizeGroups } from "../../shared/middleware/authorize-groups.middleware";

describe("Validação de login", () => {
  it("deve aceitar usuário e senha válidos", () => {
    const result = loginSchema.safeParse({
      username: "usuario.teste",
      password: "senha-ficticia",
    });

    expect(result.success).toBe(true);
  });

  it("deve rejeitar usuário vazio", () => {
    const result = loginSchema.safeParse({
      username: "",
      password: "senha-ficticia",
    });

    expect(result.success).toBe(false);
  });

  it("deve rejeitar senha vazia", () => {
    const result = loginSchema.safeParse({
      username: "usuario.teste",
      password: "",
    });

    expect(result.success).toBe(false);
  });

  it("deve rejeitar login sem senha", () => {
    const result = loginSchema.safeParse({
      username: "usuario.teste",
    });

    expect(result.success).toBe(false);
  });
});

describe("Rotas de autenticação", () => {
  const jwtSecretAnterior = process.env.JWT_SECRET;

  const usuarioSimulado = {
    username: "usuario.teste",
    nome_completo: "Usuário de Teste",
    department: "TI",
    physicalDeliveryOfficeName: "Matriz",
    email: "usuario.teste@example.com",
    ramal: "1234",
    grupos: ["GG_USERS_SUPORTE"],
  };

  function criarAplicacao(authService: AdAuthenticator) {
    const app = express();

    app.use(express.json());
    app.use(cookieParser());

    app.use("/v1/auth", createAuthRoutes(authService));

    return app;
  }

  beforeEach(() => {
    process.env.JWT_SECRET = "segredo-ficticio-exclusivo-para-testes-123456789";
  });

  afterEach(() => {
    if (jwtSecretAnterior === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = jwtSecretAnterior;
    }
  });

  it("deve autenticar um usuário válido", async () => {
    const authService: AdAuthenticator = {
      authenticate: async () => usuarioSimulado,
    };

    const app = criarAplicacao(authService);

    const response = await request(app).post("/v1/auth/login").send({
      username: "usuario.teste",
      password: "senha-ficticia",
    });

    expect(response.status).toBe(200);
    expect(response.body.username).toBe("usuario.teste");
    expect(response.body.grupos).toContain("GG_USERS_SUPORTE");

    expect(response.headers["set-cookie"]).toBeDefined();
    expect(JSON.stringify(response.headers["set-cookie"])).toContain(
      "HttpOnly",
    );

    expect(response.body.access_token).toBeUndefined();
  });

  it("deve rejeitar credenciais inválidas", async () => {
    const authService: AdAuthenticator = {
      authenticate: async () => null,
    };

    const app = criarAplicacao(authService);

    const response = await request(app).post("/v1/auth/login").send({
      username: "usuario.teste",
      password: "senha-incorreta",
    });

    expect(response.status).toBe(401);
  });

  it("deve impedir acesso ao /me sem autenticação", async () => {
    const authService: AdAuthenticator = {
      authenticate: async () => null,
    };

    const app = criarAplicacao(authService);

    const response = await request(app).get("/v1/auth/me");

    expect(response.status).toBe(401);
  });

  it("deve retornar o usuário autenticado no /me", async () => {
    const authService: AdAuthenticator = {
      authenticate: async () => usuarioSimulado,
    };

    const app = criarAplicacao(authService);
    const agente = request.agent(app);

    await agente
      .post("/v1/auth/login")
      .send({
        username: "usuario.teste",
        password: "senha-ficticia",
      })
      .expect(200);

    const response = await agente.get("/v1/auth/me");

    expect(response.status).toBe(200);
    expect(response.body.username).toBe("usuario.teste");
    expect(response.body.department).toBe("TI");
  });

  it("deve remover o cookie no logout", async () => {
    const authService: AdAuthenticator = {
      authenticate: async () => usuarioSimulado,
    };

    const app = criarAplicacao(authService);
    const agente = request.agent(app);

    await agente
      .post("/v1/auth/login")
      .send({
        username: "usuario.teste",
        password: "senha-ficticia",
      })
      .expect(200);

    const response = await agente.post("/v1/auth/logout");

    expect(response.status).toBe(200);
    expect(JSON.stringify(response.headers["set-cookie"])).toContain(
      "access_token=",
    );
  });

  it("deve rejeitar JWT expirado no /me", async () => {
    const authService: AdAuthenticator = {
      authenticate: async () => null,
    };
    const app = criarAplicacao(authService);

    const tokenExpirado = jwt.sign(
      {
        sub: usuarioSimulado.username,
        nome_completo: usuarioSimulado.nome_completo,
        department: usuarioSimulado.department,
        physicalDeliveryOfficeName: usuarioSimulado.physicalDeliveryOfficeName,
        email: usuarioSimulado.email,
        ramal: usuarioSimulado.ramal,
        grupos: usuarioSimulado.grupos,
      },
      process.env.JWT_SECRET!,
      { algorithm: "HS256", expiresIn: -1 },
    );

    const response = await request(app)
      .get("/v1/auth/me")
      .set("Cookie", `access_token=${tokenExpirado}`);

    expect(response.status).toBe(401);
    expect(response.body.detail).toBe("Token inválido ou expirado.");
  });

  it("deve rejeitar JWT adulterado no /me", async () => {
    const authService: AdAuthenticator = {
      authenticate: async () => null,
    };
    const app = criarAplicacao(authService);

    const tokenOriginal = jwt.sign(
      {
        sub: usuarioSimulado.username,
        nome_completo: usuarioSimulado.nome_completo,
        department: usuarioSimulado.department,
        physicalDeliveryOfficeName: usuarioSimulado.physicalDeliveryOfficeName,
        email: usuarioSimulado.email,
        ramal: usuarioSimulado.ramal,
        grupos: usuarioSimulado.grupos,
      },
      process.env.JWT_SECRET!,
      { algorithm: "HS256", expiresIn: "45m" },
    );

    const partes = tokenOriginal.split(".");
    const assinatura = partes[2];
    partes[2] = `${assinatura[0] === "a" ? "b" : "a"}${assinatura.slice(1)}`;
    const tokenAdulterado = partes.join(".");

    const response = await request(app)
      .get("/v1/auth/me")
      .set("Cookie", `access_token=${tokenAdulterado}`);

    expect(response.status).toBe(401);
    expect(response.body.detail).toBe("Token inválido ou expirado.");
  });
});

describe("Autorização por grupos do AD", () => {
  function criarAppComGrupo(grupos: string[] | null) {
    const app = express();

    app.use(express.json());

    app.use((req, _res, next) => {
      if (grupos !== null) {
        (req as any).user = {
          sub: "usuario.teste",
          grupos,
        };
      }

      next();
    });

    app.get(
      "/rota-protegida",
      authorizeGroups(["GG_USERS_SUPORTE", "GG_INTRANET_FULL"]),
      (_req, res) => {
        res.status(200).json({
          message: "Acesso permitido.",
        });
      },
    );

    return app;
  }

  it("deve permitir funcionário do grupo autorizado", async () => {
    const app = criarAppComGrupo(["GG_USERS_SUPORTE"]);

    const response = await request(app).get("/rota-protegida");

    expect(response.status).toBe(200);
    expect(response.body.message).toBe("Acesso permitido.");
  });

  it("deve negar funcionário sem grupo autorizado", async () => {
    const app = criarAppComGrupo(["GG_OUTRO_GRUPO"]);

    const response = await request(app).get("/rota-protegida");

    expect(response.status).toBe(403);
    expect(response.body.detail).toBe("Acesso negado.");
  });

  it("deve retornar 401 para funcionário não autenticado", async () => {
    const app = criarAppComGrupo(null);

    const response = await request(app).get("/rota-protegida");

    expect(response.status).toBe(401);
    expect(response.body.detail).toBe("Usuário não autenticado.");
  });
});
