import { Router } from "express";
import { AD_GROUPS } from "../../config/ad-groups";
import { authorizeGroups } from "../../shared/middleware/authorize-groups.middleware";
import { reembolsoController } from "./reembolso.controller";
import { receberSolicitacaoReembolso } from "./reembolso.upload";

const autorizarCadastro = authorizeGroups([
  AD_GROUPS.SUPORTE,
  AD_GROUPS.TODO_MUNDO,
]);

export const reembolsoRoutes = Router();
reembolsoRoutes.use((_req, res, next) => {
  res.setHeader("Cache-Control", "private, no-store");
  next();
});

reembolsoRoutes.get("/", reembolsoController.listar);

reembolsoRoutes.get("/opcoes", autorizarCadastro, reembolsoController.opcoes);
reembolsoRoutes.get(
  "/funcionarios/cpf/:cpf",
  autorizarCadastro,
  reembolsoController.funcionario,
);
reembolsoRoutes.get("/:id", reembolsoController.detalhar);
reembolsoRoutes.get(
  "/:id/impressao",
  authorizeGroups([AD_GROUPS.FINANCEIRO]),
  reembolsoController.imprimir,
);
reembolsoRoutes.get("/:id/edicao", reembolsoController.carregarEdicao);
reembolsoRoutes.get(
  "/:id/edicao/funcionarios/cpf/:cpf",
  reembolsoController.funcionarioEdicao,
);
reembolsoRoutes.get(
  "/:id/comprovantes/:despesaId",
  reembolsoController.comprovante,
);
reembolsoRoutes.post(
  "/",
  autorizarCadastro,
  receberSolicitacaoReembolso(reembolsoController.cadastrar),
);
reembolsoRoutes.post("/:id/decisao", reembolsoController.decidir);
reembolsoRoutes.put(
  "/:id/concluir",
  authorizeGroups([AD_GROUPS.FINANCEIRO]),
  reembolsoController.concluir,
);
reembolsoRoutes.put(
  "/:id/edicao",
  receberSolicitacaoReembolso(reembolsoController.reenviar),
);
