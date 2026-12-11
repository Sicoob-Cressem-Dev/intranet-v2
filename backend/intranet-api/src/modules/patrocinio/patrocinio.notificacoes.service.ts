import { z } from "zod";
import { env } from "../../config/env";
import {
  enviarEmails,
  type MensagemEmail,
} from "../../shared/email/email.service";
import { formatarCpfOuCnpj } from "../../shared/formatar-documento";
import { consultarDadosNotificacaoPatrocinio } from "./patrocinio.consulta.repository";
import type {
  DestinoDevolucaoPatrocinio,
  EtapaParecer,
} from "./patrocinio.parecer.rules";

type Destino = DestinoDevolucaoPatrocinio | EtapaParecer;

type Aviso = {
  id: number;
  andamento: string;
  tipo:
    "cadastro" | "parecer" | "devolucao" | "reenvio" | "ferias" | "finalizacao";
  destino: Destino | null;
  observacao?: string | null;
};

type Dados = Awaited<ReturnType<typeof consultarDadosNotificacaoPatrocinio>>;

type Linha = [rotulo: string, valor: string | number | null | undefined];

const etapas = {
  SOLICITANTE: "Solicitante",
  GERENCIA: "Gerência",
  MARKETING: "Marketing",
  DIRETORIA: "Diretoria",
  CONSELHO: "Conselho",
};

const schemaEmail = z.email();

const reais = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const fila = new Map<number, Promise<void>>();

function enderecos(...valores: (string | undefined | null)[]) {
  return [
    ...new Set(
      valores
        .flatMap((valor) => (valor ?? "").split(/[;,]/u))
        .map((valor) => valor.trim().toLowerCase())
        .filter((valor) => schemaEmail.safeParse(valor).success),
    ),
  ];
}

