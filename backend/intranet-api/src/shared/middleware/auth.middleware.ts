import type {
  Request,
  Response,
  NextFunction,
} from "express";

import jwt, { type JwtPayload } from "jsonwebtoken";

import type { AuthTokenPayload } from "../../modules/auth/auth.types";

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

function isAuthTokenPayload(
  value: string | JwtPayload
): value is JwtPayload & AuthTokenPayload {
  if (typeof value === "string") {
    return false;
  }

  return (
    typeof value.sub === "string" &&
    value.sub.length > 0 &&
    typeof value.nome_completo === "string" &&
    typeof value.department === "string" &&
    typeof value.physicalDeliveryOfficeName === "string" &&
    typeof value.email === "string" &&
    typeof value.ramal === "string" &&
    Array.isArray(value.grupos) &&
    value.grupos.every(
      (grupo: unknown) => typeof grupo === "string"
    )
  );
}

export function authMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret || jwtSecret.length < 32) {
    next(new Error("JWT_SECRET não configurado corretamente."));
    return;
  }

  const token = req.cookies?.access_token;

  if (typeof token !== "string" || !token) {
    res.status(401).json({
      detail: "Não autenticado.",
    });
    return;
  }

  try {
    const decoded = jwt.verify(token, jwtSecret, {
      algorithms: ["HS256"],
    });

    if (!isAuthTokenPayload(decoded)) {
      res.status(401).json({
        detail: "Token inválido.",
      });
      return;
    }

    req.user = {
      sub: decoded.sub,
      nome_completo: decoded.nome_completo,
      department: decoded.department,
      physicalDeliveryOfficeName:
        decoded.physicalDeliveryOfficeName,
      email: decoded.email,
      ramal: decoded.ramal,
      grupos: decoded.grupos,
    };

    next();
  } catch {
    res.status(401).json({
      detail: "Token inválido ou expirado.",
    });
  }
}