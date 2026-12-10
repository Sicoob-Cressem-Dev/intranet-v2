import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { RequestHandler } from "express";
import multer from "multer";
import { AppError } from "../../shared/errors/app-error";
import { limitePdfPatrocinio } from "./patrocinio.storage";

const anexos = [
  { name: "oficio", maxCount: 1 },
  { name: "painelSisbr", maxCount: 1 },
  { name: "declaracaoUtilidadePublica", maxCount: 1 },
];

let cadastrosAtivos = 0;

export function receberCadastroPatrocinio(
  cadastrar: RequestHandler,
): RequestHandler {
  return async (req, res, next) => {
    if (!req.is("multipart/form-data")) {
      throw new AppError(
        415,
        "Envie os dados da solicitação e os PDFs como multipart/form-data.",
      );
    }

    if (cadastrosAtivos >= 2) {
      throw new AppError(
        429,
        "Há outros cadastros em andamento. Tente novamente em instantes.",
      );
    }

    cadastrosAtivos++;
    let pasta: string | undefined;

    try {
      pasta = await mkdtemp(path.join(tmpdir(), "intranet-patrocinio-"));
      const receber = multer({
        dest: pasta,
        limits: {
          fileSize: limitePdfPatrocinio + 1,
          files: anexos.length,
          fields: 1,
          fieldSize: 128 * 1024,
          parts: 5,
        },
      }).fields(anexos);

      await new Promise<void>((resolve, reject) => {
        receber(req, res, (erro: unknown) => {
          if (erro instanceof multer.MulterError) {
            if (erro.code === "LIMIT_FILE_SIZE") {
              reject(new AppError(413, "Cada PDF pode ter até 100 MiB."));
            } else {
              reject(
                new AppError(
                  400,
                  "Envie somente os dados e um PDF por campo de anexo.",
                ),
              );
            }
          } else if (erro) {
            reject(new AppError(400, "Não foi possível receber os anexos."));
          } else {
            resolve();
          }
        });
      });

      await cadastrar(req, res, next);
    } finally {
      cadastrosAtivos--;

      if (pasta) {
        await rm(pasta, { recursive: true, force: true }).catch(() => {
          console.error(
            "Não foi possível limpar os anexos temporários de Patrocínio.",
          );
        });
      }
    }
  };
}
