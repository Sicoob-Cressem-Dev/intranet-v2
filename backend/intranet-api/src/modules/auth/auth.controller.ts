import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import { loginSchema } from "./auth.schema";
import type { AdAuthenticator } from "./auth.service";
import type { AuthTokenPayload } from "./auth.types";

const COOKIE_NAME = "access_token";
const TOKEN_DURATION_SECONDS = 45 * 60;

export function createAuthController(
  authService: AdAuthenticator
) {
  return {
    async login(
      req: Request,
      res: Response,
      next: NextFunction
    ) {
      try {
        const validation = loginSchema.safeParse(req.body);

        if (!validation.success) {
          return res.status(400).json({
            detail: "Usuário e senha são obrigatórios.",
          });
        }

        const { username, password } = validation.data;

        const user = await authService.authenticate(
          username,
          password
        );

        if (!user) {
          return res.status(401).json({
            detail: "Usuário ou senha inválidos.",
          });
        }

        const jwtSecret = process.env.JWT_SECRET;

        if (!jwtSecret || jwtSecret.length < 32) {
          throw new Error(
            "JWT_SECRET não configurado corretamente."
          );
        }

        const payload: AuthTokenPayload = {
          sub: user.username,
          nome_completo: user.nome_completo,
          department: user.department,
          physicalDeliveryOfficeName:
            user.physicalDeliveryOfficeName,
          email: user.email,
          ramal: user.ramal,
          grupos: user.grupos,
        };

        const token = jwt.sign(payload, jwtSecret, {
          algorithm: "HS256",
          expiresIn: TOKEN_DURATION_SECONDS,
        });

        res.cookie(COOKIE_NAME, token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          path: "/",
          maxAge: TOKEN_DURATION_SECONDS * 1000,
        });

        return res.status(200).json({
          username: user.username,
          nome_completo: user.nome_completo,
          department: user.department,
          physicalDeliveryOfficeName:
            user.physicalDeliveryOfficeName,
          email: user.email,
          ramal: user.ramal,
          grupos: user.grupos,
        });
      } catch (error) {
        next(error);
      }
    },

    async me(
    req: Request,
    res: Response
    ) {
    const authReq = req as Request & {
        user?: AuthTokenPayload;
    };

    const user = authReq.user;

    if (!user) {
        return res.status(401).json({
        detail: "Usuário não autenticado.",
        });
    }

    return res.status(200).json({
        username: user.sub,
        nome_completo: user.nome_completo,
        department: user.department,
        physicalDeliveryOfficeName:
        user.physicalDeliveryOfficeName,
        email: user.email,
        ramal: user.ramal,
        grupos: user.grupos,
    });
    },

    async logout(
      _req: Request,
      res: Response
    ) {
      res.clearCookie(COOKIE_NAME, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      });

      return res.status(200).json({
        message: "Logout realizado com sucesso.",
      });
    },
  };
}