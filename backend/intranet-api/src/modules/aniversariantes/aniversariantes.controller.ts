import type { Request, Response } from "express";
import { aniversariantesService } from "./aniversariantes.service";
import { aniversariantesQuerySchema } from "./aniversariantes.schema";
import { AppError } from "../../shared/errors/app-error";

export const aniversariantesController = {
  async listarHoje(_req: Request, res: Response) {
    try {
      return res.status(200).json(await aniversariantesService.listarHoje());
    } catch (error) {
      console.error("Erro ao listar aniversariantes do dia:", error);
      throw new AppError(500, "Falha ao listar aniversariantes do dia.");
    }
  },
  
  async listarPorMes(req: Request, res: Response) {
    const validacao = aniversariantesQuerySchema.safeParse(req.query);
    if (!validacao.success) {
      return res.status(400).json({
        error: "Parâmetros de consulta inválidos.",
        details: validacao.error.flatten(),
      });
    }
    try {
      return res
        .status(200)
        .json(await aniversariantesService.listarPorMes(validacao.data.mes));
    } catch (error) {
      console.error("Erro ao listar aniversariantes do mês:", error);
      throw new AppError(500, "Falha ao listar aniversariantes do mês.");
    }
  },
};
