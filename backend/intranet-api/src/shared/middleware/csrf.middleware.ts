import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { env } from "../../config/env";

const SAFE_METHODS = new Set([
  "GET",
  "HEAD",
  "OPTIONS",
]);

export function csrfMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const allowedOrigin = new URL(env.FRONTEND_URL).origin;

  const origin = req.get("origin");
  const referer = req.get("referer");

  let requestOrigin: string | null = null;

  try {
    if (origin) {
      requestOrigin = new URL(origin).origin;
    } else if (referer) {
      requestOrigin = new URL(referer).origin;
    }
  } catch {
    res.status(403).json({
      detail: "Origem da requisição inválida.",
    });
    return;
  }

  if (!requestOrigin || requestOrigin !== allowedOrigin) {
    res.status(403).json({
      detail: "Requisição bloqueada por segurança.",
    });
    return;
  }

  next();
}