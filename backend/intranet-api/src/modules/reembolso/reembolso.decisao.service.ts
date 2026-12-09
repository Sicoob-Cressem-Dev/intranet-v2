import { AD_GROUPS } from "../../config/ad-groups";
import { AppError } from "../../shared/errors/app-error";
import type { AuthTokenPayload } from "../auth/auth.types";
import type { ReembolsoContexto } from "./reembolso.repository";
import {
  normalizarTextoReembolso,
  REEMBOLSO_RULES,
  resolverAprovadores,
  usuarioAbriuSolicitacao,
} from "./reembolso.rules";
import { limiteParecerReembolso } from "./reembolso.schema";
import type {
  AcaoDecisaoReembolso,
  EscopoConsultaReembolso,
  EtapaDecisaoReembolso,
  SolicitacaoParaDecisao,
  VinculosAprovacaoReembolso,
} from "./reembolso.types";

const hierarquia = [
  { etapa: "gerencia", status: "Pendente Gerencia", id: "idGerencia" },
  {
    etapa: "gerenciaSuperior",
    status: "Pendente Gerencia Superior",
    id: "idGerenciaSuperior",
  },
  { etapa: "diretoria", status: "Pendente Diretoria", id: "idDiretoria" },
] as const;

const acoesPorEtapa: Record<
  EtapaDecisaoReembolso,
  readonly AcaoDecisaoReembolso[]
> = {
  financeiro: ["aprovar", "devolver"],
  gerencia: ["aprovar", "reprovar"],
  gerenciaSuperior: ["aprovar", "reprovar"],
  diretoria: ["aprovar", "reprovar"],
};

export function etapaDaSolicitacao(
  status: string | null,
): EtapaDecisaoReembolso | undefined {
  const andamento = normalizarTextoReembolso(status);
  return andamento === "PENDENTE FINANCEIRO"
    ? "financeiro"
    : hierarquia.find(
        (item) => normalizarTextoReembolso(item.status) === andamento,
      )?.etapa;
}

export function idAprovadorDaEtapa(
  status: string | null,
  vinculos: VinculosAprovacaoReembolso,
) {
  const etapa = etapaDaSolicitacao(status);
  const item = hierarquia.find((candidato) => candidato.etapa === etapa);
  return item ? vinculos[item.id] : null;
}

export async function opcoesDeDecisao(
  ctx: ReembolsoContexto,
  atual: SolicitacaoParaDecisao,
  escopo: EscopoConsultaReembolso,
  user: AuthTokenPayload,
) {
  const etapa = etapaDaSolicitacao(atual.status);
  if (!etapa || atual.concluido === 1 || !user.nome_completo.trim())
    return null;

  if (etapa === "financeiro") {
    if (
      !user.grupos.includes(AD_GROUPS.FINANCEIRO) ||
      usuarioAbriuSolicitacao(atual, user)
    )
      return null;
  } else {
    const idAprovador = idAprovadorDaEtapa(atual.status, atual);
    if (!idAprovador || idAprovador === atual.idSolicitante) return null;

    const funcionario =
      escopo.tipo === "geral"
        ? await ctx.buscarFuncionarioPorLogin(user.sub.trim().toUpperCase())
        : null;
    const idFuncionario =
      escopo.tipo === "vinculado"
        ? escopo.idFuncionario
        : funcionario?.ID_FUNCIONARIO;
    const cpf =
      escopo.tipo === "vinculado"
        ? escopo.cpfFuncionario
        : funcionario?.NR_CPF?.replace(/\D/g, "");
    if (
      idFuncionario !== idAprovador ||
      (atual.idSolicitante === null && cpf && cpf === atual.cpf)
    )
      return null;
  }

  return {
    etapa,
    acoes: acoesPorEtapa[etapa],
    versao: atual.versao,
    limiteParecer: limiteParecerReembolso,
  };
}

function vinculosAtuais(
  atual: SolicitacaoParaDecisao,
): VinculosAprovacaoReembolso {
  return {
    idSolicitante: atual.idSolicitante,
    idGerencia: atual.idGerencia,
    idGerenciaSuperior: atual.idGerenciaSuperior,
    idDiretoria: atual.idDiretoria,
  };
}

