import type { NextFunction, Response } from "express";
import { z } from "zod";
import { AppError } from "../../shared/errors/app-error";
import type { AuthenticatedRequest } from "../../shared/middleware/auth.middleware";
import { listarPatrocinios } from "./patrocinio.consulta.repository";
import {
  anexoPatrocinioSchema,
  consultaPatrocinioSchema,
  idPatrocinioSchema,
} from "./patrocinio.consulta.schema";
import {
  baixarAnexoPatrocinio,
  detalharPatrocinio,
} from "./patrocinio.consulta.service";
import { listarCidadesPatrocinio } from "./patrocinio.repository";
import {
  devolucaoPatrocinioSchema,
  parecerPatrocinioSchema,
  podeAtuarConselhoPatrocinio,
} from "./patrocinio.parecer.rules";
import {
  registrarDevolucaoPatrocinio,
  registrarParecerPatrocinio,
} from "./patrocinio.parecer.service";
import {
  consultarCorrecaoPatrocinio,
  reenviarCadastroPatrocinio,
} from "./patrocinio.correcao.service";
import {
  cadastroPatrocinioSchema,
  correcaoPatrocinioSchema,
} from "./patrocinio.schema";
import { cadastrarPatrocinio } from "./patrocinio.service";
import {
  exportarCadernoPatrocinio,
  exportarCsvPatrocinio,
  exportarPdfPatrocinio,
} from "./patrocinio.relatorio.service";

let downloadsAtivos = 0;

const tipoPdfPatrocinio = z.enum(["analise", "completo"]);

const filtrosCsvPatrocinio = consultaPatrocinioSchema.pick({
  pesquisa: true,
  status: true,
});

export async function consultarOpcoesPatrocinio(
  req: AuthenticatedRequest,
  res: Response,
) {
  const cidades = await listarCidadesPatrocinio();
  const podeRegistrarInformal =
    req.user && podeAtuarConselhoPatrocinio(req.user.sub);

  res.json({
    data: { cidades, ...(podeRegistrarInformal && { podeRegistrarInformal }) },
  });
}

export async function movimentarPatrocinio(
  req: AuthenticatedRequest,
  res: Response,
) {
  if (!req.user) throw new AppError(401, "Usuário não autenticado.");

  const id = idPatrocinioSchema.safeParse(req.params.id);
  if (!id.success) throw new AppError(400, "Número de solicitação inválido.");

  const entrada = parecerPatrocinioSchema.safeParse(req.body);
  if (!entrada.success)
    throw new AppError(
      400,
      "Informe a versão da solicitação, a ação e o parecer.",
    );

  res.json({
    data: await registrarParecerPatrocinio(
      req.user,
      id.data,
      entrada.data,
      req.ip ?? "",
    ),
  });
}

export async function listarGerenciamentoPatrocinio(
  req: AuthenticatedRequest,
  res: Response,
) {
  if (!req.user) throw new AppError(401, "Usuário não autenticado.");

  const consulta = consultaPatrocinioSchema.safeParse(req.query);

  if (!consulta.success)
    throw new AppError(400, "Parâmetros de pesquisa inválidos.");

  res.json({ data: await listarPatrocinios(req.user, consulta.data) });
}

export async function detalharGerenciamentoPatrocinio(
  req: AuthenticatedRequest,
  res: Response,
) {
  if (!req.user) throw new AppError(401, "Usuário não autenticado.");

  const id = idPatrocinioSchema.safeParse(req.params.id);

  if (!id.success) throw new AppError(400, "Número de solicitação inválido.");

  res.json({ data: await detalharPatrocinio(req.user, id.data) });
}

export async function baixarCsvGerenciamentoPatrocinio(
  req: AuthenticatedRequest,
  res: Response,
) {
  if (!req.user) throw new AppError(401, "Usuário não autenticado.");

  const filtros = filtrosCsvPatrocinio.safeParse(req.query);
  if (!filtros.success)
    throw new AppError(400, "Parâmetros de pesquisa inválidos.");

  const relatorio = await exportarCsvPatrocinio(req.user, filtros.data);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res
    .attachment("participacoes_filtradas.csv")
    .type("text/csv")
    .send(relatorio);
}

export async function baixarCadernoGerenciamentoPatrocinio(
  req: AuthenticatedRequest,
  res: Response,
) {
  if (!req.user) throw new AppError(401, "Usuário não autenticado.");

  const emitidoEm = new Date();
  const relatorio = await exportarCadernoPatrocinio(req.user, emitidoEm);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res
    .attachment(`caderno_conselho_${emitidoEm.toISOString().slice(0, 10)}.pdf`)
    .send(relatorio);
}

