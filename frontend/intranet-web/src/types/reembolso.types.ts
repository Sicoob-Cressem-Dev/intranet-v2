export type FuncionarioReembolso = {
  id: number;
  nome: string;
  cpf: string;
  contaCorrente: string | null;
};

export type OpcoesReembolso = {
  cidades: string[];
  tiposDespesa: string[];
  valorKm: number;
  banco: string;
  agencia: string;
  maxComprovanteBytes: number;
  maxDespesas: number;
};

export type OpcoesCadastroReembolso = OpcoesReembolso & {
  solicitante: Pick<
    FuncionarioReembolso,
    "nome" | "cpf" | "contaCorrente"
  > | null;
};

export type DadosReembolso = {
  dataIda: string;
  dataVolta: string;
  justificativa: string;
  cidade: string;
  contaCorrente: string;
};

export type DespesaReembolso = {
  id: string;
  tipo: string;
  descricao: string;
  valor: number;
  quilometros?: number;
  comprovante: File | null;
  idPersistido?: number;
  temComprovante?: boolean;
  dadosGravados?: boolean;
};

export type ReembolsoCriado = {
  id: number;
  status: string;
  total: number;
  despesas: { id: number; nomeComprovante: string }[];
};

export type ReembolsoReenviado = Pick<
  ReembolsoCriado,
  "id" | "status" | "total"
>;

export type ReembolsoEdicao = {
  id: number;
  versao: string;
  beneficiario: { id: number | null; nome: string; cpf: string };
  dados: DadosReembolso;
  opcoes: OpcoesReembolso;
  parecerFinanceiro: string | null;
  despesas: {
    id: number;
    tipo: string;
    descricao: string;
    valor: number;
    temComprovante: boolean;
  }[];
};

export type ConsultaReembolso = {
  pesquisa: string;
  cpf?: string;
  cidade?: string;
  status: string;
  page: number;
  limit: number;
};

export type ReembolsoResumo = {
  id: number;
  nome: string | null;
  cpfFinal: string | null;
  cidade: string | null;
  dataAbertura: string | null;
  dataIda: string | null;
  dataVolta: string | null;
  status: string | null;
  concluido: boolean;
};

export type DespesaReembolsoDetalhe = {
  id: number;
  tipo: string | null;
  descricao: string | null;
  valor: number;
  temComprovante: boolean;
};

export const etapasParecerReembolso = {
  financeiro: "Financeiro",
  gerencia: "Gerência",
  gerenciaSuperior: "Gerência Superior",
  diretoria: "Diretoria",
} as const;

export type EtapaParecerReembolso = keyof typeof etapasParecerReembolso;

export type AcaoDecisaoReembolso = "aprovar" | "devolver" | "reprovar";

export type OpcoesDecisaoReembolso = {
  etapa: EtapaParecerReembolso;
  acoes: AcaoDecisaoReembolso[];
  versao: string;
  limiteParecer: number;
};

export type DadosDetalheReembolso = ReembolsoResumo & {
  dataConclusao: string | null;
  autor: string | null;
  justificativa: string | null;
  total: number;
  dadosBancarios: {
    banco: string | null;
    agencia: string | null;
    conta: string | null;
  } | null;
  pareceres: Record<EtapaParecerReembolso, string | null>;
  responsaveisParecer: Record<EtapaParecerReembolso, string | null>;
  despesas: DespesaReembolsoDetalhe[];
};

export type ReembolsoDetalhe = DadosDetalheReembolso & {
  podeEditar: boolean;
  podeImprimir: boolean;
  decisao: OpcoesDecisaoReembolso | null;
  conclusao: { versao: string } | null;
};

export type RelatorioReembolso = DadosDetalheReembolso & {
  cpfCompleto: string | null;
};

export type PaginaReembolso = {
  items: ReembolsoResumo[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  indicadores: {
    total: number;
    porStatus: { status: string | null; quantidade: number }[];
  };
};
