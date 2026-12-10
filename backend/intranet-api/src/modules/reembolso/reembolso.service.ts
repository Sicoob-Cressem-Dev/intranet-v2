import { AD_GROUPS } from "../../config/ad-groups";
import { AppError } from "../../shared/errors/app-error";
import type { AuthTokenPayload } from "../auth/auth.types";
import {
  loginAutenticado,
  obterEscopo,
  obterVinculo,
} from "./reembolso.acesso";
import { reembolsoCadastroService } from "./reembolso.cadastro.service";
import {
  definirResultadoDecisao,
  etapaDaSolicitacao,
  opcoesDeDecisao,
} from "./reembolso.decisao.service";
import { publicarNotificacaoReembolso } from "./reembolso.notificacoes.service";
import { reembolsoRepository } from "./reembolso.repository";
import { usuarioAbriuSolicitacao } from "./reembolso.rules";
import { nomeComprovante, reembolsoStorage } from "./reembolso.storage";
import type {
  ConsultaReembolso,
  DecisaoReembolsoInput,
} from "./reembolso.types";

export const reembolsoService = {
  ...reembolsoCadastroService,

  async listar(consulta: ConsultaReembolso, user: AuthTokenPayload) {
    return reembolsoRepository.consultar(async (ctx) =>
      ctx.listar(consulta, await obterEscopo(ctx, user)),
    );
  },

  async detalhar(id: number, user: AuthTokenPayload) {
    return reembolsoRepository.consultar(async (ctx) => {
      const escopo = await obterEscopo(ctx, user);
      const financeiro = user.grupos.includes(AD_GROUPS.FINANCEIRO);
      const registro = await ctx.detalhar(id, escopo, {
        financeiro,
        login: user.sub.trim().toUpperCase(),
      });
      if (!registro) throw new AppError(404, "Solicitação não encontrada.");
      const { versao, cpfCompleto: _cpfCompleto, ...detalhe } = registro;
      const podeImprimir =
        financeiro && detalhe.status?.trim().toUpperCase() === "APROVADO";
      const podeEditar =
        !detalhe.concluido &&
        detalhe.status?.trim().toUpperCase() === "PENDENTE FUNCIONARIO" &&
        (await ctx.verificarEdicao(
          id,
          escopo.tipo === "vinculado"
            ? escopo
            : await obterVinculo(ctx, loginAutenticado(user)),
        ));
      const etapa = etapaDaSolicitacao(detalhe.status);
      const atual =
        !detalhe.concluido &&
        ((etapa && (etapa !== "financeiro" || financeiro)) || podeImprimir)
          ? await ctx.consultarDecisao(id, escopo)
          : null;
      const mesmoRegistro = atual && atual.versao === versao;
      const decisao = mesmoRegistro
        ? await opcoesDeDecisao(ctx, atual, escopo, user)
        : null;
      const conclusao =
        mesmoRegistro &&
        financeiro &&
        atual.status?.trim().toUpperCase() === "APROVADO" &&
        atual.concluido !== 1 &&
        !usuarioAbriuSolicitacao(atual, user)
          ? { versao }
          : null;
      return { ...detalhe, podeEditar, decisao, conclusao, podeImprimir };
    });
  },

  async imprimir(id: number, user: AuthTokenPayload) {
    const login = loginAutenticado(user);
    if (!user.grupos.includes(AD_GROUPS.FINANCEIRO))
      throw new AppError(
        403,
        "A impressão do relatório é restrita ao Financeiro.",
      );

    return reembolsoRepository.consultar(async (ctx) => {
      const registro = await ctx.detalhar(
        id,
        { tipo: "geral" },
        { login, financeiro: true, imprimir: true },
      );
      if (!registro)
        throw new AppError(
          404,
          "Relatório disponível somente para solicitações aprovadas.",
        );

      const { versao: _versao, ...dados } = registro;
      return dados;
    });
  },

  async decidir(
    id: number,
    dados: DecisaoReembolsoInput,
    user: AuthTokenPayload,
  ) {
    const { resultado, evento } = await reembolsoRepository.transacionar(
      async (ctx) => {
        const escopo = await obterEscopo(ctx, user);
        const atual = await ctx.consultarDecisao(id, escopo, true);
        if (!atual) throw new AppError(404, "Solicitação não encontrada.");
        if (
          !atual.status ||
          atual.versao !== dados.versao ||
          atual.concluido === 1 ||
          !etapaDaSolicitacao(atual.status)
        )
          throw new AppError(
            409,
            "A solicitação mudou. Atualize os detalhes antes de registrar o parecer.",
          );

        const opcoes = await opcoesDeDecisao(ctx, atual, escopo, user);
        if (!opcoes)
          throw new AppError(
            403,
            "A sessão não pode registrar parecer nesta etapa.",
          );
        if (!opcoes.acoes.includes(dados.acao))
          throw new AppError(400, "A ação não é permitida nesta etapa.");

        const { status, vinculos } = await definirResultadoDecisao(
          ctx,
          atual,
          opcoes.etapa,
          dados.acao,
        );
        const statusAnterior = atual.status;
        await ctx.gravarDecisao({
          id,
          etapa: opcoes.etapa,
          statusAnterior,
          status,
          parecer: dados.parecer,
          responsavel: user.nome_completo.trim(),
          vinculos,
        });
        return {
          resultado: { id, status },
          evento: {
            tipo: "decisao" as const,
            id,
            status,
            statusAnterior,
            acao: dados.acao,
            responsavel: user.nome_completo.trim(),
            etapa: opcoes.etapa,
            vinculos,
            cpf: atual.cpf,
          },
        };
      },
    );
    publicarNotificacaoReembolso(evento);
    return resultado;
  },

  async concluir(
    id: number,
    versao: string,
    user: AuthTokenPayload,
    ip: string | null,
  ) {
    const login = loginAutenticado(user);
    if (!user.grupos.includes(AD_GROUPS.FINANCEIRO)) {
      throw new AppError(
        403,
        "Apenas o Financeiro pode concluir solicitações.",
      );
    }

    const resultado = await reembolsoRepository.transacionar(
      async (ctx) => {
        const atual = await ctx.consultarDecisao(id, { tipo: "geral" }, true);
        if (!atual) throw new AppError(404, "Solicitação não encontrada.");
        if (usuarioAbriuSolicitacao(atual, user)) {
          throw new AppError(
            403,
            "Quem abriu a solicitação precisa de outro usuário do Financeiro para concluí-la.",
          );
        }
        if (atual.concluido === 1) {
          throw new AppError(409, "A solicitação já foi concluída.");
        }
        if (atual.status?.trim().toUpperCase() !== "APROVADO") {
          throw new AppError(
            409,
            "A conclusão financeira exige uma solicitação aprovada.",
          );
        }
        if (atual.versao !== versao) {
          throw new AppError(
            409,
            "A solicitação mudou. Atualize os detalhes antes de concluir.",
          );
        }

        await ctx.registrarConclusao(id);
        return { id, concluido: true as const };
      },
      { login, acao: "CONCLUIR_REEMBOLSO", ip },
    );
    publicarNotificacaoReembolso({ tipo: "conclusao", id: resultado.id });
    return resultado;
  },

  async comprovante(id: number, despesaId: number, user: AuthTokenPayload) {
    const file = await reembolsoRepository.consultar(async (ctx) =>
      ctx.buscarComprovante(id, despesaId, await obterEscopo(ctx, user)),
    );
    if (!file) throw new AppError(404, "Comprovante não encontrado.");
    const comprovante = await reembolsoStorage.localizar(file);
    return typeof comprovante === "string"
      ? { caminho: comprovante, nome: nomeComprovante(comprovante) }
      : { conteudo: comprovante, nome: nomeComprovante(file) };
  },
};
