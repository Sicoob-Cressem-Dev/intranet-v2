import type { Response } from "express";
import type { AuthenticatedRequest } from "../../shared/middleware/auth.middleware";
import { AppError } from "../../shared/errors/app-error";
import { limitar } from "../../shared/utils/limitar-bytes";
import { bancoImagensService as service } from "./banco-imagens.service";
import {
  idSchema,
  querySchema,
  imageSchema,
  statusSchema,
  destaqueSchema,
} from "./banco-imagens.schema";
import { writesEnabled } from "./banco-imagens.rules";
import type { z } from "zod";

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new AppError(
      400,
      result.error.issues[0]?.message || "Dados inválidos.",
    );
  return result.data;
}
function audit(req: AuthenticatedRequest) {
  if (!req.user) throw new AppError(401, "Não autenticado.");
  if (Buffer.byteLength(req.user.sub, "utf8") > 200)
    throw new AppError(400, "Login inválido.");
  return {
    login: req.user.sub,
    name: limitar(req.user.nome_completo, 300),
    ip: limitar(req.ip || "", 100),
  };
}
const id = (req: AuthenticatedRequest) => parse(idSchema, req.params.id);
async function arquivo(
  req: AuthenticatedRequest,
  res: Response,
  download: boolean,
) {
  const item = await service.arquivo(id(req), download, audit(req));
  const safe = item.NM_ARQUIVO.replace(/[^a-zA-Z0-9._-]/g, "_");
  res.set({
    "Content-Type": item.TP_MIME,
    "Content-Length": String(item.BL_ARQUIVO.length),
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(item.NM_ARQUIVO).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16))}`,
  });
  res.send(item.BL_ARQUIVO);
}
export const bancoImagensController = {
  async categorias(req: AuthenticatedRequest, res: Response) {
    res.json(await service.categorias(req.query.somenteAtivas !== "N"));
  },
  async listar(req: AuthenticatedRequest, res: Response) {
    res.json(await service.listar(parse(querySchema, req.query)));
  },
  async detalhe(req: AuthenticatedRequest, res: Response) {
    res.json(await service.detalhe(id(req)));
  },
  configuracao(_req: AuthenticatedRequest, res: Response) {
    res.json({ gravacaoHabilitada: writesEnabled() });
  },
  async criar(req: AuthenticatedRequest, res: Response) {
    res
      .status(201)
      .json(
        await service.salvar(
          null,
          parse(imageSchema, req.body),
          req.file,
          audit(req),
        ),
      );
  },
  async editar(req: AuthenticatedRequest, res: Response) {
    res.json(
      await service.salvar(
        id(req),
        parse(imageSchema, req.body),
        req.file,
        audit(req),
      ),
    );
  },
  preview: (req: AuthenticatedRequest, res: Response) =>
    arquivo(req, res, false),
  download: (req: AuthenticatedRequest, res: Response) =>
    arquivo(req, res, true),
  async status(req: AuthenticatedRequest, res: Response) {
    await service.alterar(
      id(req),
      "ST_ATIVO",
      parse(statusSchema, req.body).stAtivo,
      audit(req),
    );
    res.json({ message: "Status atualizado." });
  },
  async destaque(req: AuthenticatedRequest, res: Response) {
    await service.alterar(
      id(req),
      "ST_DESTAQUE",
      parse(destaqueSchema, req.body).stDestaque,
      audit(req),
    );
    res.json({ message: "Destaque atualizado." });
  },
  async excluir(req: AuthenticatedRequest, res: Response) {
    await service.excluir(id(req), audit(req));
    res.status(204).end();
  },
};