async function completarHierarquia(
  ctx: ReembolsoContexto,
  atual: SolicitacaoParaDecisao,
  etapa: EtapaDecisaoReembolso,
) {
  const vinculos = vinculosAtuais(atual);
  const semGerenciasAntesDaTriagem =
    etapa === "financeiro" &&
    !vinculos.idGerencia &&
    !vinculos.idGerenciaSuperior;
  if (
    vinculos.idSolicitante &&
    vinculos.idDiretoria &&
    !semGerenciasAntesDaTriagem
  )
    return vinculos;

  const beneficiario = vinculos.idSolicitante
    ? await ctx.buscarFuncionarioPorId(vinculos.idSolicitante)
    : atual.cpf?.length === 11
      ? await ctx.buscarFuncionarioPorCpf(atual.cpf)
      : null;
  const derivados = beneficiario
    ? await resolverAprovadores(beneficiario, ctx.buscarFuncionarioPorId)
    : null;
  const idSolicitante =
    vinculos.idSolicitante ?? derivados?.idSolicitante ?? null;
  const idDiretoria = vinculos.idDiretoria ?? derivados?.idDiretoria;
  const padrao =
    idSolicitante === REEMBOLSO_RULES.idDiretoriaPadrao
      ? REEMBOLSO_RULES.idDiretoriaAlternativa
      : REEMBOLSO_RULES.idDiretoriaPadrao;
  const diretoriaLegada =
    idDiretoria == null ? await ctx.buscarFuncionarioPorId(padrao) : null;

  return {
    idSolicitante,
    idGerencia: vinculos.idGerencia ?? derivados?.idGerencia ?? null,
    idGerenciaSuperior:
      vinculos.idGerenciaSuperior ?? derivados?.idGerenciaSuperior ?? null,
    idDiretoria:
      idDiretoria ??
      (normalizarTextoReembolso(diretoriaLegada?.NM_NIVEL) === "DIRETORIA"
        ? padrao
        : null),
  };
}

async function buscarProximaEtapa(
  ctx: ReembolsoContexto,
  etapa: EtapaDecisaoReembolso,
  vinculos: VinculosAprovacaoReembolso,
  exigirDisponivel: boolean,
) {
  const posteriores = hierarquia.slice(
    hierarquia.findIndex((item) => item.etapa === etapa) + 1,
  );
  let etapaDeEspera: (typeof hierarquia)[number] | undefined;

  for (const item of posteriores) {
    const id = vinculos[item.id];
    if (
      !id ||
      id === vinculos.idSolicitante ||
      !(await ctx.buscarFuncionarioPorId(id))
    )
      continue;

    if (
      (!exigirDisponivel && etapa === "gerenciaSuperior") ||
      !(await ctx.aprovadorEmFerias(id))
    ) {
      return item;
    }
    if (!etapaDeEspera || etapa === "gerencia") etapaDeEspera = item;
  }

  return exigirDisponivel ? undefined : etapaDeEspera;
}

export async function definirResultadoDecisao(
  ctx: ReembolsoContexto,
  atual: SolicitacaoParaDecisao,
  etapa: EtapaDecisaoReembolso,
  acao: AcaoDecisaoReembolso,
) {
  const vinculos = vinculosAtuais(atual);
  if (acao === "devolver") return { status: "Pendente Funcionario", vinculos };
  if (acao === "reprovar") return { status: "Reprovado", vinculos };
  if (etapa === "diretoria") return { status: "Aprovado", vinculos };

  const completos = await completarHierarquia(ctx, atual, etapa);
  const proxima = await buscarProximaEtapa(ctx, etapa, completos, false);
  if (!proxima)
    throw new AppError(
      409,
      "A solicitação está sem próximo aprovador ativo. Confira a hierarquia cadastrada.",
    );
  return { status: proxima.status, vinculos: completos };
}

export async function definirEncaminhamentoPorFerias(
  ctx: ReembolsoContexto,
  atual: SolicitacaoParaDecisao,
) {
  const etapa = etapaDaSolicitacao(atual.status);
  if (
    atual.concluido === 1 ||
    (etapa !== "gerencia" && etapa !== "gerenciaSuperior")
  )
    return null;

  const idAtual = idAprovadorDaEtapa(atual.status, atual);
  if (!idAtual || !(await ctx.aprovadorEmFerias(idAtual))) return null;

  const vinculos = vinculosAtuais(atual);
  const proxima = await buscarProximaEtapa(ctx, etapa, vinculos, true);
  return proxima ? { status: proxima.status, vinculos } : null;
}
