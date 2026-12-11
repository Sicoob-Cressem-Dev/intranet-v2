import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { apiReference } from "@scalar/express-api-reference";
import { env } from "./config/env";
import { AD_GROUPS } from "./config/ad-groups";
import { openApiDocument } from "./config/openapi";
import { createAuthRoutes } from "./modules/auth/auth.routes";
import { LdapAuthService } from "./modules/auth/auth.service";
import { ramaisRoutes } from "./modules/ramais/ramais.routes";
import { cnab240Routes } from "./modules/cnab240/cnab240.routes";
import { aniversariantesRoutes } from "./modules/aniversariantes/aniversariantes.routes";
import { dashboardRoutes } from "./modules/dashboard/dashboard.routes";
import { bancoImagensRoutes } from "./modules/banco-imagens/banco-imagens.routes";
import { reembolsoRoutes } from "./modules/reembolso/reembolso.routes";
import { patrocinioRoutes } from "./modules/patrocinio/patrocinio.routes";
import { authMiddleware } from "./shared/middleware/auth.middleware";
import { authorizeGroups } from "./shared/middleware/authorize-groups.middleware";
import { csrfMiddleware } from "./shared/middleware/csrf.middleware";
import { apiRateLimiter } from "./shared/middleware/rate-limit.middleware";
import { errorMiddleware } from "./shared/middleware/error.middleware";

export const app = express();

app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  }),
);

app.use(express.json());

app.use(cookieParser());

app.use("/v1", apiRateLimiter);

app.use("/v1", csrfMiddleware);

//LDAPS
const authService = new LdapAuthService();

//rotas de autenticacao
app.use("/v1/auth", createAuthRoutes(authService));

//rotas de ramais
app.use(
  "/v1/ramais",
  authMiddleware,
  authorizeGroups([AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO]),
  ramaisRoutes,
);

//rotas de aniversariantes
app.use(
  "/v1/aniversariantes",
  authMiddleware,
  authorizeGroups([AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO]),
  aniversariantesRoutes,
);

// Acessos pessoais de Marketing, sem ampliar o acesso ao gráfico geral.
//rotas de dashboard
app.use(
  "/v1/dashboard",
  authMiddleware,
  (req, res, next) => authorizeGroups(req.path.startsWith("/paginas/") ? [AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO, AD_GROUPS.MARKETING] : [AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO])(req, res, next),
  dashboardRoutes,
);

// Consulta e cadastro de solicitações de reembolso.
app.use("/v1/reembolsos", authMiddleware, reembolsoRoutes);

app.use("/v1/banco-imagens", authMiddleware, authorizeGroups([AD_GROUPS.SUPORTE, AD_GROUPS.MARKETING]), bancoImagensRoutes);
app.use(
  "/v1/patrocinios",
  authMiddleware,
  authorizeGroups([AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO]),
  patrocinioRoutes,
);

//rotas de CNAB240
app.use(
  "/v1/cnab240",
  authMiddleware,
  authorizeGroups([AD_GROUPS.SUPORTE, AD_GROUPS.CNAB240]),
  cnab240Routes,
);

//monitoramento da aplicacao
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    application: "Intranet Cressem V2",
  });
});

//documentacao da API
app.get("/openapi.json", (_req, res) => {
  res.json(openApiDocument);
});

app.use(
  "/docs",
  apiReference({
    url: "/openapi.json",
    pageTitle: "Intranet Cressem V2 - API",
  }),
);

//tratamento global de erros
app.use(errorMiddleware);