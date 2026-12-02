import { Router } from "express";
import multer from "multer";
import { cnab240Controller } from "./cnab240.controller";

export const cnab240Routes = Router();

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },

  fileFilter: (_req, file, callback) => {
    const extensaoValida = /\.xlsx$/i.test(
      file.originalname
    );

    if (!extensaoValida) {
      callback(
        new Error(
          "Formato inválido. Envie uma planilha .xlsx."
        )
      );
      return;
    }

    callback(null, true);
  },
});

cnab240Routes.post(
  "/validar-planilha",
  upload.single("arquivo"),
  cnab240Controller.validarPlanilha
);