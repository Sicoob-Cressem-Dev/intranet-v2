import { Router } from "express";
import { aniversariantesController } from "./aniversariantes.controller";

export const aniversariantesRoutes = Router();

aniversariantesRoutes.get("/hoje", aniversariantesController.listarHoje);

aniversariantesRoutes.get("/", aniversariantesController.listarPorMes);
