import type { Response, NextFunction } from "express";
import type { AuthenticatedRequest } from "./auth.middleware";
import { dashboardRepository } from "../../modules/dashboard/dashboard.repository";
import { gravacaoHabilitada, identidade, limitar } from "../../modules/dashboard/dashboard.service";

// Montado exclusivamente em GET /v1/auth/me, depois da autenticação.
export async function accessLogMiddleware(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  try {
    if (req.user && gravacaoHabilitada()) {
      await dashboardRepository.registrarSessao(
        identidade(req.user),
        limitar(req.ip ?? req.socket.remoteAddress ?? "", 80) || null,
        limitar(req.get("user-agent") ?? "", 500) || null,
      );
    }
  } catch (error) {
    console.error("Falha ao registrar sessão:", error);
  }
  next();
}
