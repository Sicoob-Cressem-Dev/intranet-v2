<<<<<<< HEAD
import { bancoImagensOpenApiPaths } from "../modules/banco-imagens/banco-imagens.openapi";
=======
import { patrocinioOpenApiPaths } from "../modules/patrocinio/patrocinio.openapi";
>>>>>>> 9e7822ff5116bb619a33e650cd886026cd1e1447
import { reembolsoOpenApiPaths } from "../modules/reembolso/reembolso.openapi";

const cookieSecurity = [{ cookieAuth: [] }];

const generalAccess =
  "Requer autenticação e associação ao grupo GG_USERS_SUPORTE ou GG_INTRANET_FULL.";

const protectedErrors = {
  "401": {
    description: "Usuário não autenticado ou sessão expirada.",
  },
  "403": {
    description: "Usuário sem permissão de acesso.",
  },
  "429": {
    description: "Limite de requisições excedido.",
  },
  "500": {
    description: "Erro interno da aplicação.",
  },
};

export const openApiDocument = {
  openapi: "3.1.0",

  info: {
    title: "Intranet Cressem V2 API",
    version: "1.0.0",
    description:
      "API modular da Intranet Cressem V2, com autenticação corporativa via LDAPS, sessão JWT em cookie HTTP-only, autorização por grupos do Active Directory e integração com Oracle.",
  },

  servers: [
    {
      url: "/",
      description: "Servidor atual da API",
    },
  ],

  tags: [
    {
      name: "Sistema",
      description: "Monitoramento da API",
    },
    {
      name: "Autenticação",
      description: "Autenticação corporativa e gerenciamento de sessão",
    },
    {
      name: "Ramais",
      description: "Consulta de ramais dos funcionários",
    },
    {
      name: "Aniversariantes",
      description: "Consulta de aniversariantes do dia e do mês",
    },
    {
      name: "Dashboard",
      description: "Indicadores de utilização e acessos frequentes",
    },
    {
      name: "Reembolso",
      description:
        "Solicitações de reembolso, comprovantes e pareceres. Operações de gravação exigem a origem autorizada da Intranet, verificada pelo Origin ou Referer.",
    },
    {
      name: "Patrocínio",
      description: "Cadastro e gerenciamento de solicitações de patrocínio",
    },
  ],

  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "access_token",
        description:
          "Cookie HTTP-only contendo JWT, emitido após autenticação corporativa. O navegador envia o cookie automaticamente.",
      },
    },

    schemas: {
      AuthUser: {
        type: "object",
        properties: {
          username: { type: "string" },
          nome_completo: { type: "string" },
          department: { type: "string" },
          physicalDeliveryOfficeName: { type: "string" },
          email: { type: "string" },
          ramal: { type: "string" },
          grupos: {
            type: "array",
            items: { type: "string" },
          },
        },
      },

      Ramal: {
        type: "object",
        properties: {
          ID: { type: "integer" },
          RAMAL: {
            type: ["string", "number", "null"],
          },
          NOME: {
            type: ["string", "null"],
          },
          DEPARTAMENTO: {
            type: ["string", "null"],
          },
          EMAIL: {
            type: ["string", "null"],
          },
          LOGIN: {
            type: ["string", "null"],
          },
          EMAIL_STATUS: {
            type: "string",
            enum: ["invalid"],
            description:
              "Campo opcional que indica e-mail inválido.",
          },
        },
      },

      Aniversariante: {
        type: "object",
        properties: {
          NOME: { type: "string" },
          SETOR: { type: "string" },
          RAMAL: { type: "string" },
        },
      },

      AniversarianteMes: {
        allOf: [
          {
            $ref: "#/components/schemas/Aniversariante",
          },
          {
            type: "object",
            properties: {
              DIA: {
                type: "integer",
                minimum: 1,
                maximum: 31,
              },
              MES: {
                type: "integer",
                minimum: 1,
                maximum: 12,
              },
            },
          },
        ],
      },

      AcessoDiario: {
        type: "object",
        properties: {
          DIA: {
            type: "string",
            example: "SEG",
          },
          ACESSOS: {
            type: "integer",
            minimum: 0,
            description:
              "Quantidade de usuários autenticados distintos no dia.",
          },
        },
      },

      PaginaMaisAcessada: {
        type: "object",
        properties: {
          href: {
            type: "string",
            example: "/auth/ramais",
          },
          quantidadeAcessos: {
            type: "integer",
            minimum: 0,
          },
        },
      },

      RegistroAcesso: {
        type: "object",
        properties: {
          success: { type: "boolean" },
          registrado: { type: "boolean" },
          ignorado: { type: "boolean" },
        },
      },
    },
  },

  paths: {
    ...reembolsoOpenApiPaths,
    ...bancoImagensOpenApiPaths,
    ...patrocinioOpenApiPaths,
    "/health": {
      get: {
        tags: ["Sistema"],
        summary: "Verificar status da API",

        responses: {
          "200": {
            description: "API funcionando.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    status: {
                      type: "string",
                      example: "ok",
                    },
                    application: {
                      type: "string",
                      example: "Intranet Cressem V2",
                    },
                  },
                },
              },
            },
          },
        },
      },
    },

    "/v1/auth/login": {
      post: {
        tags: ["Autenticação"],
        summary: "Iniciar sessão",
        description:
          "Valida as credenciais corporativas no Active Directory via LDAPS e cria uma sessão JWT em cookie HTTP-only com duração de 45 minutos.",

        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["username", "password"],
                properties: {
                  username: {
                    type: "string",
                    minLength: 1,
                  },
                  password: {
                    type: "string",
                    minLength: 1,
                    format: "password",
                  },
                },
              },
            },
          },
        },

        responses: {
          "200": {
            description: "Autenticação realizada com sucesso.",
            headers: {
              "Set-Cookie": {
                description:
                  "Cookie HTTP-only de sessão com duração de 45 minutos.",
                schema: { type: "string" },
              },
            },
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AuthUser",
                },
              },
            },
          },

          "400": {
            description: "Dados de login inválidos.",
          },

          "401": {
            description: "Credenciais inválidas.",
          },

          "403": {
            description: "Origem da requisição não autorizada.",
          },

          "429": {
            description: "Limite de requisições excedido.",
          },

          "500": {
            description: "Falha interna na autenticação.",
          },
        },
      },
    },

    "/v1/auth/me": {
      get: {
        tags: ["Autenticação"],
        summary: "Consultar usuário autenticado",
        description:
          "Retorna os dados da sessão autenticada. Quando habilitado, registra a atividade diária do usuário para o Dashboard.",

        security: cookieSecurity,

        responses: {
          "200": {
            description: "Usuário autenticado.",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/AuthUser",
                },
              },
            },
          },

          "401": {
            description: "Cookie ausente, inválido ou expirado.",
          },

          "429": {
            description: "Limite de requisições excedido.",
          },

          "500": {
            description: "Erro interno da aplicação.",
          },
        },
      },
    },

    "/v1/auth/logout": {
      post: {
        tags: ["Autenticação"],
        summary: "Encerrar sessão",
        description:
          "Remove o cookie access_token do navegador. Não revoga antecipadamente um JWT já emitido.",

        security: cookieSecurity,

        responses: {
          "200": {
            description: "Sessão encerrada.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: {
                      type: "string",
                    },
                  },
                },
              },
            },
          },

          ...protectedErrors,
        },
      },
    },

    "/v1/ramais": {
      get: {
        tags: ["Ramais"],
        summary: "Listar ramais",
        description:
          `Consulta funcionários ativos, permitindo filtros e ordenação. ${generalAccess}`,

        security: cookieSecurity,

        parameters: [
          {
            name: "q",
            in: "query",
            schema: { type: "string" },
            description:
              "Busca geral por nome, departamento, e-mail, login ou ramal.",
          },
          {
            name: "nome",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "ramal",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "departamento",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "login",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "email",
            in: "query",
            schema: { type: "string" },
          },
          {
            name: "sortBy",
            in: "query",
            schema: {
              type: "string",
              enum: ["nome", "ramal", "departamento"],
              default: "nome",
            },
          },
          {
            name: "sortOrder",
            in: "query",
            schema: {
              type: "string",
              enum: ["asc", "desc"],
              default: "asc",
            },
          },
        ],

        responses: {
          "200": {
            description: "Ramais consultados com sucesso.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    data: {
                      type: "array",
                      items: {
                        $ref: "#/components/schemas/Ramal",
                      },
                    },
                  },
                },
              },
            },
          },

          "400": {
            description: "Parâmetros de consulta inválidos.",
          },

          ...protectedErrors,
        },
      },
    },

    "/v1/aniversariantes/hoje": {
      get: {
        tags: ["Aniversariantes"],
        summary: "Listar aniversariantes do dia",
        description:
          `Consulta os funcionários ativos que fazem aniversário na data atual do banco Oracle. ${generalAccess}`,

        security: cookieSecurity,

        responses: {
          "200": {
            description: "Consulta realizada com sucesso.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    total: {
                      type: "integer",
                      minimum: 0,
                    },
                    data: {
                      type: "array",
                      items: {
                        $ref:
                          "#/components/schemas/Aniversariante",
                      },
                    },
                  },
                },
              },
            },
          },

          ...protectedErrors,
        },
      },
    },

    "/v1/aniversariantes": {
      get: {
        tags: ["Aniversariantes"],
        summary: "Listar aniversariantes do mês",
        description:
          `Consulta os aniversariantes do mês informado, ordenados pelo dia e nome. ${generalAccess}`,

        security: cookieSecurity,

        parameters: [
          {
            name: "mes",
            in: "query",
            required: true,
            description: "Mês entre 1 e 12.",
            schema: {
              type: "string",
              pattern: "^(0?[1-9]|1[0-2])$",
              example: "12",
            },
          },
        ],

        responses: {
          "200": {
            description: "Consulta realizada com sucesso.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    total: {
                      type: "integer",
                      minimum: 0,
                    },
                    data: {
                      type: "array",
                      items: {
                        $ref:
                          "#/components/schemas/AniversarianteMes",
                      },
                    },
                  },
                },
              },
            },
          },

          "400": {
            description: "Mês ausente ou inválido.",
          },

          ...protectedErrors,
        },
      },
    },

    "/v1/dashboard/acessos": {
      get: {
        tags: ["Dashboard"],
        summary: "Consultar acessos dos últimos sete dias",
        description:
          `Retorna a quantidade de usuários autenticados distintos por dia, considerando os registros das rotas /v1/me e /v1/auth/me. Dias sem registros são retornados com zero. ${generalAccess}`,

        security: cookieSecurity,

        responses: {
          "200": {
            description: "Indicadores consultados com sucesso.",
            content: {
              "application/json": {
                schema: {
                  type: "array",
                  items: {
                    $ref: "#/components/schemas/AcessoDiario",
                  },
                },
              },
            },
          },

          ...protectedErrors,
        },
      },
    },

    "/v1/dashboard/paginas/mais-acessadas": {
      get: {
        tags: ["Dashboard"],
        summary: "Consultar páginas mais acessadas",
        description:
          `Retorna as páginas mais utilizadas pelo usuário autenticado nos últimos 90 dias, respeitando as rotas disponíveis e suas permissões. ${generalAccess}`,

        security: cookieSecurity,

        parameters: [
          {
            name: "limit",
            in: "query",
            required: false,
            description: "Quantidade máxima de páginas retornadas.",
            schema: {
              type: "integer",
              minimum: 1,
              maximum: 12,
              default: 6,
            },
          },
        ],

        responses: {
          "200": {
            description: "Páginas consultadas com sucesso.",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean" },
                    data: {
                      type: "array",
                      items: {
                        $ref:
                          "#/components/schemas/PaginaMaisAcessada",
                      },
                    },
                  },
                },
              },
            },
          },

          "400": {
            description: "Limite inválido.",
          },

          ...protectedErrors,
        },
      },
    },

    "/v1/dashboard/paginas/acesso": {
      post: {
        tags: ["Dashboard"],
        summary: "Registrar acesso a uma página",
        description:
          `Registra o acesso de um usuário autenticado a uma página autorizada. Aplica intervalo de cinco minutos entre registros da mesma página. A gravação depende da configuração ACCESS_LOG_ENABLED. ${generalAccess}`,

        security: cookieSecurity,

        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["pagina"],
                properties: {
                  pagina: {
                    type: "string",
                    maxLength: 500,
                    example: "/auth/ramais",
                  },
                },
              },
            },
          },
        },

        responses: {
          "200": {
            description:
              "Registro ignorado por duplicidade ou gravação desabilitada.",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RegistroAcesso",
                },
              },
            },
          },

          "201": {
            description: "Acesso registrado com sucesso.",
            content: {
              "application/json": {
                schema: {
                  $ref: "#/components/schemas/RegistroAcesso",
                },
              },
            },
          },

          "204": {
            description:
              "Acesso à Home ignorado intencionalmente.",
          },

          "400": {
            description: "Página inválida.",
          },

          ...protectedErrors,
        },
      },
    },
  },
};
