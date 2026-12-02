export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "Intranet Cressem V2 API",
    version: "1.0.0",
    description: "Documentação da API modular da Intranet Cressem. O login corporativo via AD ainda está desabilitado enquanto não houver conexão LDAP protegida.",
  },
  servers: [
    {
      url: "http://localhost:3101",
    },
  ],
  tags: [
    {
      name: "Sistema",
      description: "Monitoramento da API",
    },
    {
      name: "Autenticação",
      description: "Sessão por cookie HTTP-only e JWT. Login real no AD ainda desabilitado.",
    },
    {
      name: "Ramais",
      description: "Consulta de ramais dos funcionários",
    },
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "access_token",
        description: "Cookie HTTP-only com JWT, emitido pelo login quando a autenticação corporativa estiver habilitada. Navegadores o enviam automaticamente; não é necessário informar o token manualmente.",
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
          grupos: { type: "array", items: { type: "string" } },
        },
      },
    },
  },
  paths: {
    "/health": {
      get: {
        tags: ["Sistema"],
        summary: "Verificar status da API",
        responses: {
          "200": {
            description: "API funcionando",
          },
        },
      },
    },

    "/v1/auth/login": {
      post: {
        tags: ["Autenticação"],
        summary: "Iniciar sessão",
        description: "Recebe credenciais corporativas e, quando o AD seguro estiver habilitado, cria a sessão por cookie HTTP-only. No ambiente atual, a autenticação real está desabilitada e credenciais válidas no formato são recusadas.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["username", "password"],
                properties: {
                  username: { type: "string", minLength: 1 },
                  password: { type: "string", minLength: 1, format: "password" },
                },
              },
            },
          },
        },
        responses: {
          "200": {
            description: "Autenticação realizada; o servidor define o cookie access_token.",
            headers: {
              "Set-Cookie": {
                description: "Cookie de sessão HTTP-only; expiração de 45 minutos.",
                schema: { type: "string" },
              },
            },
          },
          "400": { description: "Dados de login inválidos." },
          "401": { description: "Credenciais inválidas ou login indisponível no ambiente atual." },
          "500": { description: "Erro interno ao autenticar." },
        },
      },
    },

    "/v1/auth/me": {
      get: {
        tags: ["Autenticação"],
        summary: "Consultar usuário autenticado",
        description: "Retorna os dados da sessão autenticada a partir do cookie access_token.",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": {
            description: "Usuário autenticado.",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/AuthUser" },
              },
            },
          },
          "401": { description: "Cookie ausente, inválido ou expirado." },
        },
      },
    },

    "/v1/auth/logout": {
      post: {
        tags: ["Autenticação"],
        summary: "Encerrar sessão",
        description: "Limpa o cookie access_token no navegador. Não revoga antecipadamente um JWT já emitido.",
        security: [{ cookieAuth: [] }],
        responses: {
          "200": { description: "Cookie de sessão removido." },
          "401": { description: "Usuário não autenticado." },
        },
      },
    },

    "/v1/ramais": {
      get: {
        tags: ["Ramais"],
        summary: "Listar ramais",
        description:
          "Consulta funcionários ativos, permitindo filtros e ordenação. Requer autenticação e associação ao grupo GG_INTRANET_FULL.",
        security: [{ cookieAuth: [] }],

        parameters: [
          {
            name: "q",
            in: "query",
            schema: { type: "string" },
            description: "Busca geral por nome, departamento, e-mail, login ou ramal.",
          },
          {
            name: "nome",
            in: "query",
            schema: { type: "string" },
            description: "Filtrar pelo nome do funcionário.",
          },
          {
            name: "ramal",
            in: "query",
            schema: { type: "string" },
            description: "Filtrar pelo número do ramal.",
          },
          {
            name: "departamento",
            in: "query",
            schema: { type: "string" },
            description: "Filtrar pelo departamento.",
          },
          {
            name: "login",
            in: "query",
            schema: { type: "string" },
            description: "Filtrar pelo login.",
          },
          {
            name: "email",
            in: "query",
            schema: { type: "string" },
            description: "Filtrar pelo e-mail.",
          },
          {
            name: "sortBy",
            in: "query",
            schema: {
              type: "string",
              enum: ["nome", "ramal", "departamento"],
              default: "nome",
            },
            description: "Campo utilizado na ordenação.",
          },
          {
            name: "sortOrder",
            in: "query",
            schema: {
              type: "string",
              enum: ["asc", "desc"],
              default: "asc",
            },
            description: "Direção da ordenação.",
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
                        type: "object",
                        properties: {
                          ID: { type: "integer" },
                          RAMAL: { type: ["string", "null"] },
                          NOME: { type: "string" },
                          DEPARTAMENTO: { type: "string" },
                          EMAIL: { type: ["string", "null"] },
                          LOGIN: { type: ["string", "null"] },
                        },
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

          "401": {
            description: "Usuário não autenticado ou sessão expirada.",
          },

          "403": {
            description: "Usuário autenticado sem o grupo GG_INTRANET_FULL.",
          },

          "500": {
            description: "Erro interno ao consultar ramais.",
          },
        },
      },
    },
  },
};