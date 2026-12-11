import {
  FaHome,
  FaCashRegister,
  FaChartLine,
  FaWarehouse,
  FaFolderOpen,
  FaHandshake,
  FaBullhorn,
  FaChartBar,
  FaBell,
  FaIdCard,
  FaUserFriends,
  FaUsersCog,
  FaPenSquare,
  FaMoneyBillWave,
  FaFileAlt,
  FaFileInvoiceDollar,
  FaMoneyCheck,
  FaUmbrellaBeach,
  FaLaptop,
} from "react-icons/fa";
import { AD_GROUPS } from "./ad-groups";
import type { MenuGroup } from "@/src/components/layout/sidebar/sidebar.types";

const GENERAL_ACCESS = [AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO] as const;

const SUPPORT_ACCESS = [AD_GROUPS.SUPORTE] as const;

const HR_ACCESS = [AD_GROUPS.SUPORTE, AD_GROUPS.RH_INTRANET] as const;

const FINANCIAL_ACCESS = [
  AD_GROUPS.SUPORTE,
  AD_GROUPS.FINANCEIRO_CADASTRO,
] as const;

const SUBSIDY_ACCESS = [
  AD_GROUPS.SUPORTE,
  AD_GROUPS.CCONV,
  AD_GROUPS.GERENCIA_DIRETORIA,
] as const;

export const HOME_NAVIGATION = {
  label: "Home",
  href: "/auth/home",
  icon: FaHome,
} as const;

export const AVAILABLE_ROUTES: ReadonlySet<string> = new Set([
  "/auth/home",
  "/auth/ramais",
  "/auth/aniversariantes",
  "/auth/banco_imagens",
  "/auth/banco_imagens_administracao",
  "/auth/solicitacao_patrocinio",
  "/auth/gerenciamento_patrocinio",
]);

export const HOME_SEARCH_ROUTES: ReadonlySet<string> = new Set([
  ...AVAILABLE_ROUTES,
  "/auth/solicitacao_reembolso",
  "/auth/gerenciamento_reembolso",
]);

