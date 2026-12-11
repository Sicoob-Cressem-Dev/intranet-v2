import {
  statusPatrocinio,
  tiposAnexoPatrocinio,
} from "./patrocinio.consulta.schema";
import { destinosPatrocinio } from "./patrocinio.parecer.rules";

const security = [{ cookieAuth: [] }];

const errosConsulta = {
  "400": { description: "Parâmetros inválidos." },
  "401": { description: "Sessão ausente ou expirada." },
  "403": { description: "Grupo ou identidade sem acesso ao módulo." },
  "429": { description: "Limite de requisições excedido." },
  "500": { description: "Erro interno ao consultar o Patrocínio." },
};

const id = {
  name: "id",
  in: "path",
  required: true,
  description: "Número da solicitação de patrocínio.",
  schema: { type: "integer", minimum: 1 },
};

const respostaMovimentacao = {
  ...errosConsulta,
  "200": {
    description: "Movimentação gravada com número, versão e andamento.",
  },
  "404": { description: "Solicitação indisponível para o perfil." },
  "409": {
    description:
      "A versão ou etapa da solicitação mudou. Atualize os detalhes.",
  },
  "503": {
    description: "Falha de armazenamento ou confirmação Oracle incerta.",
  },
};

const dentroDoEscopo =
  "A consulta usa o escopo da sessão. A mesma resposta é retornada quando o registro não existe ou fica fora desse escopo.";

const documentoCompleto = {
  type: ["string", "null"],
  pattern: "^(?:[0-9]{11}|[0-9A-Z]{14})$",
  description: "CPF ou CNPJ completo, sem pontuação.",
};

const listarPatrocinioOpenApi = {
  tags: ["Patrocínio"],
  summary: "Pesquisar solicitações de patrocínio",
  description:
    "Retorna os registros do perfil autenticado com CPF/CNPJ completo, a paginação e os totais por status. Os indicadores seguem a pesquisa geral e incluem todos os status.",
  security,
  parameters: [
    {
      name: "pesquisa",
      in: "query",
      description:
        "Número, nome, funcionário, cidade, status ou CPF/CNPJ completo.",
      schema: { type: "string", maxLength: 120 },
    },
    {
      name: "status",
      in: "query",
      schema: { type: "string", enum: ["", ...statusPatrocinio] },
    },
    {
      name: "page",
      in: "query",
      schema: { type: "integer", minimum: 1, default: 1 },
    },
    {
      name: "limit",
      in: "query",
      schema: { type: "integer", enum: [10, 20, 50, 100], default: 10 },
    },
  ],
  responses: {
    ...errosConsulta,
    "200": {
      description: "Página de solicitações acessíveis à sessão.",
      content: {
        "application/json": {
          example: {
            data: {
              podeExportar: true,
              podeBaixarCaderno: true,
              itens: [],
              page: 1,
              limit: 10,
              total: 0,
              indicadores: { total: 0, porStatus: [] },
            },
          },
        },
      },
    },
  },
};

