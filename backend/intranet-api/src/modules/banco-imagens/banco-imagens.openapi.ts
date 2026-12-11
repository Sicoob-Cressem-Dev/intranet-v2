const base = "/v1/banco-imagens";

const security = [{ cookieAuth: [] }];

const operation = (summary: string, code = "200", id = false) => ({
  tags: ["Banco de Imagens"],
  summary,
  security,
  description:
    "Suporte ou Marketing. Gravações exigem BANCO_IMAGENS_WRITE_ENABLED=true.",
  ...(id
    ? {
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
      }
    : {}),
  responses: {
    [code]: { description: "Operação concluída" },
    "400": { description: "Dados inválidos" },
    "401": { description: "Não autenticado" },
    "403": { description: "Sem permissão ou gravação desabilitada" },
    "404": { description: "Imagem não encontrada" },
    "429": { description: "Limite excedido" },
  },
});
const body = {
  required: true,
  content: {
    "multipart/form-data": {
      schema: {
        type: "object",
        required: ["titulo", "idCategoria"],
        properties: {
          titulo: { type: "string" },
          idCategoria: { type: "integer" },
          descricao: { type: "string" },
          palavrasChave: { type: "string" },
          instrucoesUso: { type: "string" },
          stAtivo: { enum: ["S", "N"] },
          stDestaque: { enum: ["S", "N"] },
          dtInicio: { type: "string", format: "date" },
          dtFim: { type: "string", format: "date" },
          file: { type: "string", format: "binary" },
        },
      },
    },
  },
};
export const bancoImagensOpenApiPaths = {
  [base]: {
    get: {
      ...operation("Listar imagens"),
      parameters: [
        "busca",
        "idCategoria",
        "orientacao",
        "status",
        "destaque",
        "ordenacao",
        "pagina",
        "limite",
      ].map((name) => ({
        name,
        in: "query",
        schema: {
          type: ["idCategoria", "pagina", "limite"].includes(name)
            ? "integer"
            : "string",
        },
      })),
    },
    post: { ...operation("Cadastrar imagem", "201"), requestBody: body },
  },
  [`${base}/categorias`]: { get: operation("Listar categorias") },
  [`${base}/configuracao`]: { get: operation("Consultar modo de gravação") },
  [`${base}/{id}`]: {
    get: operation("Detalhar imagem", "200", true),
    put: { ...operation("Editar imagem", "200", true), requestBody: body },
    delete: operation("Excluir imagem e histórico", "204", true),
  },
  [`${base}/{id}/preview`]: {
    get: operation("Visualizar arquivo", "200", true),
  },
  [`${base}/{id}/download`]: { get: operation("Baixar arquivo", "200", true) },
  [`${base}/{id}/status`]: {
    patch: {
      ...operation("Alterar status", "200", true),
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["stAtivo"],
              properties: { stAtivo: { enum: ["S", "N"] } },
            },
          },
        },
      },
    },
  },
  [`${base}/{id}/destaque`]: {
    patch: {
      ...operation("Alterar destaque", "200", true),
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              required: ["stDestaque"],
              properties: { stDestaque: { enum: ["S", "N"] } },
            },
          },
        },
      },
    },
  },
};
