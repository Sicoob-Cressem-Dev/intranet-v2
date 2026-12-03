
import { Router } from "express";

import { createAuthController } from "./auth.controller";
import type { AdAuthenticator } from "./auth.service";

import { authMiddleware } from "../../shared/middleware/auth.middleware";
import { accessLogMiddleware } from "../../shared/middleware/access-log.middleware";

export function createAuthRoutes(
  authService: AdAuthenticator,
) {
  const router = Router();

  const controller = createAuthController(authService);

  router.post(
    "/login",
    controller.login,
  );

  router.get(
    "/me",
    authMiddleware,
    accessLogMiddleware,
    controller.me,
  );

  router.post(
    "/logout",
    authMiddleware,
    controller.logout,
  );

  return router;
}