const detalhePatrocinioOpenApiPaths = {
  "/v1/patrocinios/relatorios/caderno-conselho": {
    get: {
      tags: ["Patrocínio"],
      summary: "Baixar o Caderno de Propostas do Conselho",
      description:
        "Reúne todas as propostas pendentes do Conselho visíveis à sessão, com capa, sumário, separador, análise e anexos por proposta. Disponível exclusivamente para o perfil Conselho.",
      security,
      responses: {
        ...errosConsulta,
        "200": {
          description: "Caderno do Conselho em PDF, com numeração contínua.",
          content: {
            "application/pdf": { schema: { type: "string", format: "binary" } },
          },
        },
        "403": { description: "Sessão sem permissão para gerar o caderno." },
        "404": {
          description: "Nenhuma proposta pendente ou anexo indisponível.",
        },
        "413": {
          description:
            "Um anexo excede o limite individual ou o conjunto ultrapassa 200 MiB.",
        },
        "422": {
          description: "Um PDF anexado está vazio, danificado ou protegido.",
        },
        "503": { description: "Armazenamento indisponível." },
      },
    },
  },
  "/v1/patrocinios/relatorios/csv": {
    get: {
      tags: ["Patrocínio"],
      summary: "Exportar as solicitações filtradas em CSV",
      description:
        "Exporta os registros acessíveis ao funcionário ativo conforme a pesquisa e o status, com CPF/CNPJ completo. O arquivo usa UTF-8 com BOM e ponto e vírgula.",
      security,
      parameters: listarPatrocinioOpenApi.parameters.slice(0, 2),
      responses: {
        ...errosConsulta,
        "200": {
          description: "CSV com todas as linhas correspondentes aos filtros.",
          content: {
            "text/csv": { schema: { type: "string", format: "binary" } },
          },
        },
        "422": {
          description:
            "A pesquisa tem mais de 10.000 resultados. Refine os filtros.",
        },
      },
    },
  },
  "/v1/patrocinios/{id}/relatorios/{tipo}": {
    get: {
      tags: ["Patrocínio"],
      summary: "Baixar o PDF da análise ou o PDF completo",
      description: `${dentroDoEscopo} Os dois formatos estão disponíveis para quem pode consultar a solicitação. O relatório completo inclui Ofício, Painel SISBR e Declaração de Utilidade Pública quando disponíveis.`,
      security,
      parameters: [
        id,
        {
          name: "tipo",
          in: "path",
          required: true,
          schema: { type: "string", enum: ["analise", "completo"] },
        },
      ],
      responses: {
        ...errosConsulta,
        "200": {
          description: "PDF da solicitação para download.",
          content: {
            "application/pdf": { schema: { type: "string", format: "binary" } },
          },
        },
        "403": { description: "Sessão sem permissão para gerar o relatório." },
        "404": {
          description: "Solicitação ou arquivo indisponível para o perfil.",
        },
        "413": { description: "Um anexo excede o limite de leitura." },
        "422": {
          description: "Um PDF anexado está vazio, danificado ou protegido.",
        },
        "503": { description: "Armazenamento indisponível." },
      },
    },
  },
  "/v1/patrocinios/{id}": {
    get: {
      tags: ["Patrocínio"],
      summary: "Consultar detalhes e histórico do patrocínio",
      description: dentroDoEscopo,
      security,
      parameters: [id],
      responses: {
        ...errosConsulta,
        "200": {
          description:
            "Dados do evento, agenda, apoio, pagamento, pareceres, histórico, identificação dos anexos, versão e ações de parecer permitidas nesta etapa.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["data"],
                properties: {
                  data: {
                    type: "object",
                    required: ["versao", "acoes", "podeBaixarPdfCompleto"],
                    properties: {
                      versao: { type: "integer", minimum: 1 },
                      documentoCompleto,
                      pagamento: {
                        type: ["object", "null"],
                        properties: { documentoCompleto },
                      },
                      podeBaixarPdfCompleto: { type: "boolean" },
                      motivoCorrecao: { type: ["string", "null"] },
                      acoes: {
                        type: "object",
                        properties: {
                          etapa: {
                            type: ["string", "null"],
                            enum: [
                              "GERENCIA",
                              "MARKETING",
                              "DIRETORIA",
                              "CONSELHO",
                              null,
                            ],
                          },
                          encaminhar: { type: "boolean" },
                          aprovar: { type: "boolean" },
                          reprovar: { type: "boolean" },
                          editaEventoConselho: { type: "boolean" },
                          emCorrecao: { type: "boolean" },
                          corrigirCadastro: { type: "boolean" },
                          devolucoes: {
                            type: "array",
                            items: {
                              type: "string",
                              enum: [...destinosPatrocinio],
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        "404": { description: "Solicitação indisponível para o perfil." },
      },
    },
  },
  "/v1/patrocinios/{id}/anexos/{tipo}": {
    get: {
      tags: ["Patrocínio"],
      summary: "Baixar PDF de uma solicitação de patrocínio",
      description: dentroDoEscopo,
      security,
      parameters: [
        id,
        {
          name: "tipo",
          in: "path",
          required: true,
          schema: { type: "string", enum: [...tiposAnexoPatrocinio] },
        },
      ],
      responses: {
        ...errosConsulta,
        "200": {
          description: "Arquivo PDF para download.",
          content: {
            "application/pdf": { schema: { type: "string", format: "binary" } },
          },
        },
        "404": { description: "Solicitação ou PDF indisponível." },
        "413": { description: "Arquivo excede o limite de leitura." },
        "503": { description: "Compartilhamento SMB indisponível." },
      },
    },
  },
};

const generalAccess =
  "Requer autenticação e associação ao grupo GG_USERS_SUPORTE ou GG_INTRANET_FULL.";

export const patrocinioOpenApiPaths = {
  ...detalhePatrocinioOpenApiPaths,
  "/v1/patrocinios/{id}/devolucao": {
    post: {
      tags: ["Patrocínio"],
      summary: "Devolver solicitação para correção",
      security,
      parameters: [id],
      description:
        "O Conselho escolhe um dos destinos retornados no detalhe. A devolução limpa os pareceres da etapa de destino em diante e preserva os textos anteriores no histórico.",
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["versao", "destino", "motivo"],
              properties: {
                versao: { type: "integer", minimum: 1 },
                destino: { type: "string", enum: [...destinosPatrocinio] },
                motivo: {
                  type: "string",
                  minLength: 1,
                  maxLength: 1000,
                  description: "Motivo da devolução em até 1000 bytes UTF-8.",
                },
              },
            },
          },
        },
      },
      responses: respostaMovimentacao,
    },
  },
  "/v1/patrocinios/{id}/correcao": {
    get: {
      tags: ["Patrocínio"],
      summary: "Carregar formulário de correção",
      security,
      parameters: [id],
      description:
        "Retorna os campos do cadastro e os nomes dos anexos somente ao solicitante autenticado, na situação Correção Solicitante.",
      responses: {
        ...errosConsulta,
        "200": {
          description: "Dados para preencher o formulário de correção.",
        },
        "404": { description: "Solicitação indisponível para o perfil." },
      },
    },
    post: {
      tags: ["Patrocínio"],
      summary: "Corrigir e reenviar cadastro",
      security,
      parameters: [id],
      description:
        "O solicitante corrige o cadastro, preserva ou substitui os PDFs e reenvia para Gerência. A API valida a versão, grava a correção e registra o histórico na mesma transação.",
      requestBody: {
        required: true,
        content: {
          "multipart/form-data": {
            schema: {
              type: "object",
              required: ["dados"],
              properties: {
                dados: {
                  type: "string",
                  description:
                    "JSON serializado com versao, observacao da correção em até 1000 bytes UTF-8 e dados com os campos do cadastro original.",
                },
                oficio: { type: "string", format: "binary" },
                painelSisbr: { type: "string", format: "binary" },
                declaracaoUtilidadePublica: {
                  type: "string",
                  format: "binary",
                },
              },
            },
          },
        },
      },
      responses: {
        ...respostaMovimentacao,
        "413": { description: "PDF excede 100 MiB." },
        "415": { description: "Envie multipart/form-data." },
        "422": {
          description: "PDF inválido ou existente precisa ser substituído.",
        },
      },
    },
  },
  "/v1/patrocinios/{id}/parecer": {
    post: {
      tags: ["Patrocínio"],
      summary: "Registrar parecer ou decisão de patrocínio",
      description:
        "Usa o perfil da sessão e a etapa atual para encaminhar à próxima área ou gravar a decisão do Conselho. Aprovação exige Pendente Conselho. A reprovação pode ocorrer nas etapas abertas. Envie a versão obtida no detalhe. A origem deve corresponder à URL da Intranet.",
      security,
      parameters: [id],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["versao", "acao", "texto"],
              properties: {
                versao: { type: "integer", minimum: 1 },
                acao: {
                  type: "string",
                  enum: ["encaminhar", "aprovar", "reprovar"],
                },
                texto: {
                  type: "string",
                  minLength: 1,
                  maxLength: 700,
                  description:
                    "Limites em bytes UTF-8. Gerência 570, Marketing 500, Diretoria 285 e Conselho 700.",
                },
                responsavelEvento: {
                  type: "string",
                  maxLength: 190,
                  description:
                    "Obrigatório em pareceres da Gerência e Diretoria. Opcional em decisões da etapa do Conselho.",
                },
                sugestoesParticipantes: {
                  type: "string",
                  maxLength: 285,
                  description:
                    "Obrigatório em pareceres da Gerência e Diretoria. Opcional em decisões da etapa do Conselho.",
                },
                observacao: {
                  type: "string",
                  maxLength: 1000,
                  description:
                    "Obrigatória no reenvio de um parecer em correção. Até 1000 bytes UTF-8.",
                },
              },
            },
          },
        },
      },
      responses: {
        ...errosConsulta,
        "200": {
          description: "Parecer gravado com a nova versão e situação.",
          content: {
            "application/json": {
              example: {
                data: { id: 1, versao: 2, andamento: "Pendente Marketing" },
              },
            },
          },
        },
        "403": {
          description:
            "Perfil sem permissão para a ação na etapa atual ou origem inválida.",
        },
        "404": { description: "Solicitação indisponível para o perfil." },
        "409": { description: "A versão ou etapa da solicitação já mudou." },
        "503": {
          description:
            "Confirmação Oracle incerta. Consulte o detalhe antes de tentar novamente.",
        },
      },
    },
  },
  "/v1/patrocinios": {
    get: listarPatrocinioOpenApi,
    post: {
      tags: ["Patrocínio"],
      summary: "Cadastrar solicitação de patrocínio",
      description: `Grava os dados e o histórico no Oracle e salva os PDFs no SMB. O funcionário vem da sessão. Ofício e Painel SISBR são obrigatórios. Para entidades sem fins lucrativos, envie também a Declaração de Utilidade Pública. Cada PDF pode ter até 100 MiB. A origem deve corresponder à URL da Intranet. ${generalAccess}`,
      security: security,
      requestBody: {
        required: true,
        content: {
          "multipart/form-data": {
            schema: {
              type: "object",
              required: ["dados", "oficio", "painelSisbr"],
              properties: {
                dados: {
                  type: "string",
                  description:
                    "Objeto JSON serializado com os campos da solicitação. Use '0' ou '1' nas opções de Sim/Não, YYYY-MM-DD nas datas e HH:mm nos horários. O Conselho pode enviar registroInformal='on' e relatoInformal opcional de até 300 bytes para entrar em Pendente Conselho.",
                  example: JSON.stringify({
                    nomeFantasia: "Entidade Exemplo",
                    documento: "AB.123.456/0001-90",
                    cidade: "Jambeiro",
                    descricaoSolicitacao: "Apoio para evento comunitário.",
                    resumoEvento: "Encontro de cooperativismo.",
                    dias: [
                      { data: "2026-12-19", inicio: "09:00", fim: "12:00" },
                    ],
                    semFinsLucrativos: "0",
                    eventoAnterior: "0",
                    apoioFinanceiro: "0",
                    precisaInsumos: "0",
                    precisaMotorista: "0",
                    precisaFuncionarios: "0",
                    precisaAuditorio: "0",
                    contaCooperativa: "0",
                    vinculo: "Comunidade local",
                  }),
                },
                oficio: { type: "string", format: "binary" },
                painelSisbr: { type: "string", format: "binary" },
                declaracaoUtilidadePublica: {
                  type: "string",
                  format: "binary",
                },
              },
            },
          },
        },
      },
      responses: {
        ...errosConsulta,
        "200": {
          description: "Solicitação idêntica já cadastrada recentemente.",
        },
        "201": {
          description: "Solicitação cadastrada.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["data"],
                properties: {
                  data: {
                    type: "object",
                    required: ["id", "versao", "andamento"],
                    properties: {
                      id: { type: "integer", minimum: 1 },
                      versao: { type: "integer", minimum: 1 },
                      andamento: {
                        type: "string",
                        enum: [
                          "Pendente Gerencia",
                          "Pendente Diretoria",
                          "Pendente Conselho",
                        ],
                      },
                    },
                  },
                },
              },
            },
          },
        },
        "400": { description: "Dados inválidos ou PDF obrigatório ausente." },
        "409": {
          description: "Cadastro em andamento ou identificação ambígua.",
        },
        "413": { description: "PDF excede o limite de 100 MiB." },
        "415": {
          description:
            "Formato da requisição diferente de multipart/form-data.",
        },
        "422": { description: "Anexo inválido, ilegível ou protegido." },
        "503": {
          description:
            "Armazenamento indisponível ou confirmação Oracle incerta.",
        },
      },
    },
  },
  "/v1/patrocinios/opcoes": {
    get: {
      tags: ["Patrocínio"],
      summary: "Consultar opções da solicitação de patrocínio",
      description: `Lista os nomes das cidades disponíveis no cadastro e indica se a sessão pode registrar aprovação informal. ${generalAccess}`,
      security: security,
      responses: {
        "200": {
          description: "Opções do cadastro.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["data"],
                properties: {
                  data: {
                    type: "object",
                    required: ["cidades"],
                    properties: {
                      cidades: {
                        type: "array",
                        items: { type: "string" },
                      },
                      podeRegistrarInformal: { type: "boolean" },
                    },
                  },
                },
              },
            },
          },
        },
        ...errosConsulta,
      },
    },
  },
};
