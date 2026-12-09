import type { z } from "zod";
import type {
  consultaReembolsoSchema,
  decisaoReembolsoSchema,
  reembolsoSchema,
  reenvioReembolsoSchema,
} from "./reembolso.schema";

export type ConsultaReembolso = z.infer<typeof consultaReembolsoSchema>;

type RestricaoSolicitacaoReembolso = {
  restricaoSolicitacao?: { idBeneficiario: number; loginAbertura: string };
};

export type VinculoReembolso = RestricaoSolicitacaoReembolso & {
  tipo: "vinculado";
  login: string;
  idFuncionario: number | null;
  cpfFuncionario: string | null;
  nomeLegado: string | null;
  loginsSecretaria: readonly string[];
};

export type EscopoConsultaReembolso =
  (RestricaoSolicitacaoReembolso & { tipo: "geral" }) | VinculoReembolso;

export type ReembolsoInput = z.infer<typeof reembolsoSchema>;

export type ReenvioReembolsoInput = z.infer<typeof reenvioReembolsoSchema>;

export type DecisaoReembolsoInput = z.infer<typeof decisaoReembolsoSchema>;

export type AcaoDecisaoReembolso = DecisaoReembolsoInput["acao"];

export type EtapaDecisaoReembolso =
  "financeiro" | "gerencia" | "gerenciaSuperior" | "diretoria";

export type VinculosAprovacaoReembolso = {
  [Campo in keyof AprovadoresReembolso]: number | null;
};

export type SolicitacaoParaDecisao = VinculosAprovacaoReembolso & {
  status: string | null;
  concluido: 0 | 1;
  versao: string;
  cpf: string | null;
  loginAbertura: string | null;
  nomeAbertura: string | null;
};

export type FuncionarioReembolso = {
  ID_FUNCIONARIO: number;
  NM_FUNCIONARIO: string;
  NR_CPF: string;
  NR_CONTA_CORRENTE: string | null;
  CD_GERENCIA: number | null;
  NM_NIVEL: string | null;
  NM_LOGIN?: string | null;
  EMAIL?: string | null;
};

export type OpcoesReembolso = { cidades: string[]; tiposDespesa: string[] };

export type AprovadoresReembolso = {
  idSolicitante: number;
  idGerencia: number | null;
  idGerenciaSuperior: number | null;
  idDiretoria: number | null;
};

export type DespesaPreparada = {
  tipo: string;
  descricao: string;
  valor: number;
  comprovante: string;
};

export type DespesaReenvioPreparada = DespesaPreparada & { id?: number };

export type PedidoReembolso = {
  dados: ReembolsoInput;
  dataHoraAbertura: string;
  funcionario: FuncionarioReembolso;
  autor: { login: string; nome: string };
  aprovadores: AprovadoresReembolso;
  despesas: DespesaPreparada[];
};

export type ReembolsoCriado = {
  id: number;
  status: "Pendente Financeiro";
  total: number;
  despesas: { id: number; nomeComprovante: string }[];
};
