import type { Response } from "express";
import type { AuthenticatedRequest } from "../../shared/middleware/auth.middleware";
import { AppError } from "../../shared/errors/app-error";
import { dashboardQuerySchema, paginaSchema } from "./dashboard.schema";
import { dashboardService } from "./dashboard.service";

function usuario(req: AuthenticatedRequest) {
  if (!req.user) throw new AppError(401, "Usuário não autenticado.");
  return req.user;
}

async function executar<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.error("Falha no dashboard:", error);
    throw new AppError(500, "Falha ao processar dashboard.");
  }
}

export const dashboardController = {
  async listarSemana(req: AuthenticatedRequest, res: Response) {
    usuario(req);
    return res.json(await executar(() => dashboardService.listarSemana()));
  },

  async listarPaginas(req: AuthenticatedRequest, res: Response) {
    const user = usuario(req);
    const parsed = dashboardQuerySchema.safeParse(req.query);
    if (!parsed.success)
      throw new AppError(400, "Limite inválido. Informe de 1 a 12.");
    const data = await executar(() =>
      dashboardService.listarPaginas(user, parsed.data.limit ?? 6),
    );
    return res.json({ success: true, data });
  },

  async registrarPagina(req: AuthenticatedRequest, res: Response) {
    const user = usuario(req);
    const parsed = paginaSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "Página inválida.");
    const { pagina } = parsed.data;
    if (pagina === "/auth" || pagina === "/auth/home")
      return res.status(204).send();
    const registrado = await executar(() =>
      dashboardService.registrarPagina(user, pagina),
    );
    return res
      .status(registrado ? 201 : 200)
      .json({ success: true, registrado, ignorado: !registrado });
  },
};
