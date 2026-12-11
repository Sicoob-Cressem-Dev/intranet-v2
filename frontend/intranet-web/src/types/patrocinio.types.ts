export type StatusPatrocinio =
  | "gerencia"
  | "marketing"
  | "diretoria"
  | "conselho"
  | "correcao"
  | "aprovado"
  | "reprovado"
  | "outros";

export type AnexoPatrocinio = {
  tipo: "oficio" | "painelSisbr" | "declaracao";
  nome: string;
};

export interface ConsultaPatrocinio {
  pesquisa: string;
  status: StatusPatrocinio | "";
  page: number;
  limit: number;
}

export interface LinhaPatrocinio {
  id: number;
  nomeFantasia: string | null;
  documentoFinal: string | null;
  documentoCompleto: string | null;
  funcionario: string | null;
  cidade: string | null;
  abertura: string | null;
  inicioEvento: string | null;
  fimEvento: string | null;
  andamento: string | null;
  status: StatusPatrocinio;
}

export interface PaginaPatrocinio {
  podeExportar: boolean;
  podeBaixarCaderno: boolean;
  itens: LinhaPatrocinio[];
  page: number;
  limit: number;
  total: number;
  indicadores: {
    total: number;
    porStatus: { status: StatusPatrocinio; quantidade: number }[];
  };
}

export interface EventoPatrocinio {
  versao: number;
  acao: string;
  etapa: string;
  destino: string | null;
  responsavel: string | null;
  anterior: string | null;
  situacao: string;
  motivo: string | null;
  observacao: string | null;
  autor: string;
  data: string;
  pareceresAnteriores: {
    etapa: string;
    texto: string;
    autor?: string;
    data?: string;
  }[];
}

export interface DetalhePatrocinio extends LinhaPatrocinio {
  podeBaixarPdfCompleto: boolean;
  versao: number;
  acoes: {
    etapa: "GERENCIA" | "MARKETING" | "DIRETORIA" | "CONSELHO" | null;
    encaminhar: boolean;
    aprovar: boolean;
    reprovar: boolean;
    editaEventoConselho: boolean;
    emCorrecao: boolean;
    corrigirCadastro: boolean;
    devolucoes: DestinoDevolucaoPatrocinio[];
  };
  motivoCorrecao: string | null;
  responsavelEvento: string | null;
  sugestoesParticipantes: string | null;
  descricao: string | null;
  resumo: string | null;
  vinculo: string | null;
  servicos: string | null;
  saldoMedio: number | null;
  rentabilidade: number | null;
  retornoAnterior: string | null;
  apoioFinanceiro: number | null;
  valor: number | null;
  insumos: number | null;
  estimativaInsumos: number | null;
  motorista: number | null;
  funcionarios: number | null;
  semFins: number | null;
  auditorioCentro: number | null;
  auditorioSede: number | null;
  agenda: { data: string | null; inicio: string | null; fim: string | null }[];
  pagamento: {
    favorecido: string;
    documentoFinal: string | null;
    documentoCompleto: string | null;
    banco: string;
    agencia: string | null;
    conta: string;
    tipo: string;
  } | null;
  auditorio: {
    convidados: number | null;
    usaMicrofone: number | null;
    microfones: number | null;
    projetor: number | null;
    apresentacao: string | null;
    audioExterno: number | null;
    operador: number | null;
    aoVivo: number | null;
    plataformas: string | null;
    internet: number | null;
    justificativa: string | null;
    observacoes: string | null;
  } | null;
  pareceres: {
    etapa: string;
    autor: string | null;
    texto: string | null;
    data: string | null;
  }[];
  historico: EventoPatrocinio[];
  anexos: AnexoPatrocinio[];
}

export type AcaoParecerPatrocinio = "encaminhar" | "aprovar" | "reprovar";

export type DestinoDevolucaoPatrocinio =
  "SOLICITANTE" | "GERENCIA" | "MARKETING" | "DIRETORIA";

export type ValoresPatrocinio = Partial<Record<string, string>>;

export interface EdicaoPatrocinio {
  id: number;
  versao: number;
  funcionario: string | null;
  motivo: string | null;
  valores: ValoresPatrocinio;
  dias: { data: string; inicio: string; fim: string }[];
  plataformas: string[];
  anexos: { campo: string; nome: string }[];
}

export interface EntradaParecerPatrocinio {
  versao: number;
  acao: AcaoParecerPatrocinio;
  texto: string;
  responsavelEvento?: string;
  sugestoesParticipantes?: string;
  observacao?: string;
}
