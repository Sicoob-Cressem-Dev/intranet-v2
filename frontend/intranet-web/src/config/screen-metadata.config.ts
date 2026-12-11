import type { ScreenMetadata } from "@/src/types/navigation.types";

//metadados de apresentacao, nao definem permissoes e nem habilitam rotas
export const SCREEN_METADATA: Readonly<Partial<Record<string, ScreenMetadata>>> = {
  "/auth/banco_imagens": { title: "Banco de Imagens", desc: "Consulte imagens oficiais.", keywords: ["marketing", "imagens", "download", "teams"] },
  "/auth/banco_imagens_administracao": { title: "Gerenciar Banco de Imagens", desc: "Gerencie materiais oficiais.", keywords: ["marketing", "imagens", "cadastro"] },
  "/auth/links_uteis": {
    title: "Telas Intranet",
    desc: "Central com acessos rápidos para as principais telas da intranet.",
    keywords: ["atalhos", "acessos", "links", "util", "úteis", "central"],
    pinned: true,
  },

  "/auth/links_externos": {
    title: "Links Externos",
    desc: "Central com acessos rápidos para os links externos.",
    keywords: ["atalhos", "acessos", "links", "util", "úteis", "central", "externo"],
    pinned: true,
  },

  "/auth/popup_aviso": {
    title: "Notificação",
    desc: "Cadastrar popup de aviso geral.",
    keywords: ["marketing", "popup", "cadastro", "notificacao"],
  },

  "/auth/cadastro_analise_limite": {
    title: "Análise de Limite",
    desc: "Cadastrar análise de limite.",
    keywords: ["analise", "análise", "limite", "cadastro", "credito", "crédito"],
  },

  "/auth/consulta_analise_limite": {
    title: "Consulta de Análise de Limite",
    desc: "Consultar análises de limite cadastradas.",
    keywords: ["analise", "análise", "limite", "consulta", "credito", "crédito"],
  },

  "/auth/aniversariantes": {
    title: "Aniversariantes",
    desc: "Ver aniversariantes do dia e do mês.",
    keywords: ["rh", "datas", "aniversario", "aniversário", "colaboradores", "funcionarios"],
    pinned: true,
  },

  "/auth/auditoria": {
    title: "Solicitação de Crédito",
    desc: "Acesso à tela de auditoria.",
    keywords: ["auditoria", "controle", "verificacao", "verificação"],
  },

  "/auth/antecipacao_capital": {
    title: "Antecipação de Capital",
    desc: "Acesso ao formulário de antecipação de capital.",
    keywords: ["capital", "antecipacao", "antecipação", "financeiro", "formulario"],
  },

  "/auth/assinatura_email": {
    title: "Assinatura E-mail",
    desc: "Gerar assinatura de e-mail institucional.",
    keywords: ["assinatura", "email", "e-mail", "institucional", "rodape", "rodapé"],
    pinned: true,
  },

  "/auth/calculadora_juros_cartao": {
    title: "Calculadora de Juros Cartão",
    desc: "Calcular juros relacionados a operações com cartão.",
    keywords: ["calculadora", "juros", "cartao", "cartão", "simulacao", "simulação"],
    pinned: true,
  },

  "/auth/estoque_consumiveis": {
    title: "Estoque de Consumíveis",
    desc: "Controle e dê baixa.",
    keywords: ["estoque", "almoxerifado", "consumiveis", "chamado", "balanco"],
    pinned: true,
  },

  "/auth/balanco": {
    title: "Balanço",
    desc: "Verifique o balanço de estoque.",
    keywords: ["estoque", "almoxerifado", "consumiveis", "chamado", "balanco"],
    pinned: true,
  },

  "/auth/simulador_investimento": {
    title: "Simulador de Investimento",
    desc: "Simular valores de investimento.",
    keywords: ["investimento", "simulador", "aplicacao", "aplicação", "rentabilidade"],
    pinned: true,
  },

  "/auth/cheque_especial": {
    title: "Cheque Especial",
    desc: "Acesso ao formulário de cheque especial.",
    keywords: ["cheque especial", "limite", "credito", "crédito", "formulario"],
  },

  "/auth/termos_mensais_caixa": {
    title: "Termos Mensais Caixa Consulta",
    desc: "Consulte os termos mensais.",
    keywords: ["termos mensais", "exportar", "termos", "caixa", "formulario"],
  },

  "/auth/termos_mensais_caixa/novo": {
    title: "Termos Mensais Caixa Cadastro",
    desc: "Acesso ao formulário de termos mensais e cadastre.",
    keywords: ["termos mensais", "cadastrar", "termos", "caixa", "formulario"],
  },

  "/auth/declaracao_rendimentos": {
    title: "Declaração de Rendimentos",
    desc: "Emitir ou acessar declaração de rendimentos.",
    keywords: ["declaracao", "declaração", "rendimentos", "comprovante", "informe"],
  },

  "/auth/demissao": {
    title: "Demissão",
    desc: "Acesso ao formulário de desligamento.",
    keywords: ["demissao", "demissão", "desligamento", "rescisao", "rescisão"],
  },

  "/auth/ficha_desimpedimento": {
    title: "Ficha de Desimpedimento",
    desc: "Acesso ao formulário de ficha de desimpedimento.",
    keywords: ["desimpedimento", "ficha", "formulario", "formulário", "cadastro"],
  },

  "/auth/solicitacao_reembolso": {
    title: "Solicitação de Reembolso",
    desc: "Solicitar reembolso de despesas e viagens.",
    keywords: ["reembolso", "despesas", "viagem", "prestacao", "prestação", "solicitacao", "solicitação"],
    pinned: true,
  },

  "/auth/gerenciamento_reembolso": {
    title: "Gerenciamento de Reembolso",
    desc: "Gerenciar solicitações de reembolso de despesas e viagens.",
    keywords: ["reembolso", "despesas", "viagem", "gerenciamento", "consulta"],
  },
  
  "/auth/cadastro_subsidio_funeral": {
    title: "Cadastro de Subsídio Funeral",
    desc: "Cadastrar solicitação de subsídio funeral.",
    keywords: ["subsidio", "subsídio", "funeral", "cadastro", "solicitacao", "solicitação"],
  },

  "/auth/gerenciamento_subsidio_funeral": {
    title: "Gerenciamento de Subsídio Funeral",
    desc: "Acompanhar solicitações de subsídio funeral.",
    keywords: ["subsidio", "subsídio", "funeral", "gerenciamento", "consulta", "financeiro"],
  },

  "/auth/cadastro_subsidio_auditivo": {
    title: "Cadastro de Subsídio Auditivo",
    desc: "Tela reservada para cadastro de subsídio auditivo.",
    keywords: ["subsidio", "subsídio", "auditivo", "cadastro"],
  },

  "/auth/gerenciamento_subsidio_auditivo": {
    title: "Gerenciamento de Subsídio Auditivo",
    desc: "Tela reservada para gerenciamento de subsídio auditivo.",
    keywords: ["subsidio", "subsídio", "auditivo", "gerenciamento"],
  },

  "/auth/docusign": {
    title: "Docusign",
    desc: "Consultar e gerenciar documentos via DocuSign.",
    keywords: ["docusign", "assinatura", "documento", "pdf", "envelope"],
    pinned: true,
  },
  
  "/auth/alteracao_capital": {
    title: "Alteração de Capital",
    desc: "Acesso ao formulário de alteração de capital.",
    keywords: ["capital", "alteracao", "alteração", "formulario", "cadastro"],
  },

  "/auth/declaracao_residencia": {
    title: "Declaração de Residência",
    desc: "Acesso ao formulário de declaração de residência.",
    keywords: ["declaracao", "declaração", "residencia", "residência", "comprovante"],
  },

  "/auth/procuracao_outorgante": {
    title: "Procuração Outorgante PF/PJ",
    desc: "Acesso ao formulário de procuração outorgante PF/PJ.",
    keywords: ["procuracao", "procuração", "outorgante", "ortugante", "pf", "pj"],
  },

  "/auth/renuncia_procurador": {
    title: "Renúncia de Procurador",
    desc: "Acesso ao formulário de renúncia de procurador.",
    keywords: ["renuncia", "renúncia", "procurador", "formulario", "cadastro"],
  },

  "/auth/tabela_integralizacao": {
    title: "Tabela de Integralização",
    desc: "Consultar tabela de integralização.",
    keywords: ["tabela", "integralizacao", "integralização", "capital", "cadastro"],
  },

  "/auth/adendo_contratual": {
    title: "Adendo Contratual",
    desc: "Acesso ao formulário de adendo contratual.",
    keywords: ["adendo", "contratual", "contrato", "emprestimo", "empréstimo"],
  },

  "/auth/adiantamento_salarial_emprestimo": {
    title: "Adiantamento Salarial",
    desc: "Acesso ao formulário de adiantamento salarial para empréstimos.",
    keywords: ["adiantamento", "salarial", "emprestimo", "empréstimo", "desconto"],
  },

  "/auth/autorizacao_debito": {
    title: "Autorização de Débito",
    desc: "Acesso ao formulário de acompanhamento de cartões.",
    keywords: ["autorizacao", "autorização", "cartão", "cartao", "formulario"],
  },

  "/auth/margem_consignavel": {
    title: "Cálculo de Margem",
    desc: "Acesso ao cálculo de margem consignável.",
    keywords: ["margem", "consignavel", "consignável", "calculo", "cálculo"],
  },

  "/auth/declaracao_presenca_emprestimo": {
    title: "Declaração de Presença",
    desc: "Acesso ao formulário de declaração de presença para empréstimos.",
    keywords: ["declaração", "declaracao", "presença", "presenca", "empréstimo", "emprestimo"],
  },

  "/auth/declaracao_responsabilidade_holerite": {
    title: "Declaração de Responsabilidade Holerite",
    desc: "Gerar declaração de responsabilidade para desconto em holerite.",
  },

  "/auth/formulario_dps": {
    title: "Formulário DPS",
    desc: "Acesso ao formulário DPS.",
    keywords: ["dps", "seguro", "formulario", "formulário"],
  },

  "/auth/previsul": {
    title: "Formulário Previsul",
    desc: "Acesso ao formulário Previsul.",
    keywords: ["previsul", "seguro", "formulario", "formulário"],
  },

  "/auth/simulador_desconto": {
    title: "Simulador de Desconto",
    desc: "Simular desconto em operações de empréstimo.",
    keywords: ["simulador", "desconto", "emprestimo", "empréstimo", "calculo"],
  },

  "/auth/termo_garantia": {
    title: "Termo de Garantia",
    desc: "Acesso ao termo de garantia.",
    keywords: ["termo", "garantia", "emprestimo", "empréstimo", "contrato"],
  },

  "/auth/adiantamento_salarial": {
    title: "Adiantamento Salarial",
    desc: "Acesso ao formulário de adiantamento salarial.",
    keywords: ["adiantamento", "salarial", "rh", "salario", "salário"],
  },

  "/auth/auxilio_creche": {
    title: "Reembolso Creche / Babá",
    desc: "Acesso ao formulário de reembolso creche / babá.",
    keywords: ["auxilio", "auxílio", "creche", "baba", "babá", "rh"],
  },

  "/auth/bolsa_estudo": {
    title: "Bolsa de Estudo",
    desc: "Acesso ao formulário de bolsa de estudo.",
    keywords: ["bolsa", "estudo", "rh", "educacao", "educação"],
  },

  "/auth/reembolso_convenio_medico": {
    title: "Reembolso Convênio Médico",
    desc: "Acesso ao formulário de reembolso de convênio médico.",
    keywords: ["reembolso", "convenio", "convênio", "medico", "médico", "rh"],
  },

  "/auth/aplica_marca_dagua": {
    title: "Aplicar Marca d'Água",
    desc: "Adicionar marca d'água em arquivos.",
    keywords: ["marca d'agua", "marca dágua", "pdf", "arquivo", "documento"],
  },

  "/auth/conversor_arquivos": {
    title: "Conversor de Arquivos",
    desc: "Converter arquivos para diferentes formatos.",
    keywords: ["converter", "arquivo", "pdf", "documento", "formato"],
    pinned: true,
  },

  "/auth/juntar_pdf": {
    title: "Juntar PDF",
    desc: "Juntar múltiplos PDFs em um único arquivo.",
    keywords: ["juntar", "unir", "pdf", "arquivo"],
  },

  "/auth/cadastro_contrato": {
    title: "Cadastro de Contrato",
    desc: "Cadastrar contratos.",
    keywords: ["contrato", "cadastro", "novo contrato"],
  },

  "/auth/consulta_contratos": {
    title: "Consulta de Contratos",
    desc: "Consultar contratos cadastrados.",
    keywords: ["contrato", "consulta", "buscar contrato"],
  },

  "/auth/gerenciamento_cargo": {
    title: "Cargos",
    desc: "Gerenciar cargos cadastrados.",
    keywords: ["cargo", "cargos", "funcionario", "funcionário", "rh"],
  },

  "/auth/gerenciamento_funcionario": {
    title: "Gerenciador de Funcionários",
    desc: "Consultar e administrar funcionários.",
    keywords: ["funcionario", "funcionário", "colaborador", "rh"],
  },

  "/auth/gerenciamento_posicao": {
    title: "Posições",
    desc: "Gerenciar posições cadastradas.",
    keywords: ["posicao", "posição", "cargo", "funcionario"],
  },

  "/auth/gerenciamento_setor": {
    title: "Setores",
    desc: "Gerenciar setores da empresa.",
    keywords: ["setor", "setores", "departamento", "funcionario"],
  },

  "/auth/cadastro_ferias": {
    title: "Cadastro de Férias",
    desc: "Cadastrar férias de funcionários.",
    keywords: ["ferias", "férias", "cadastro", "descanso"],
  },

  "/auth/gerenciamento_ferias": {
    title: "Gerenciamento de Férias",
    desc: "Consultar e gerenciar férias.",
    keywords: ["ferias", "férias", "consulta", "gerenciamento"],
  },

  "/auth/cadastro_notebook": {
    title: "Cadastro de Notebook",
    desc: "Cadastrar notebooks.",
    keywords: ["notebook", "equipamento", "cadastro", "ti"],
  },

  "/auth/consulta_notebook": {
    title: "Consulta de Notebook",
    desc: "Consultar notebooks cadastrados.",
    keywords: ["notebook", "equipamento", "consulta", "ti"],
  },

  "/auth/monitor_alertas_meta": {
    title: "Monitor de Alertas de Meta",
    desc: "Resolver ocorrências abertas pelo monitor de metas.",
    keywords: ["monitor", "alerta", "meta", "grafana", "ocorrencia", "ocorrência", "suporte"],
  },

  "/auth/monitor_atendimento_blip": {
    title: "Monitor Atendimento Blip",
    desc: "Acompanhar atrasos de primeira resposta e espera nas filas do Blip.",
  },

  "/auth/contatos_nao_pertube": {
    title: "Contatos Não Perturbe",
    desc: "Consultar contatos cadastrados na lista de Não Perturbe do Blip.",
  },

  "/auth/solicitacao_patrocinio": {
    title: "Solicitação de Patrocínio",
    desc: "Preencha uma solicitação de apoio para um evento.",
    keywords: ["patrocínio", "participação", "subsídio", "marketing", "solicitação"],
  },

  "/auth/gerenciamento_patrocinio": {
    title: "Gerenciamento de Patrocínio",
    desc: "Consulte solicitações, histórico e anexos de patrocínio.",
    keywords: ["patrocínio", "participação", "subsídio", "marketing", "gerenciamento"],
  },

  "/auth/migracao_contrato": {
    title: "Migração de Contrato",
    desc: "Migrar contratos no sistema.",
    keywords: ["migracao", "migração", "contrato", "importacao", "importação"],
  },

  "/auth/ramais": {
    title: "Ramais",
    desc: "Consultar ramais internos.",
    keywords: ["telefone", "contato", "ramal", "setor", "lista telefonica", "lista telefônica"],
    badge: "rápido",
    pinned: true,
  },

  "/auth/rco": {
    title: "Custo de Operação de Portabilidade",
    desc: "Acesso à tela de custo de operação de portabilidade.",
    keywords: ["rco", "credito", "crédito", "simulacao", "simulação"],
  },

  "/auth/cadastro_recibo_financeiro": {
    title: "Cadastro Recibo Financeiro",
    desc: "Cadastrar recibos financeiros.",
    keywords: ["recibo", "financeiro", "cadastro", "pagamento"],
  },

  "/auth/consulta_recibo_financeiro": {
    title: "Recibos Financeiros",
    desc: "Consultar recibos financeiros.",
    keywords: ["recibo", "financeiro", "consulta", "pagamento"],
  },

  "/auth/relacao_faturamento": {
    title: "Relação de Faturamento",
    desc: "Acesso ao relatório de faturamento.",
    keywords: ["faturamento", "relatorio", "relatório", "mensal", "dados"],
  },

  "/auth/producao_meta_cooperativa_pa": {
    title: "Meta PA",
    desc: "Consultar consolidado e metas por PA.",
    keywords: ["producao", "produção", "meta", "pa", "relatorio", "relatório"],
  },

  "/auth/producao_meta_funcionario": {
    title: "Meta por Funcionário",
    desc: "Consultar consolidado e metas por Macro.",
    keywords: ["producao", "produção", "meta", "macro", "relatorio", "relatório"],
  },

  "/auth/resgate_capital": {
    title: "Resgate Parcial de Capital",
    desc: "Acesso ao formulário de resgate de capital.",
    keywords: ["resgate", "capital", "formulario", "financeiro"],
  },

  "/auth/termo_responsabilidade_uso": {
    title: "Termo de Responsabilidade TI",
    desc: "Acesso ao termo de responsabilidade de uso.",
    keywords: ["termo", "responsabilidade", "ti", "uso", "equipamento"],
  },

  "/auth/tabela_sisbr_ti": {
    title: "Tabela Sisbr TI",
    desc: "Consultar informações técnicas da tabela Sisbr TI.",
    keywords: ["sisbr", "ti", "tabela", "dados", "rede"],
  },

  "/auth/convenio_odontologico": {
    title: "Convênio Odontológico",
    desc: "Beneficiarios.",
    keywords: ["convenio", "convênios", "odonto", "gerenciamento", "odontologico"],
  },

  "/auth/planos_odontologicos": {
    title: "Planos Convênio Odontológico",
    desc: "Gestão dos planos, valores vigentes e histórico de reajustes.",
    keywords: ["plano", "reajuste", "odonto", "gerenciamento", "odontologico"],
  },

  "/auth/relatorio_convenio_odontologico": {
    title: "Relatório Convênio Odontológico",
    desc: "Emissão de relátorios.",
    keywords: ["convenio", "convênio", "relatorio", "emissao", "odontologico"],
  },

  "/auth/informe_rendimentos_odontologico": {
    title: "Informe de Rendimentos Odontológico",
    desc: "Emissão de informe de rendimentos.",
    keywords: ["informe", "rendimentos", "odontologico", "emissao", "rendimento"],
  },

  "/auth/excecoes_convenio": {
    title: "Exceções Convênio Odontológico",
    desc: "Casos que não são enviados ao CCS.",
    keywords: ["excecoes", "excecao", "odontologico", "convenio", "ccs", "faturamento"],
  },
};