export const NAVIGATION_CONFIG = [
  {
    key: "banco-imagens",
    label: "Banco de Imagens",
    icon: FaFolderOpen,
    section: "Gestão e Comunicação",
    children: [
      { label: "Banco de Imagens", href: "/auth/banco_imagens", allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.MARKETING] },
      { label: "Gerenciar Banco de Imagens", href: "/auth/banco_imagens_administracao", allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.MARKETING] },
    ],
  },
  {
    key: "agencia",
    label: "Agência",
    icon: FaCashRegister,
    section: "Operações",
    children: [
      {
        label: "Autorização de Débito",
        href: "/auth/autorizacao_debito",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Calculadora de Atraso Cartão de Crédito",
        href: "/auth/calculadora_juros_cartao",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Simulador de Investimento",
        href: "/auth/simulador_investimento",
        allowedGroups: GENERAL_ACCESS,
      },
    ],
  },
  {
    key: "analises-limites",
    label: "Análises e Limites",
    icon: FaChartLine,
    section: "Operações",
    children: [
      {
        label: "Alteração de Cheque Especial",
        href: "/auth/cheque_especial",
        allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.CHEQUE_ESPECIAL],
      },
      {
        label: "Análise de Limite",
        href: "/auth/cadastro_analise_limite",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Consulta de Análise de Limite",
        href: "/auth/consulta_analise_limite",
        allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.CONSULTA_ANALISE_LIMITE],
      },
      {
        label: "Solicitação de Crédito",
        href: "/auth/auditoria",
        allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.SOLICITACAO_CREDITO],
      },
    ],
  },
  {
    key: "estoque",
    label: "Estoque",
    icon: FaWarehouse,
    section: "Operações",
    children: [
      {
        label: "Balanço",
        href: "/auth/balanco",
        allowedGroups: SUPPORT_ACCESS,
      },
      {
        label: "Consumíveis",
        href: "/auth/estoque_consumiveis",
        allowedGroups: SUPPORT_ACCESS,
      },
    ],
  },
  {
    key: "arquivos",
    label: "Arquivos",
    icon: FaFolderOpen,
    section: "Ferramentas",
    children: [
      {
        label: "Aplicar marca d'água",
        href: "/auth/aplica_marca_dagua",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Conversor de Arquivos",
        href: "/auth/conversor_arquivos",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Docusign",
        href: "/auth/docusign",
        allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.DOCUSIGN],
      },
      {
        label: "Gerador Assinatura Email",
        href: "/auth/assinatura_email",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Juntar Arquivo",
        href: "/auth/juntar_pdf",
        allowedGroups: GENERAL_ACCESS,
      },
    ],
  },
  {
    key: "assessoria",
    label: "Assessoria",
    icon: FaHandshake,
    section: "Gestão e Comunicação",
    children: [
      {
        label: "Cadastro de Empresa Conveniada",
        href: "/auth/cadastro_contrato",
        allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.CADASTRO_CONVENIADA],
      },
      {
        label: "Gerenciador de Empresa Conveniada",
        href: "/auth/consulta_contratos",
        allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.CADASTRO_CONVENIADA],
      },
    ],
  },
  {
    key: "marketing",
    label: "Solicitação de Patrocínio",
    icon: FaBullhorn,
    section: "Gestão e Comunicação",
    children: [
      {
        label: "Gerenciamento de Patrocínio",
        href: "/auth/gerenciamento_patrocinio",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Solicitação de Patrocínio",
        href: "/auth/solicitacao_patrocinio",
        allowedGroups: GENERAL_ACCESS,
      },
    ],
  },
  {
    key: "metricas",
    label: "Métricas",
    icon: FaChartBar,
    section: "Gestão e Comunicação",
    children: [
      {
        label: "Meta PA",
        href: "/auth/producao_meta_cooperativa_pa",
        allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.META_PA],
      },
      {
        label: "Meta por Funcionário",
        href: "/auth/producao_meta_funcionario",
        allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.META_PA],
      },
      {
        label: "Monitor Atendimento Blip",
        href: "/auth/monitor_atendimento_blip",
        allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.GERENCIA_DIRETORIA],
      },
    ],
  },
  {
    key: "notificacao",
    label: "Notificação",
    icon: FaBell,
    section: "Comunicados",
    children: [
      {
        label: "PopUp",
        href: "/auth/popup_aviso",
        allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.NOTIFICACAO],
      },
    ],
  },
  {
    key: "cadastro",
    label: "Cadastro",
    icon: FaIdCard,
    section: "Cadastros e Consultas",
    children: [
      {
        label: "Ficha de Desimpedimento",
        href: "/auth/ficha_desimpedimento",
        allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.DESIMPEDIMENTO],
      },
      {
        label: "Migração de Contrato",
        href: "/auth/migracao_contrato",
        allowedGroups: [AD_GROUPS.SUPORTE, AD_GROUPS.MIGRACAO_CONTRATO],
      },
    ],
  },
  {
    key: "convenios",
    label: "Convênio Odontológico",
    icon: FaUserFriends,
    section: "Cadastros e Consultas",
    children: [
      {
        label: "Cadastro",
        href: "/auth/convenio_odontologico",
        allowedGroups: [AD_GROUPS.CONVENIO_ODONTOLOGICO, AD_GROUPS.SUPORTE],
      },
      {
        label: "Exceções",
        href: "/auth/excecoes_convenio",
        allowedGroups: SUPPORT_ACCESS,
      },
      {
        label: "Informe",
        href: "/auth/informe_rendimentos_odontologico",
        allowedGroups: SUPPORT_ACCESS,
      },
      {
        label: "Planos",
        href: "/auth/planos_odontologicos",
        allowedGroups: SUPPORT_ACCESS,
      },
      {
        label: "Relatórios",
        href: "/auth/relatorio_convenio_odontologico",
        allowedGroups: SUPPORT_ACCESS,
      },
    ],
  },
  {
    key: "consulta",
    label: "Consulta",
    icon: FaUsersCog,
    section: "Cadastros e Consultas",
    children: [
      {
        label: "Aniversariantes",
        href: "/auth/aniversariantes",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Contatos Não Perturbe",
        href: "/auth/contatos_nao_pertube",
        allowedGroups: SUPPORT_ACCESS,
      },
      {
        label: "Links Externos",
        href: "/auth/links_externos",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Ramal",
        href: "/auth/ramais",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Telas Intranet",
        href: "/auth/links_uteis",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Tabela de integralização",
        href: "/auth/tabela_integralizacao",
        allowedGroups: GENERAL_ACCESS,
      },
    ],
  },
  {
    key: "formularios-cadastro",
    label: "Formulários Cadastro",
    icon: FaPenSquare,
    section: "Formulários",
    children: [
      {
        label: "Alteração de Capital",
        href: "/auth/alteracao_capital",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Declaração de Residência",
        href: "/auth/declaracao_residencia",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Declaração de Rendimentos",
        href: "/auth/declaracao_rendimentos",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Procuração Outorgante PF/PJ",
        href: "/auth/procuracao_outorgante",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Relação de Faturamento",
        href: "/auth/relacao_faturamento",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Renúncia de Procurador",
        href: "/auth/renuncia_procurador",
        allowedGroups: GENERAL_ACCESS,
      },
    ],
  },
  {
    key: "formularios-capital",
    label: "Formulários Capital",
    icon: FaMoneyBillWave,
    section: "Formulários",
    children: [
      {
        label: "Antecipação de Capital",
        href: "/auth/antecipacao_capital",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Formulário Demissão Espontânea",
        href: "/auth/demissao",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Resgate Parcial de Capital",
        href: "/auth/resgate_capital",
        allowedGroups: GENERAL_ACCESS,
      },
    ],
  },
  {
    key: "formularios-emprestimo",
    label: "Formulários Empréstimo",
    icon: FaFileAlt,
    section: "Formulários",
    children: [
      {
        label: "Adendo Contratual",
        href: "/auth/adendo_contratual",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Adiantamento Salarial",
        href: "/auth/adiantamento_salarial_emprestimo",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Cálculo de Margem",
        href: "/auth/margem_consignavel",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Custo de Operação de Portabilidade",
        href: "/auth/rco",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Declaração de Presença",
        href: "/auth/declaracao_presenca_emprestimo",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Declaração Responsabilidade Holerite",
        href: "/auth/declaracao_responsabilidade_holerite",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Formulário DPS",
        href: "/auth/formulario_dps",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Formulário Previsul",
        href: "/auth/previsul",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Simulador de desconto",
        href: "/auth/simulador_desconto",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Termo de Garantia",
        href: "/auth/termo_garantia",
        allowedGroups: GENERAL_ACCESS,
      },
    ],
  },
  {
    key: "formularios-financeiro",
    label: "Formulários Financeiro",
    icon: FaFileInvoiceDollar,
    section: "Formulários",
    children: [
      {
        label: "Cadastro de Termos Mensais",
        href: "/auth/termos_mensais_caixa/novo",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Consulta de Termos Mensais",
        href: "/auth/termos_mensais_caixa",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Gerenciamento de Reembolso",
        href: "/auth/gerenciamento_reembolso",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Solicitação de Reembolso",
        href: "/auth/solicitacao_reembolso",
        allowedGroups: GENERAL_ACCESS,
      },
    ],
  },
  {
    key: "formularios-rh",
    label: "Formulários RH",
    icon: FaUsersCog,
    section: "Formulários",
    children: [
      {
        label: "Adiantamento Salarial",
        href: "/auth/adiantamento_salarial",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Reembolso Bolsa de Estudo",
        href: "/auth/bolsa_estudo",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Reembolso Creche / Babá",
        href: "/auth/auxilio_creche",
        allowedGroups: GENERAL_ACCESS,
      },
      {
        label: "Reembolso Convênio Médico",
        href: "/auth/reembolso_convenio_medico",
        allowedGroups: GENERAL_ACCESS,
      },
    ],
  },
  {
    key: "formularios-subsidio",
    label: "Formulários Subsídio",
    icon: FaHandshake,
    section: "Formulários",
    children: [
      {
        label: "Cadastro de Subsídio Auditivo",
        href: "/auth/cadastro_subsidio_auditivo",
        allowedGroups: SUBSIDY_ACCESS,
      },
      {
        label: "Cadastro de Subsídio Funeral",
        href: "/auth/cadastro_subsidio_funeral",
        allowedGroups: SUBSIDY_ACCESS,
      },
      {
        label: "Gerenciamento de Subsídio Auditivo",
        href: "/auth/gerenciamento_subsidio_auditivo",
        allowedGroups: SUBSIDY_ACCESS,
      },
      {
        label: "Gerenciamento de Subsídio Funeral",
        href: "/auth/gerenciamento_subsidio_funeral",
        allowedGroups: SUBSIDY_ACCESS,
      },
    ],
  },
  {
    key: "financeiro",
    label: "Financeiro",
    icon: FaMoneyCheck,
    section: "Financeiro",
    children: [
      {
        label: "Cadastro de Recibo Financeiro",
        href: "/auth/cadastro_recibo_financeiro",
        allowedGroups: FINANCIAL_ACCESS,
      },
      {
        label: "Recibos Financeiros",
        href: "/auth/consulta_recibo_financeiro",
        allowedGroups: FINANCIAL_ACCESS,
      },
    ],
  },
  {
    key: "rh",
    label: "RH",
    icon: FaUmbrellaBeach,
    section: "Pessoas",
    children: [
      {
        label: "Cadastro de Férias",
        href: "/auth/cadastro_ferias",
        allowedGroups: HR_ACCESS,
      },
      {
        label: "Cargos",
        href: "/auth/gerenciamento_cargo",
        allowedGroups: HR_ACCESS,
      },
      {
        label: "Gerenciador de Férias",
        href: "/auth/gerenciamento_ferias",
        allowedGroups: HR_ACCESS,
      },
      {
        label: "Gerenciador de Funcionários",
        href: "/auth/gerenciamento_funcionario",
        allowedGroups: HR_ACCESS,
      },
      {
        label: "Posições",
        href: "/auth/gerenciamento_posicao",
        allowedGroups: HR_ACCESS,
      },
      {
        label: "Setores",
        href: "/auth/gerenciamento_setor",
        allowedGroups: HR_ACCESS,
      },
    ],
  },
  {
    key: "ti",
    label: "TI",
    icon: FaLaptop,
    section: "Tecnologia",
    children: [
      {
        label: "Cadastro de Notebook",
        href: "/auth/cadastro_notebook",
        allowedGroups: SUPPORT_ACCESS,
      },
      {
        label: "Gerenciador de Notebook",
        href: "/auth/consulta_notebook",
        allowedGroups: SUPPORT_ACCESS,
      },
      {
        label: "Tabela SISBR TI",
        href: "/auth/tabela_sisbr_ti",
        allowedGroups: SUPPORT_ACCESS,
      },
      {
        label: "Monitor de Alertas",
        href: "/auth/monitor_alertas_meta",
        allowedGroups: SUPPORT_ACCESS,
      },
      {
        label: "Termo de Responsabilidade TI",
        href: "/auth/termo_responsabilidade_uso",
        allowedGroups: SUPPORT_ACCESS,
      },
    ],
  },
] as const satisfies readonly MenuGroup[];
