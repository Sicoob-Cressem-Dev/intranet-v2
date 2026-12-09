import { Router, type RequestHandler } from "express";
import multer from "multer";
import { AD_GROUPS } from "../../config/ad-groups";
import { AppError } from "../../shared/errors/app-error";
import { authorizeGroups } from "../../shared/middleware/authorize-groups.middleware";
import { reembolsoController } from "./reembolso.controller";
import { REEMBOLSO_RULES } from "./reembolso.rules";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: REEMBOLSO_RULES.maxComprovanteBytes,
    files: REEMBOLSO_RULES.maxDespesas,
    fields: 1,
    fieldSize: 128 * 1024,
    parts: REEMBOLSO_RULES.maxDespesas + 2,
  },
});

const autorizarCadastro = authorizeGroups([
  AD_GROUPS.SUPORTE,
  AD_GROUPS.TODO_MUNDO,
]);

const receberSolicitacao = upload.array(
  "comprovantes",
  REEMBOLSO_RULES.maxDespesas,
);

const exigirMultipart: RequestHandler = (req, _res, next) => {
  if (!req.is("multipart/form-data"))
    throw new AppError(
      415,
      "Envie a solicitação e os comprovantes como multipart/form-data.",
    );
  next();
};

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
  exigirMultipart,
  receberSolicitacao,
  reembolsoController.cadastrar,
);
reembolsoRoutes.post("/:id/decisao", reembolsoController.decidir);
reembolsoRoutes.put(
  "/:id/concluir",
  authorizeGroups([AD_GROUPS.FINANCEIRO]),
  reembolsoController.concluir,
);
reembolsoRoutes.put(
  "/:id/edicao",
  exigirMultipart,
  receberSolicitacao,
  reembolsoController.reenviar,
);
