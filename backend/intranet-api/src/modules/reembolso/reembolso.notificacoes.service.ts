import { z } from "zod";
import { env } from "../../config/env";
import {
  enviarEmails,
  type MensagemEmail,
} from "../../shared/email/email.service";
import { idAprovadorDaEtapa } from "./reembolso.decisao.service";
import { emailDecisao, emailSolicitacao } from "./reembolso.email";
import {
  reembolsoRepository,
  type ReembolsoContexto,
} from "./reembolso.repository";
import type {
  AcaoDecisaoReembolso,
  EtapaDecisaoReembolso,
  VinculosAprovacaoReembolso,
} from "./reembolso.types";

type EventoNotificacao = { id: number } & (
  | { tipo: "cadastro" }
  | { tipo: "reenvio" }
  | { tipo: "conclusao" }
  | { tipo: "ferias"; status: string; vinculos: VinculosAprovacaoReembolso }
  | {
      tipo: "decisao";
      etapa: EtapaDecisaoReembolso;
      statusAnterior: string;
      responsavel: string;
      acao: AcaoDecisaoReembolso;
      status: string;
      vinculos: VinculosAprovacaoReembolso;
      cpf: string | null;
    }
);

let pendencias = Promise.resolve();

function emails(...valores: (string | null | undefined)[]) {
  return [
    ...new Set(
      valores
        .flatMap((valor) => valor?.split(",") ?? [])
        .map((valor) => valor.trim().toLowerCase())
        .filter((valor) => z.email().safeParse(valor).success),
    ),
  ];
}

async function montarMensagens(
  ctx: ReembolsoContexto,
  evento: EventoNotificacao,
): Promise<MensagemEmail[]> {
  const link = new URL("/auth/gerenciamento_reembolso", env.FRONTEND_URL);
  link.searchParams.set("solicitacao", String(evento.id));

  const detalhe = await ctx.detalhar(
    evento.id,
    { tipo: "geral" },
    { financeiro: false, login: "" },
  );
  if (!detalhe) throw new Error("Solicitação indisponível para notificação.");

  const mensagem = (
    destinatarios: string[],
    assunto: string,
    texto: string,
  ): MensagemEmail => ({
    destinatarios,
    assunto: assunto.replace(/[\r\n]+/g, " "),
    formato: "HTML",
    texto,
  });

  const financeiro = env.REEMBOLSO_FINANCEIRO_EMAIL || env.FINANCEIRO_EMAIL;
  if (evento.tipo === "cadastro" || evento.tipo === "reenvio") {
    const assunto =
      evento.tipo === "cadastro"
        ? `Nova solicitação de reembolso #${evento.id} - ${detalhe.nome?.toUpperCase() ?? "-"}`
        : `Solicitação de reembolso #${evento.id} reenviada pelo funcionário`;
    return [
      mensagem(emails(financeiro), assunto, emailSolicitacao(detalhe, link)),
    ];
  }

  if (evento.tipo === "conclusao") {
    return [
      mensagem(
        emails(financeiro),
        `Reembolso #${evento.id} - Concluído pelo Financeiro`,
        emailSolicitacao(
          detalhe,
          link,
          "Solicitação de reembolso concluída",
          "A conclusão financeira desta solicitação foi registrada.",
        ),
      ),
    ];
  }

  if (
    evento.tipo === "decisao" &&
    (evento.status === "Pendente Funcionario" ||
      evento.status === "Aprovado" ||
      evento.status === "Reprovado")
  ) {
    let emailSolicitante: string | null | undefined;
    if (evento.status !== "Reprovado") {
      const idSolicitante = evento.vinculos.idSolicitante;
      const solicitante = idSolicitante
        ? await ctx.buscarFuncionarioPorId(idSolicitante)
        : evento.cpf?.length === 11
          ? await ctx.buscarFuncionarioPorCpf(evento.cpf).catch(() => null)
          : null;
      emailSolicitante = solicitante?.EMAIL;
    }

    const idGerencia = evento.vinculos.idGerencia;
    const gerencia =
      evento.status === "Reprovado" &&
      evento.etapa === "gerenciaSuperior" &&
      idGerencia
        ? await ctx.buscarFuncionarioPorId(idGerencia)
        : null;
    const ciencia = emails(
      emailSolicitante,
      gerencia?.EMAIL,
      evento.status === "Aprovado" || evento.status === "Reprovado"
        ? financeiro
        : null,
    );
    return [
      mensagem(
        ciencia,
        `Reembolso #${evento.id} - ${evento.status}`,
        emailDecisao(detalhe, evento, link),
      ),
    ];
  }

  const idProximo = idAprovadorDaEtapa(evento.status, evento.vinculos);
  if (!idProximo || detalhe.status !== evento.status) return [];

  const proximo = await ctx.buscarFuncionarioPorId(idProximo);
  const introducao =
    evento.tipo === "ferias"
      ? `A solicitação foi encaminhada porque o aprovador anterior está em férias. A solicitação aguarda sua análise na etapa "${evento.status}".`
      : `Uma solicitação avançou no fluxo e está aguardando sua análise na etapa "${evento.status}".`;
  return [
    mensagem(
      emails(proximo?.EMAIL),
      `Solicitação de reembolso #${evento.id} - Aguardando sua aprovação`,
      emailSolicitacao(
        detalhe,
        link,
        "Solicitação de reembolso aguardando sua aprovação",
        introducao,
      ),
    ),
  ];
}

async function enviarNotificacao(evento: EventoNotificacao) {
  const modoTeste = env.EMAIL_MODO_TESTE || Boolean(env.REEMBOLSO_DEBUG_EMAIL);
  const destinoTeste = emails(
    env.EMAIL_MODO_TESTE ? env.EMAIL_DESTINO_TESTE : env.REEMBOLSO_DEBUG_EMAIL,
  );
  if (modoTeste && !destinoTeste.length) {
    throw new Error("Destinatário de teste inválido.");
  }
  const mensagens = (
    await reembolsoRepository.consultar((ctx) => montarMensagens(ctx, evento))
  )
    .map((mensagem) =>
      modoTeste ? { ...mensagem, destinatarios: destinoTeste } : mensagem,
    )
    .filter((mensagem) => mensagem.destinatarios.length);
  if (!mensagens.length) {
    console.warn(
      `[Reembolso] Sem destinatários cadastrados para ${evento.tipo} (#${evento.id}).`,
    );
    return;
  }
  await enviarEmails(mensagens);
}

export function publicarNotificacaoReembolso(evento: EventoNotificacao) {
  if (!env.REEMBOLSO_NOTIFICACOES_ATIVAS) return;

  pendencias = pendencias
    .then(() => enviarNotificacao(evento))
    .catch(() => {
      console.error(
        `[Reembolso] Falha no envio da notificação ${evento.tipo} (#${evento.id}).`,
      );
    });
}

export function aguardarNotificacoesReembolso() {
  return pendencias;
}