function escapar(valor: Linha[1]) {
  return String(valor ?? "—")
    .replace(
      /[&<>"']/gu,
      (caractere) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[caractere]!,
    )
    .replace(/\r?\n/gu, "<br>");
}

function dataLocal(data: string | null) {
  return data?.split("-").reverse().join("/") ?? "—";
}

function moeda(valor: number | null) {
  return valor === null ? null : reais.format(valor);
}

function linhasSolicitacao(aviso: Aviso, dados: Dados): Linha[] {
  const { solicitacao, agenda } = dados;
  return [
    ["Solicitação", "#" + aviso.id],
    ["Status", aviso.andamento],
    ["Solicitada por", solicitacao.funcionario],
    ["Nome fantasia", solicitacao.nomeFantasia],
    ["CPF/CNPJ", formatarCpfOuCnpj(solicitacao.documentoCompleto)],
    ["Cidade", solicitacao.cidade],
    ["Data da solicitação", dataLocal(solicitacao.abertura)],
    [
      "Dia(s) e horário(s)",
      agenda
        .map(
          ({ data, inicio, fim }) =>
            `${dataLocal(data)} das ${inicio ?? "—"} às ${fim ?? "—"}`,
        )
        .join("\n") || null,
    ],
    [
      "Auditório",
      [
        solicitacao.auditorioSede === 1 && "Sede",
        solicitacao.auditorioCentro === 1 && "Centro de Convivência",
      ]
        .filter(Boolean)
        .join(", ") || "Não",
    ],
    [
      "Apoio financeiro",
      solicitacao.apoioFinanceiro === 1 ? moeda(solicitacao.valor) : "Não",
    ],
    ["Insumos", solicitacao.insumos],
    ["Estimativa de insumos", moeda(solicitacao.estimativaInsumos)],
    ["Motorista", solicitacao.motorista === 1 ? "Sim" : "Não"],
    ["Funcionários", solicitacao.funcionarios],
    ["Descrição da solicitação", solicitacao.descricao],
    ["Resumo do evento", solicitacao.resumo],
  ];
}

function linhasAuditorio(dados: Dados): Linha[] {
  const auditorio = dados.auditorio;

  if (!auditorio) return [];

  return [
    ["Convidados", auditorio.convidados],
    ["Microfones", auditorio.usaMicrofone === 1 ? auditorio.microfones : "Não"],
    [
      "Projeção",
      auditorio.projetor === 1 ? auditorio.apresentacao || "Sim" : "Não",
    ],
    ["Áudio externo", auditorio.audioExterno === 1 ? "Sim" : "Não"],
    ["Operador", auditorio.operador === 1 ? "Sim" : "Não"],
    [
      "Transmissão ao vivo",
      auditorio.aoVivo === 1 ? auditorio.plataformas || "Sim" : "Não",
    ],
    [
      "Internet dedicada",
      auditorio.internet === 1 ? auditorio.justificativa || "Sim" : "Não",
    ],
    ["Observações do auditório", auditorio.observacoes],
  ];
}

function montarHtml(
  id: number,
  titulo: string,
  saudacao: string,
  descricao: string,
  linhas: Linha[],
  teste: boolean,
) {
  const url = new URL("/auth/gerenciamento_patrocinio", env.FRONTEND_URL);
  if (url.protocol !== "http:" && url.protocol !== "https:")
    throw new Error("URL da Intranet inválida.");
  url.searchParams.set("solicitacao", String(id));
  const tabela = linhas
    .map(
      ([rotulo, valor]) =>
        `<tr><th scope="row" width="36%" align="left" valign="top" style="padding:11px 12px;background:#f7f9f8;border-bottom:1px solid #dfe6e2;font:bold 13px/18px Arial,sans-serif;color:#17211d">${escapar(rotulo)}</th><td width="64%" valign="top" style="padding:11px 12px;background:#ffffff;border-bottom:1px solid #dfe6e2;font:13px/18px Arial,sans-serif;word-break:break-word">${escapar(valor)}</td></tr>`,
    )
    .join("");
  const turquesa = "#00AE9D";

  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f2f6f4;color:#17211d">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f2f6f4"><tr><td align="center" style="padding:24px 12px">
    <table role="presentation" width="620" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:620px;background:#ffffff;border:1px solid #d7e0db;border-radius:14px;overflow:hidden">
    <tr><td style="padding:20px 22px 18px;background:${turquesa};color:#003641;font-family:Arial,sans-serif">
    <div style="margin:0 0 6px;font-size:11px;line-height:15px;font-weight:bold"><span style="background:#fff200;color:#17211d;padding:1px 3px">PARTICIPAÇÃO</span> DE MARKETING</div>
    <h1 style="margin:0;font-size:20px;line-height:25px;color:#ffffff">${escapar(titulo)}</h1>
    </td></tr><tr><td style="padding:20px 22px 22px;font:13px/19px Arial,sans-serif">
    ${teste ? '<p style="color:#745100"><strong>Mensagem de teste</strong></p>' : ""}
    <p style="margin:0 0 10px">${escapar(saudacao)}</p>
    <p style="margin:0 0 16px">${escapar(descricao)}</p>
    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed;border:1px solid #d7e0db;border-radius:10px;overflow:hidden">${tabela}</table>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:16px">
    <tr><td style="padding:11px 13px;background:#eaf7f5;border-left:4px solid ${turquesa}"><a href="${escapar(url.href)}" style="color:#00665c;font-weight:bold">Acessar solicitação na Intranet</a></td></tr></table>
    <p style="color:#57685e;font-size:12px">Mensagem automática da Intranet Sicoob Cressem.</p>
    </td></tr></table></td></tr></table></body></html>`;
}

async function notificar(aviso: Aviso) {
  const redirecionamento = env.EMAIL_MODO_TESTE
    ? env.EMAIL_DESTINO_TESTE
    : env.PARTICIPACAO_DEBUG_EMAIL;
  const teste = env.EMAIL_MODO_TESTE || Boolean(env.PARTICIPACAO_DEBUG_EMAIL);
  const destinoTeste = schemaEmail.safeParse(redirecionamento);
  if (teste && !destinoTeste.success)
    throw new Error("Configure um destinatário válido para o modo de teste.");

  const finalizada = aviso.tipo === "finalizacao";
  const dados = await consultarDadosNotificacaoPatrocinio(
    aviso.id,
    aviso.destino,
    finalizada,
    teste,
  );
  const { solicitacao, contatos } = dados;
  const marketing = enderecos(env.EMAIL_DESTINOS_MARKETING_PATROCINIO);
  const conselho = enderecos(env.EMAIL_DESTINO_CONSELHO_PATROCINIO);
  const ti = enderecos(env.EMAIL_DESTINOS_AUDITORIO_PATROCINIO);
  const destinos: Record<Destino, string[]> = {
    SOLICITANTE: enderecos(contatos.solicitante),
    GERENCIA: enderecos(contatos.gerencia),
    MARKETING: marketing,
    DIRETORIA: enderecos(...contatos.diretoria),
    CONSELHO: conselho,
  };
  const mensagens: MensagemEmail[] = [];
  const linhas = linhasSolicitacao(aviso, dados);
  const saudacoes: Partial<Record<string, string>> = {
    GERENCIA: "Prezado(a) Gestor(a),",
    DIRETORIA: "Prezado(a) Diretor(a),",
    CONSELHO: "Prezados(as) Conselheiros(as),",
    auditorio: "Prezada Equipe de TI,",
  };

  function adicionar(
    grupo: string,
    destinatarios: string[],
    assunto: string,
    titulo: string,
    descricao: string,
    dadosEmail: Linha[],
  ) {
    if (teste && destinoTeste.success) destinatarios = [destinoTeste.data];
    if (!destinatarios.length) {
      console.warn(
        `[Patrocínio] Destinatário ausente (${grupo}, #${aviso.id}).`,
      );
      return;
    }

    mensagens.push({
      destinatarios,
      assunto: (teste ? "[TESTE] " : "") + assunto,
      formato: "HTML",
      texto: montarHtml(
        aviso.id,
        titulo,
        saudacoes[grupo] ?? "Prezados(as),",
        descricao,
        dadosEmail,
        teste,
      ),
    });
  }

  if (aviso.tipo === "finalizacao") {
    const destinatarios = enderecos(
      contatos.solicitante,
      contatos.gerencia,
      contatos.decisor,
      env.EMAIL_DESTINO_DIRETOR_OPERACIONAL,
      ...(solicitacao.auditorioSede === 1 || solicitacao.auditorioCentro === 1
        ? ti
        : []),
    );
    adicionar(
      "finalização",
      destinatarios,
      "Solicitação de Participação de Marketing Finalizada",
      "Solicitação finalizada",
      `Resultado da análise: ${aviso.andamento}.`,
      linhas,
    );
  } else if (aviso.destino) {
    const destino = etapas[aviso.destino];
    const mensagem = {
      cadastro: [
        "Nova Solicitação de Participação de Marketing Recebida",
        "Nova solicitação",
        `Uma nova solicitação aguarda análise de ${destino}.`,
      ],
      parecer:
        aviso.destino === "MARKETING"
          ? [
              "Parecer de Marketing solicitado - Participação",
              "Parecer de Marketing solicitado",
              "A Gerência encaminhou a solicitação para parecer do Marketing.",
            ]
          : [
              "Nova Solicitação de Participação de Marketing Recebida",
              "Atualização de solicitação",
              `A solicitação foi encaminhada para análise de ${destino}.`,
            ],
      devolucao: [
        `Solicitação devolvida para correção #${aviso.id}`,
        "Solicitação devolvida para correção",
        `A solicitação foi devolvida para correção por ${destino}.`,
      ],
      reenvio: [
        `Solicitação corrigida e reenviada para análise #${aviso.id}`,
        "Solicitação corrigida e reenviada",
        `A solicitação corrigida foi reenviada para ${destino}.`,
      ],
      ferias: [
        "Parecer de Marketing solicitado - Participação",
        "Parecer de Marketing solicitado",
        "A solicitação foi encaminhada ao Marketing durante as férias da Gerência.",
      ],
    }[aviso.tipo];
    const dadosEtapa: Linha[] = aviso.observacao
      ? [
          [
            aviso.tipo === "devolucao" ? "Motivo da devolução" : "Observação",
            aviso.observacao,
          ],
          ...linhas,
        ]
      : linhas;
    adicionar(
      aviso.destino,
      destinos[aviso.destino],
      mensagem[0],
      mensagem[1],
      mensagem[2],
      dadosEtapa,
    );
  }

  if (aviso.tipo === "cadastro" && solicitacao.auditorioSede === 1) {
    adicionar(
      "auditório",
      ti,
      "Nova Solicitação de Reserva do Auditório Sede Recebida",
      "Reserva do Auditório Sede",
      "Foi solicitada a reserva do Auditório Sede para o evento.",
      [...linhas, ...linhasAuditorio(dados)],
    );
  }

  await enviarEmails(mensagens);
}

export function publicarNotificacaoPatrocinio(aviso: Aviso) {
  if (!env.PATROCINIO_NOTIFICACOES_ATIVAS) return;

  const anterior = fila.get(aviso.id) ?? Promise.resolve();
  const tarefa = anterior
    .then(() => notificar(aviso))
    .catch(() => {
      console.error(
        `[Patrocínio] Falha na notificação ${aviso.tipo} (#${aviso.id}).`,
      );
    })
    .finally(() => {
      if (fila.get(aviso.id) === tarefa) fila.delete(aviso.id);
    });

  fila.set(aviso.id, tarefa);
}

export async function aguardarNotificacoesPatrocinio() {
  await Promise.all(fila.values());
}
