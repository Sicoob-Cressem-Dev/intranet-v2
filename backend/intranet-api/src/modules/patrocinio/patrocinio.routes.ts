import { Router } from "express";
import {
  baixarAnexoGerenciamentoPatrocinio,
  baixarCadernoGerenciamentoPatrocinio,
  baixarCsvGerenciamentoPatrocinio,
  baixarPdfGerenciamentoPatrocinio,
  consultarOpcoesPatrocinio,
  criarPatrocinio,
  detalharGerenciamentoPatrocinio,
  devolverPatrocinio,
  editarPatrocinio,
  listarGerenciamentoPatrocinio,
  movimentarPatrocinio,
  reenviarPatrocinio,
} from "./patrocinio.controller";
import { receberCadastroPatrocinio } from "./patrocinio.upload";

export const patrocinioRoutes = Router();

patrocinioRoutes.use((_req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  next();
});

patrocinioRoutes.get("/opcoes", consultarOpcoesPatrocinio);

patrocinioRoutes.get("/", listarGerenciamentoPatrocinio);
patrocinioRoutes.get("/relatorios/csv", baixarCsvGerenciamentoPatrocinio);
patrocinioRoutes.get(
  "/relatorios/caderno-conselho",
  baixarCadernoGerenciamentoPatrocinio,
);
patrocinioRoutes.get("/:id", detalharGerenciamentoPatrocinio);
patrocinioRoutes.get("/:id/relatorios/:tipo", baixarPdfGerenciamentoPatrocinio);
patrocinioRoutes.get("/:id/anexos/:tipo", baixarAnexoGerenciamentoPatrocinio);
patrocinioRoutes.get("/:id/correcao", editarPatrocinio);

patrocinioRoutes.post("/", receberCadastroPatrocinio(criarPatrocinio));
patrocinioRoutes.post("/:id/parecer", movimentarPatrocinio);
patrocinioRoutes.post("/:id/devolucao", devolverPatrocinio);
patrocinioRoutes.post(
  "/:id/correcao",
  receberCadastroPatrocinio(reenviarPatrocinio),
);
