import { Router } from "express";
import { ramaisController } from "./ramais.controller";

export const ramaisRoutes = Router();

ramaisRoutes.get("/", ramaisController.listar);
