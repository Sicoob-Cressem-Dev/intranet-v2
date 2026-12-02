import { Router } from "express";

import { createAuthController } from "./auth.controller";
import type { AdAuthenticator } from "./auth.service";

import { authMiddleware } from "../../shared/middleware/auth.middleware";

export function createAuthRoutes(
  authService: AdAuthenticator
) {
  const router = Router();

  const controller = createAuthController(authService);

  router.post("/login", controller.login);

  router.get("/me", authMiddleware, controller.me);

  router.post("/logout", authMiddleware, controller.logout);

  return router;
}