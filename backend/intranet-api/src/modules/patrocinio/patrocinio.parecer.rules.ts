import { z } from "zod";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";

export const fluxoPatrocinio = {
  GERENCIA: {
    andamento: "Pendente Gerencia",
    limiteParecer: 570,
    destino: "MARKETING",
  },
  MARKETING: {
    andamento: "Pendente Marketing",
    limiteParecer: 500,
    destino: "DIRETORIA",
  },
  DIRETORIA: {
    andamento: "Pendente Diretoria",
    limiteParecer: 285,
    destino: "CONSELHO",
  },
  CONSELHO: {
    andamento: "Pendente Conselho",
    limiteParecer: 700,
    destino: null,
  },
} as const;

export type EtapaParecer = keyof typeof fluxoPatrocinio;

const etapasPatrocinio = [
  "SOLICITANTE",
  "GERENCIA",
  "MARKETING",
  "DIRETORIA",
  "CONSELHO",
] as const;

export const destinosPatrocinio = [
  "SOLICITANTE",
  "GERENCIA",
  "MARKETING",
  "DIRETORIA",
] as const;

export type DestinoDevolucaoPatrocinio = (typeof destinosPatrocinio)[number];

export type AcessoParecer = {
  gerenteVinculado: boolean;
  marketing: boolean;
  diretoria: boolean;
  conselho: boolean;
  solicitante: boolean;
  solicitanteAtivo: boolean;
  temGerencia: boolean;
};

export const parecerPatrocinioSchema = z.strictObject({
  versao: z.number().int().positive(),
  acao: z.enum(["encaminhar", "aprovar", "reprovar"]),
  texto: z.string().trim().min(1).max(700),
  responsavelEvento: z.string().trim().max(190).optional(),
  sugestoesParticipantes: z.string().trim().max(285).optional(),
  observacao: z.string().trim().max(1000).optional(),
});

export const devolucaoPatrocinioSchema = z.strictObject({
  versao: z.number().int().positive(),
  destino: z.enum(destinosPatrocinio),
  motivo: z
    .string()
    .trim()
    .min(1)
    .refine(
      (valor) => Buffer.byteLength(valor, "utf8") <= 1000,
      "O motivo da devolução deve ter até 1000 bytes.",
    ),
});

export type EntradaParecer = z.infer<typeof parecerPatrocinioSchema>;

export function podeAtuarConselhoPatrocinio(login: string) {
  return env.PATROCINIO_CONSELHO_LOGINS.includes(login.trim().toUpperCase());
}

export function normalizarAndamentoPatrocinio(andamento: string | null) {
  return (
    andamento
      ?.trim()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toUpperCase()
      .replace(/\s+/g, " ")
      .replace(/^(PENDENTE|CORRECAO) D[AO] /, "$1 ") ?? ""
  );
}

export function etapaPendentePatrocinio(
  andamento: string | null,
): EtapaParecer | null {
  const normalizado = normalizarAndamentoPatrocinio(andamento);
  const etapas = Object.keys(fluxoPatrocinio) as EtapaParecer[];

  return etapas.find((etapa) => normalizado === "PENDENTE " + etapa) ?? null;
}

export function acoesParecerPatrocinio(
  andamento: string | null,
  acesso: AcessoParecer,
) {
  const etapa = etapaPendentePatrocinio(andamento);
  const normalizado = normalizarAndamentoPatrocinio(andamento);
  const correcao = etapasPatrocinio.find(
    (item) => normalizado === "CORRECAO " + item,
  );
  const etapaAberta =
    normalizado === "PENDENTE SOLICITANTE" ? "SOLICITANTE" : etapa;
  const etapaAtuacao = etapa ?? correcao ?? null;
  const devolucoes =
    acesso.conselho && etapaAberta
      ? destinosPatrocinio
          .slice(0, etapasPatrocinio.indexOf(etapaAberta) + 1)
          .filter(
            (destino) =>
              (destino !== "SOLICITANTE" || acesso.solicitanteAtivo) &&
              (destino !== "GERENCIA" || acesso.temGerencia),
          )
      : [];

  return {
    etapa: etapaAtuacao === "SOLICITANTE" ? null : etapaAtuacao,
    emCorrecao: Boolean(correcao),
    corrigirCadastro: correcao === "SOLICITANTE" && acesso.solicitante,
    devolucoes,
    encaminhar:
      (etapaAtuacao === "GERENCIA" && acesso.gerenteVinculado) ||
      (etapaAtuacao === "MARKETING" && acesso.marketing) ||
      (etapaAtuacao === "DIRETORIA" && acesso.diretoria),
    aprovar: acesso.conselho && etapa === "CONSELHO",
    reprovar: acesso.conselho && Boolean(etapaAberta || correcao),
    editaEventoConselho:
      acesso.conselho &&
      (etapa === "CONSELHO" || normalizado === "CORRECAO CONSELHO"),
  };
}

function textoValido(
  valor: string | undefined,
  rotulo: string,
  limite: number,
  obrigatorio: boolean,
) {
  if (!valor && obrigatorio)
    throw new AppError(400, "Preencha " + rotulo + ".");
  if (valor && Buffer.byteLength(valor, "utf8") > limite) {
    throw new AppError(400, "Limite de tamanho excedido para " + rotulo + ".");
  }

  return valor || null;
}

export function definirParecerPatrocinio(
  andamento: string | null,
  acesso: AcessoParecer,
  entrada: EntradaParecer,
) {
  const acoes = acoesParecerPatrocinio(andamento, acesso);

  if (!acoes[entrada.acao]) {
    throw new AppError(
      403,
      "Você não tem permissão para registrar esta ação na etapa atual.",
    );
  }

  const etapa = entrada.acao === "encaminhar" ? acoes.etapa : "CONSELHO";

  if (!etapa) throw new AppError(409, "A solicitação mudou de etapa.");

  const regra = fluxoPatrocinio[etapa];
  const destino = entrada.acao === "encaminhar" ? regra.destino : null;
  const decisao =
    entrada.acao === "aprovar"
      ? "Aprovado"
      : entrada.acao === "reprovar"
        ? "Reprovado"
        : null;
  const exigeEvento = etapa === "GERENCIA" || etapa === "DIRETORIA";
  const editaEvento = exigeEvento || acoes.editaEventoConselho;

  const novoAndamento = destino ? fluxoPatrocinio[destino].andamento : decisao;

  if (!novoAndamento) throw new AppError(409, "A solicitação mudou de etapa.");

  textoValido(entrada.texto, "o parecer", regra.limiteParecer, true);

  return {
    etapa,
    destino,
    andamento: novoAndamento,
    decisao,
    texto: entrada.texto,
    observacao:
      entrada.acao === "encaminhar" && acoes.emCorrecao
        ? textoValido(entrada.observacao, "o que foi corrigido", 1000, true)
        : null,
    editaEvento,
    responsavelEvento: editaEvento
      ? textoValido(
          entrada.responsavelEvento,
          "o responsável pelo evento",
          190,
          exigeEvento,
        )
      : null,
    sugestoesParticipantes: editaEvento
      ? textoValido(
          entrada.sugestoesParticipantes,
          "as sugestões de participantes",
          285,
          exigeEvento,
        )
      : null,
  };
}
