import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import { apiReference } from "@scalar/express-api-reference";
import { openApiDocument } from "./config/openapi";
import { ramaisRoutes } from "./modules/ramais/ramais.routes";
import { errorMiddleware } from "./shared/middleware/error.middleware";
import { apiRateLimiter } from "./shared/middleware/rate-limit.middleware";
import { createAuthRoutes } from "./modules/auth/auth.routes";
import type { AdAuthenticator } from "./modules/auth/auth.service";
import { authMiddleware } from "./shared/middleware/auth.middleware";
import { authorizeGroups } from "./shared/middleware/authorize-groups.middleware";
import { csrfMiddleware } from "./shared/middleware/csrf.middleware";
import { cnab240Routes } from "./modules/cnab240/cnab240.routes";

export const app = express();

app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  })
);

app.use(express.json());

app.use(cookieParser());

app.use("/v1", apiRateLimiter);

app.use("/v1", csrfMiddleware);

//autenticacao simulada enquanto o AD nao possui conexao protegida
const authService: AdAuthenticator = {
  async authenticate() {
    return null;
  },
};

//registrar rotas
app.use("/v1/auth", createAuthRoutes(authService));
app.use(
  "/v1/ramais",
  authMiddleware,
  authorizeGroups(["GG_INTRANET_FULL"]),
  ramaisRoutes
);

app.use(
  "/v1/cnab240",
  authMiddleware,
  authorizeGroups([
    "GG_USERS_SUPORTE",
    "GG_INTRANET_CNAB240",
  ]),
  cnab240Routes
);

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    application: "Intranet Cressem V2",
  });
});

app.get("/openapi.json", (_req, res) => {
  res.json(openApiDocument);
});

app.use(
  "/docs",
  apiReference({
    url: "/openapi.json",
    pageTitle: "Intranet Cressem V2 - API",
  })
);

app.use(errorMiddleware);