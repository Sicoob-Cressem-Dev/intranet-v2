
import type { ErrorRequestHandler } from "express";
import multer from "multer";

import { AppError } from "../errors/app-error";

export const errorMiddleware: ErrorRequestHandler = (
  error,
  _req,
  res,
  _next
) => {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: error.message,
    });
    return;
  }

  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({
        detail: "O arquivo excede o limite permitido de 5 MB.",
      });
      return;
    }

    res.status(400).json({
      detail: "Não foi possível receber o arquivo enviado.",
    });
    return;
  }

  if (
    error instanceof Error &&
    error.message ===
      "Formato inválido. Envie uma planilha .xlsx."
  ) {
    res.status(415).json({
      detail: error.message,
    });
    return;
  }

  console.error("Erro interno da API:", error);

  res.status(500).json({
    error: "Erro interno do servidor.",
  });
};
