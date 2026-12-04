import { Router } from "express";
import { dashboardController } from "./dashboard.controller";

export const dashboardRoutes = Router();

dashboardRoutes.get("/acessos", dashboardController.listarSemana);

dashboardRoutes.get(
  "/paginas/mais-acessadas",
  dashboardController.listarPaginas,
);

dashboardRoutes.post("/paginas/acesso", dashboardController.registrarPagina);
