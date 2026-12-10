import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { RequestHandler } from "express";
import multer from "multer";
import { AppError } from "../../shared/errors/app-error";
import { REEMBOLSO_RULES } from "./reembolso.rules";

const maxUploadsAtivos = 2;

let uploadsAtivos = 0;

export function receberSolicitacaoReembolso(
  gravar: RequestHandler,
): RequestHandler {
  return async (req, res, next) => {
    if (!req.is("multipart/form-data"))
      throw new AppError(
        415,
        "Envie a solicitação e os comprovantes como multipart/form-data.",
      );

    if (uploadsAtivos >= maxUploadsAtivos)
      throw new AppError(
        429,
        "Há outros envios em andamento. Tente novamente em instantes.",
      );

    uploadsAtivos++;
    let pasta: string | undefined;

    try {
      pasta = await mkdtemp(path.join(tmpdir(), "intranet-reembolso-"));
      const receber = multer({
        dest: pasta,
        limits: {
          fileSize: REEMBOLSO_RULES.maxComprovanteBytes,
          files: REEMBOLSO_RULES.maxDespesas,
          fields: 1,
          fieldSize: 128 * 1024,
          parts: REEMBOLSO_RULES.maxDespesas + 2,
        },
      }).array("comprovantes", REEMBOLSO_RULES.maxDespesas);

      await new Promise<void>((resolve, reject) => {
        receber(req, res, (erro) => (erro ? reject(erro) : resolve()));
      });
      await gravar(req, res, next);
    } finally {
      if (pasta) {
        await rm(pasta, { recursive: true, force: true }).catch(() => {
          console.error(
            "Não foi possível limpar os comprovantes temporários de Reembolso.",
          );
        });
      }
      uploadsAtivos--;
    }
  };
}