export async function baixarPdfGerenciamentoPatrocinio(
  req: AuthenticatedRequest,
  res: Response,
) {
  if (!req.user) throw new AppError(401, "Usuário não autenticado.");

  const id = idPatrocinioSchema.safeParse(req.params.id);
  const tipo = tipoPdfPatrocinio.safeParse(req.params.tipo);
  if (!id.success || !tipo.success)
    throw new AppError(400, "Solicitação ou tipo de relatório inválido.");

  const relatorio = await exportarPdfPatrocinio(
    req.user,
    id.data,
    tipo.data === "completo",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.attachment(`patrocinio-${id.data}-${tipo.data}.pdf`).send(relatorio);
}

export async function baixarAnexoGerenciamentoPatrocinio(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  if (!req.user) throw new AppError(401, "Usuário não autenticado.");

  const id = idPatrocinioSchema.safeParse(req.params.id);
  const tipo = anexoPatrocinioSchema.safeParse(req.params.tipo);

  if (!id.success || !tipo.success)
    throw new AppError(400, "Solicitação ou tipo de anexo inválido.");

  if (downloadsAtivos >= 4) {
    throw new AppError(
      429,
      "Há outros PDFs sendo baixados. Tente novamente em instantes.",
    );
  }

  downloadsAtivos++;
  res.once("close", () => {
    downloadsAtivos--;
  });

  const { arquivo, nome } = await baixarAnexoPatrocinio(
    req.user,
    id.data,
    tipo.data,
  );

  res.setHeader("X-Content-Type-Options", "nosniff");
  res.type("application/pdf");

  if (Buffer.isBuffer(arquivo)) {
    res.attachment(nome).send(arquivo);
    return;
  }

  res.download(arquivo, nome, { cacheControl: false }, (erro) => {
    if (!erro) return;

    if (res.headersSent) {
      res.destroy();
      return;
    }

    next(new AppError(404, "Anexo de Patrocínio não encontrado."));
  });
}

function lerDadosFormularioPatrocinio(req: AuthenticatedRequest): unknown {
  if (typeof req.body?.dados !== "string") {
    throw new AppError(400, "Informe os dados da solicitação.");
  }

  try {
    return JSON.parse(req.body.dados);
  } catch {
    throw new AppError(400, "Os dados da solicitação estão inválidos.");
  }
}

export async function devolverPatrocinio(
  req: AuthenticatedRequest,
  res: Response,
) {
  if (!req.user) throw new AppError(401, "Usuário não autenticado.");
  const id = idPatrocinioSchema.safeParse(req.params.id);
  if (!id.success) throw new AppError(400, "Número de solicitação inválido.");

  const entrada = devolucaoPatrocinioSchema.safeParse(req.body);
  if (!entrada.success)
    throw new AppError(
      400,
      "Informe a versão, o destino e o motivo da devolução, com até 1000 bytes.",
    );

  res.json({
    data: await registrarDevolucaoPatrocinio(
      req.user,
      id.data,
      entrada.data,
      req.ip ?? "",
    ),
  });
}

export async function editarPatrocinio(
  req: AuthenticatedRequest,
  res: Response,
) {
  if (!req.user) throw new AppError(401, "Usuário não autenticado.");
  const id = idPatrocinioSchema.safeParse(req.params.id);
  if (!id.success) throw new AppError(400, "Número de solicitação inválido.");

  res.json({ data: await consultarCorrecaoPatrocinio(req.user, id.data) });
}

export async function reenviarPatrocinio(
  req: AuthenticatedRequest,
  res: Response,
) {
  if (!req.user) throw new AppError(401, "Usuário não autenticado.");
  const id = idPatrocinioSchema.safeParse(req.params.id);
  if (!id.success) throw new AppError(400, "Número de solicitação inválido.");

  const entrada = correcaoPatrocinioSchema.safeParse(
    lerDadosFormularioPatrocinio(req),
  );
  if (!entrada.success)
    throw new AppError(
      400,
      entrada.error.issues[0]?.message ?? "Revise os dados da correção.",
    );
  const arquivos = req.files && !Array.isArray(req.files) ? req.files : {};

  res.json({
    data: await reenviarCadastroPatrocinio(
      req.user,
      id.data,
      entrada.data,
      arquivos,
      req.ip ?? "",
    ),
  });
}

export async function criarPatrocinio(
  req: AuthenticatedRequest,
  res: Response,
) {
  if (!req.user) throw new AppError(401, "Usuário não autenticado.");

  const validacao = cadastroPatrocinioSchema.safeParse(
    lerDadosFormularioPatrocinio(req),
  );

  if (!validacao.success) {
    const mensagem =
      validacao.error.issues[0]?.message ?? "Revise os dados da solicitação.";
    throw new AppError(400, mensagem);
  }

  const arquivos = req.files && !Array.isArray(req.files) ? req.files : {};
  const { resultado, repetido } = await cadastrarPatrocinio(
    validacao.data,
    req.user,
    req.ip ?? "",
    arquivos,
  );

  res.status(repetido ? 200 : 201).json({ data: resultado });
}
