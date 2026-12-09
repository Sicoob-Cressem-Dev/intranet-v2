import type { NextFunction, Response } from "express";
import type { AuthenticatedRequest } from "../../shared/middleware/auth.middleware";
import { AppError } from "../../shared/errors/app-error";
import {
  conclusaoReembolsoSchema,
  consultaReembolsoSchema,
  cpfSchema,
  decisaoReembolsoSchema,
  idSchema,
  reembolsoSchema,
  reenvioReembolsoSchema,
} from "./reembolso.schema";
import { reembolsoService } from "./reembolso.service";

function lerSolicitacao(req: AuthenticatedRequest): unknown {
  try {
    if (typeof req.body?.solicitacao !== "string") throw new Error();
    return JSON.parse(req.body.solicitacao);
  } catch {
    throw new AppError(
      400,
      "Envie os dados da solicitação em JSON no campo solicitacao.",
    );
  }
}

export const reembolsoController = {
  async listar(req: AuthenticatedRequest, res: Response) {
    if (!req.user) throw new AppError(401, "Usuário não autenticado.");
    const consulta = consultaReembolsoSchema.safeParse(req.query);
    if (!consulta.success) {
      res.status(400).json({
        error: "Filtros de reembolso inválidos.",
        details: consulta.error.flatten(),
      });
      return;
    }

    res.json({ data: await reembolsoService.listar(consulta.data, req.user) });
  },

  async detalhar(req: AuthenticatedRequest, res: Response) {
    if (!req.user) throw new AppError(401, "Usuário não autenticado.");
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new AppError(400, "Identificador inválido.");

    res.json({ data: await reembolsoService.detalhar(id.data, req.user) });
  },

  async imprimir(req: AuthenticatedRequest, res: Response) {
    if (!req.user) throw new AppError(401, "Usuário não autenticado.");
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new AppError(400, "Identificador inválido.");

    res.json({ data: await reembolsoService.imprimir(id.data, req.user) });
  },

  async decidir(req: AuthenticatedRequest, res: Response) {
    if (!req.user) throw new AppError(401, "Usuário não autenticado.");
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new AppError(400, "Identificador inválido.");
    if (!req.is("application/json"))
      throw new AppError(415, "Envie a decisão em JSON.");

    const dados = decisaoReembolsoSchema.safeParse(req.body);
    if (!dados.success) {
      res.status(400).json({
        error:
          "Informe uma ação válida e um parecer dentro do limite informado.",
        details: dados.error.flatten(),
      });
      return;
    }
    res.json({
      data: await reembolsoService.decidir(id.data, dados.data, req.user),
    });
  },

  async concluir(req: AuthenticatedRequest, res: Response) {
    if (!req.user) throw new AppError(401, "Usuário não autenticado.");
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new AppError(400, "Identificador inválido.");
    if (!req.is("application/json"))
      throw new AppError(415, "Envie a conclusão em JSON.");

    const dados = conclusaoReembolsoSchema.safeParse(req.body);
    if (!dados.success) {
      throw new AppError(400, "Informe a versão atual da solicitação.");
    }
    res.json({
      data: await reembolsoService.concluir(
        id.data,
        dados.data.versao,
        req.user,
        req.socket.remoteAddress ?? null,
      ),
    });
  },

  async opcoes(req: AuthenticatedRequest, res: Response) {
    if (!req.user) throw new AppError(401, "Usuário não autenticado.");

    res.json({ data: await reembolsoService.opcoes(req.user) });
  },

  async funcionario(req: AuthenticatedRequest, res: Response) {
    if (!req.user) throw new AppError(401, "Usuário não autenticado.");

    const cpf = cpfSchema.safeParse(req.params.cpf);
    if (!cpf.success) throw new AppError(400, "CPF inválido.");
    res.json({ data: await reembolsoService.funcionario(cpf.data, req.user) });
  },

  async cadastrar(req: AuthenticatedRequest, res: Response) {
    if (!req.user) throw new AppError(401, "Usuário não autenticado.");
    const parsed = reembolsoSchema.safeParse(lerSolicitacao(req));
    if (!parsed.success) {
      res.status(400).json({
        error: "Dados de reembolso inválidos.",
        details: parsed.error.flatten(),
      });
      return;
    }
    const files = Array.isArray(req.files) ? req.files : [];
    res.status(201).json({
      data: await reembolsoService.cadastrar(parsed.data, files, req.user),
    });
  },

  async carregarEdicao(req: AuthenticatedRequest, res: Response) {
    if (!req.user) throw new AppError(401, "Usuário não autenticado.");
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new AppError(400, "Identificador inválido.");

    res.json({
      data: await reembolsoService.carregarEdicao(id.data, req.user),
    });
  },

  async reenviar(req: AuthenticatedRequest, res: Response) {
    if (!req.user) throw new AppError(401, "Usuário não autenticado.");
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new AppError(400, "Identificador inválido.");
    const parsed = reenvioReembolsoSchema.safeParse(lerSolicitacao(req));
    if (!parsed.success) {
      res.status(400).json({
        error: "Dados de reenvio inválidos.",
        details: parsed.error.flatten(),
      });
      return;
    }

    const files = Array.isArray(req.files) ? req.files : [];
    res.json({
      data: await reembolsoService.reenviar(
        id.data,
        parsed.data,
        files,
        req.user,
      ),
    });
  },

  async funcionarioEdicao(req: AuthenticatedRequest, res: Response) {
    if (!req.user) throw new AppError(401, "Usuário não autenticado.");
    const id = idSchema.safeParse(req.params.id);
    const cpf = cpfSchema.safeParse(req.params.cpf);
    if (!id.success || !cpf.success)
      throw new AppError(400, "Identificador ou CPF inválido.");

    res.json({
      data: await reembolsoService.funcionarioEdicao(
        id.data,
        cpf.data,
        req.user,
      ),
    });
  },

  async comprovante(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) {
    if (!req.user) throw new AppError(401, "Usuário não autenticado.");
    const id = idSchema.safeParse(req.params.id);
    const despesa = idSchema.safeParse(req.params.despesaId);
    if (!id.success || !despesa.success)
      throw new AppError(400, "Identificador inválido.");
    const file = await reembolsoService.comprovante(
      id.data,
      despesa.data,
      req.user,
    );
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (file.conteudo) {
      res.attachment(file.nome).send(file.conteudo);
      return;
    }
    res.download(file.caminho, file.nome, { cacheControl: false }, (error) => {
      if (!error) return;

      if (res.headersSent) {
        res.destroy();
        return;
      }
      next(new AppError(404, "Comprovante não encontrado."));
    });
  },
};
