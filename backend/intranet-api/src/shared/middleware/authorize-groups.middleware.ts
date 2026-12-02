import type {
  Response,
  NextFunction,
} from "express";

import type { AuthenticatedRequest } from "./auth.middleware";

export function authorizeGroups(allowedGroups: string[]) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.user) {
      res.status(401).json({
        detail: "Usuário não autenticado.",
      });
      return;
    }

    const userGroups = req.user.grupos;

    const authorized = allowedGroups.some(
      (group) => userGroups.includes(group)
    );

    if (!authorized) {
      res.status(403).json({
        detail: "Acesso negado.",
      });
      return;
    }

    next();
  };
}