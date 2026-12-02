import type { Request, Response } from "express";
import type {} from "multer";

import { validarPlanilhaCnab } from "./cnab240.service";

export const cnab240Controller = {
  async validarPlanilha(
    req: Request,
    res: Response
  ): Promise<void> {
    const arquivo = (
      req as Request & {
        file?: Express.Multer.File;
      }
    ).file;

    if (!arquivo) {
      res.status(400).json({
        detail: "Nenhuma planilha Excel foi enviada.",
      });
      return;
    }

    try {
      const resultado = await validarPlanilhaCnab(
        arquivo.buffer
      );

      res.status(200).json({
        message: "Planilha validada com sucesso.",
        data: resultado,
      });
    } catch (error) {
      res.status(422).json({
        detail:
          error instanceof Error
            ? error.message
            : "Não foi possível validar a planilha.",
      });
    }
  },
};