import type { Request, Response } from "express";
import { ramaisService } from "./ramais.service";
import { ramaisQuerySchema } from "./ramais.schema";
import { AppError } from "../../shared/errors/app-error";

export const ramaisController = {
  async listar(req: Request, res: Response) {
    const validacao = ramaisQuerySchema.safeParse(req.query);

    if (!validacao.success) {
      return res.status(400).json({
        error: "Parâmetros de consulta inválidos.",
        details: validacao.error.flatten(),
      });
    }

    try {
      const resultado = await ramaisService.listar(validacao.data);

      return res.status(200).json({
        data: resultado,
      });
    } catch (error) {
      console.error("Erro ao listar ramais:", error);

      throw new AppError(500, "Falha ao listar ramais.");
    }
  },
};