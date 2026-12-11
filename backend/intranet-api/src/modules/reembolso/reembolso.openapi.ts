import {
  limiteParecerReembolso,
  limitesConsultaReembolso,
} from "./reembolso.schema";
import { REEMBOLSO_RULES } from "./reembolso.rules";

const respostasComuns = {
  "400": { description: "Dados, CPF ou identificadores inválidos." },
  "401": { description: "Sessão ausente ou expirada." },
  "429": { description: "Limite de requisições excedido." },
  "500": { description: "Erro interno da API." },
};

const acessoCadastro =
  "Requer sessão nos grupos GG_USERS_SUPORTE ou GG_INTRANET_FULL.";

const cadastroAmbiguo = {
  description:
    "Mais de um cadastro Oracle corresponde ao funcionário consultado.",
};

const cpfBeneficiario = {
  name: "cpf",
  in: "path",
  required: true,
  description: "CPF válido do beneficiário, com ou sem máscara.",
  schema: {
    type: "string",
    pattern: "^(?:[0-9]{11}|[0-9]{3}\\.[0-9]{3}\\.[0-9]{3}-[0-9]{2})$",
  },
};

const exemploSolicitacao = {
  cpfFuncionario: "52998224725",
  dataIda: "2026-01-02",
  dataVolta: "2026-01-03",
  justificativa: "Visita de trabalho",
  cidade: "Cidade cadastrada",
  contaCorrente: "12345-6",
};

const security = [{ cookieAuth: [] }];

const identificador = (name: string) => ({
  name,
  in: "path",
  required: true,
  schema: { type: "integer", minimum: 1, maximum: Number.MAX_SAFE_INTEGER },
});

function conteudoJsonComDados(properties: Record<string, object>) {
  return {
    "application/json": {
      schema: {
        type: "object",
        required: ["data"],
        properties: {
          data: {
            type: "object",
            required: Object.keys(properties),
            properties,
          },
        },
      },
    },
  };
}

const dadosReembolsoSalvo = {
  id: { type: "integer" },
  status: { type: "string", const: "Pendente Financeiro" },
  total: { type: "number" },
};

const textoOpcional = { type: ["string", "null"] };

const dataOpcional = { ...textoOpcional, format: "date" };

const camposResumo = {
  id: { type: "integer" },
  nome: textoOpcional,
  cpfFinal: {
    ...textoOpcional,
    pattern: "^[0-9]{4}$",
    description: "Quatro últimos dígitos do CPF, mantidos por compatibilidade.",
  },
  cpfCompleto: {
    ...textoOpcional,
    pattern: "^[0-9]{11}$",
    description:
      "CPF do beneficiário da solicitação visível à sessão. Retorna 11 dígitos sem pontuação, preservando zeros à esquerda, ou null quando não há um CPF de 11 dígitos no registro.",
  },
  cidade: textoOpcional,
  dataAbertura: dataOpcional,
  dataIda: dataOpcional,
  dataVolta: dataOpcional,
  status: textoOpcional,
  concluido: { type: "boolean" },
};

const camposDespesa = {
  id: { type: "integer" },
  tipo: textoOpcional,
  descricao: textoOpcional,
  valor: { type: "number" },
  temComprovante: { type: "boolean" },
};

const parecerPorEtapa = {
  type: "object",
  properties: {
    financeiro: textoOpcional,
    gerencia: textoOpcional,
    gerenciaSuperior: textoOpcional,
    diretoria: textoOpcional,
  },
};

const camposDetalhe = {
  ...camposResumo,
  autor: textoOpcional,
  justificativa: textoOpcional,
  dataConclusao: dataOpcional,
  dadosBancarios: {
    type: ["object", "null"],
    properties: {
      banco: textoOpcional,
      agencia: textoOpcional,
      conta: textoOpcional,
    },
  },
  pareceres: parecerPorEtapa,
  responsaveisParecer: parecerPorEtapa,
  despesas: {
    type: "array",
    items: { type: "object", properties: camposDespesa },
  },
  total: { type: "number" },
};

const camposOpcoes = {
  cidades: { type: "array", items: { type: "string" } },
  tiposDespesa: { type: "array", items: { type: "string" } },
  valorKm: { type: "number" },
  banco: { type: "string" },
  agencia: { type: "string" },
  maxComprovanteBytes: { type: "integer" },
  maxDespesas: { type: "integer" },
};

const camposFuncionario = {
  id: { type: "integer" },
  nome: { type: "string" },
  cpf: { type: "string", pattern: "^[0-9]{11}$" },
  contaCorrente: {
    type: ["string", "null"],
    description:
      "Disponível para o titular e o Financeiro. Retorna null para terceiros sem acesso e texto vazio quando a conta não está cadastrada.",
  },
};

const versaoFluxo = { type: "string", pattern: "^[0-9]{1,20}$" };

const versaoEdicao = { type: "string", pattern: "^[a-f0-9]{64}$" };

const acaoParecer = {
  type: "string",
  enum: ["aprovar", "devolver", "reprovar"],
};

export const reembolsoOpenApiPaths = {
  "/v1/reembolsos/opcoes": {
    get: {
      tags: ["Reembolso"],
      summary: "Cidades, tipos de despesa e parâmetros do cadastro",
      description: acessoCadastro,
      security,
      responses: {
        "200": {
          description:
            "Opções, limites e dados do próprio solicitante para preencher o formulário.",
          content: conteudoJsonComDados({
            ...camposOpcoes,
            solicitante: {
              type: ["object", "null"],
              description:
                "Nome, CPF e conta corrente do funcionário ativo identificado pelo login da sessão. Para cadastros sem login, usa o e-mail corporativo da sessão quando o cadastro é único e o nome confere.",
              required: ["nome", "cpf", "contaCorrente"],
              properties: {
                nome: camposFuncionario.nome,
                cpf: camposFuncionario.cpf,
                contaCorrente: {
                  type: "string",
                  description: "Texto vazio quando não há conta cadastrada.",
                },
              },
            },
          }),
        },
        "401": respostasComuns["401"],
        "403": { description: "Grupo sem acesso ao cadastro." },
        "429": respostasComuns["429"],
        "500": respostasComuns["500"],
      },
    },
  },
  "/v1/reembolsos/funcionarios/cpf/{cpf}": {
    get: {
      tags: ["Reembolso"],
      summary: "Buscar funcionário beneficiário ativo",
      description: acessoCadastro,
      security,
      parameters: [cpfBeneficiario],
      responses: {
        "200": {
          description: "Dados do beneficiário ativo para o cadastro.",
          content: conteudoJsonComDados(camposFuncionario),
        },
        ...respostasComuns,
        "403": { description: "Grupo sem acesso ao cadastro." },
        "404": { description: "Funcionário ativo não encontrado." },
        "409": cadastroAmbiguo,
      },
    },
  },
  "/v1/reembolsos": {
    get: {
      tags: ["Reembolso"],
      summary: "Listar solicitações de reembolso",
      description:
        "Lista apenas solicitações visíveis à sessão. Financeiro e Suporte têm consulta geral. A Secretaria da Diretoria possui visibilidade adicional quando configurada. O total da página respeita os filtros; os indicadores incluem todas as solicitações autorizadas.",
      security,
      parameters: [
        {
          name: "pesquisa",
          in: "query",
          schema: { type: "string", maxLength: 120 },
          description: "Busca por nome, CPF, cidade ou status.",
        },
        {
          name: "cpf",
          in: "query",
          schema: { type: "string", maxLength: 14 },
          description: "CPF exato, com ou sem máscara.",
        },
        {
          name: "cidade",
          in: "query",
          schema: { type: "string", maxLength: 150 },
          description: "Busca parcial pela cidade.",
        },
        {
          name: "status",
          in: "query",
          schema: { type: "string", maxLength: 60 },
          description: "Andamento exato, sem distinção de maiúsculas.",
        },
        {
          name: "page",
          in: "query",
          schema: {
            type: "integer",
            minimum: 1,
            maximum: limitesConsultaReembolso.page,
            default: 1,
          },
        },
        {
          name: "limit",
          in: "query",
          schema: {
            type: "integer",
            minimum: 1,
            maximum: limitesConsultaReembolso.limit,
            default: 10,
          },
        },
      ],
      responses: {
        "200": {
          description:
            "Página de solicitações com CPF do beneficiário e indicadores do conjunto autorizado.",
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["data"],
                properties: {
                  data: {
                    type: "object",
                    required: [
                      "items",
                      "page",
                      "limit",
                      "total",
                      "totalPages",
                      "indicadores",
                    ],
                    properties: {
                      items: {
                        type: "array",
                        items: {
                          type: "object",
                          properties: camposResumo,
                        },
                      },
                      page: { type: "integer", minimum: 1 },
                      limit: { type: "integer", minimum: 1 },
                      total: {
                        type: "integer",
                        minimum: 0,
                        description:
                          "Total de solicitações autorizadas que correspondem aos filtros.",
                      },
                      totalPages: {
                        type: "integer",
                        minimum: 1,
                        description:
                          "Uma página quando a consulta não retorna registros.",
                      },
                      indicadores: {
                        type: "object",
                        properties: {
                          total: { type: "integer", minimum: 0 },
                          porStatus: {
                            type: "array",
                            items: {
                              type: "object",
                              properties: {
                                status: { type: ["string", "null"] },
                                quantidade: { type: "integer", minimum: 0 },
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
        },
        ...respostasComuns,
        "400": {
          description: "Filtros inválidos ou parâmetros desconhecidos.",
        },
        "409": {
          description: "Cadastro Oracle ambíguo para o login autenticado.",
        },
      },
    },
    post: {
      tags: ["Reembolso"],
      summary: "Cadastrar solicitação e despesas em uma transação",
      security,
      description: `${acessoCadastro} A origem da requisição deve ser autorizada. O autor vem da sessão e pode indicar outro funcionário ativo como beneficiário. Na busca de beneficiário, a conta cadastrada é visível apenas ao titular e ao Financeiro. Nome do beneficiário, banco, agência e status vêm do servidor. Os comprovantes seguem a ordem das despesas. O backend recalcula KMS.`,
      requestBody: {
        required: true,
        content: {
          "multipart/form-data": {
            schema: {
              type: "object",
              required: ["solicitacao", "comprovantes"],
              properties: {
                solicitacao: {
                  type: "string",
                  description:
                    "JSON com cpfFuncionario, dataIda/dataVolta (YYYY-MM-DD, não futuras e ordenadas), justificativa (até 400 caracteres), cidade, contaCorrente e despesas (1–20). Cada despesa contém tipo, descricao e valor (não KMS) ou quilometros (KMS), positivos e com até duas casas decimais. Campos de autor, banco, agência e status não são aceitos.",
                  example: JSON.stringify({
                    ...exemploSolicitacao,
                    despesas: [
                      {
                        tipo: "KMS",
                        descricao: "Deslocamento",
                        quilometros: 10,
                      },
                    ],
                  }),
                },
                comprovantes: {
                  type: "array",
                  minItems: 1,
                  maxItems: REEMBOLSO_RULES.maxDespesas,
                  items: { type: "string", format: "binary" },
                  description:
                    "Um PDF por despesa, até 5 MB por arquivo, com assinatura PDF no início do conteúdo.",
                },
              },
            },
          },
        },
      },
      responses: {
        "201": {
          description: "Solicitação e despesas cadastradas.",
          content: conteudoJsonComDados({
            ...dadosReembolsoSalvo,
            despesas: {
              type: "array",
              items: {
                type: "object",
                required: ["id", "nomeComprovante"],
                properties: {
                  id: { type: "integer" },
                  nomeComprovante: { type: "string" },
                },
              },
            },
          }),
        },
        ...respostasComuns,
        "403": { description: "Grupo sem acesso ou origem inválida." },
        "404": { description: "Funcionário ativo não encontrado." },
        "409": cadastroAmbiguo,
        "413": { description: "Arquivo acima de 5 MB." },
        "415": {
          description:
            "Formato da requisição ou conteúdo do comprovante inválido.",
        },
        "503": {
          description:
            "Armazenamento dos comprovantes indisponível ou cadastro concorrente em andamento.",
        },
      },
    },
  },
  "/v1/reembolsos/{id}": {
    get: {
      tags: ["Reembolso"],
      summary: "Consultar os detalhes de uma solicitação de reembolso",
      description:
        "Aplica a visibilidade da listagem ao ID informado. Os dados bancários são restritos ao Financeiro, ao autor identificado pelo login ou ao beneficiário identificado pelo ID no cadastro. Os comprovantes são representados por um indicador de presença, sem expor nomes nem caminhos.",
      security,
      parameters: [identificador("id")],
      responses: {
        "200": {
          description:
            "Detalhe com CPF do beneficiário, despesas, pareceres e ações autorizadas. Os campos decisao, conclusao e dataConclusao são nulos quando indisponíveis. Resposta sem cache.",
          content: conteudoJsonComDados({
            ...camposDetalhe,
            podeEditar: { type: "boolean" },
            podeImprimir: { type: "boolean" },
            decisao: {
              type: ["object", "null"],
              properties: {
                etapa: {
                  type: "string",
                  enum: Object.keys(parecerPorEtapa.properties),
                },
                acoes: { type: "array", items: acaoParecer },
                versao: versaoFluxo,
                limiteParecer: { type: "integer" },
              },
            },
            conclusao: {
              type: ["object", "null"],
              properties: { versao: versaoFluxo },
            },
          }),
        },
        ...respostasComuns,
        "404": {
          description: "Solicitação inexistente ou fora do escopo da sessão.",
        },
        "409": {
          description: "Cadastro Oracle ambíguo para o login autenticado.",
        },
      },
    },
  },
  "/v1/reembolsos/{id}/impressao": {
    get: {
      tags: ["Reembolso"],
      summary: "Consultar os dados do relatório para impressão",
      description:
        "Retorna JSON ao Financeiro. A Intranet monta o relatório e permite salvar em PDF pelo navegador.",
      security,
      parameters: [identificador("id")],
      responses: {
        "200": {
          description:
            "Dados da solicitação aprovada para impressão. Resposta sem cache.",
          content: conteudoJsonComDados(camposDetalhe),
        },
        ...respostasComuns,
        "403": { description: "A sessão não pertence ao Financeiro." },
        "404": {
          description: "Solicitação inexistente ou fora do andamento Aprovado.",
        },
      },
    },
  },
  "/v1/reembolsos/{id}/decisao": {
    post: {
      tags: ["Reembolso"],
      summary: "Registrar parecer e decisão na etapa atual",
      description:
        "O Financeiro pode validar ou devolver solicitações que não abriu. Gerência, Gerência Superior e Diretoria podem aprovar ou reprovar quando são a etapa atual e estão vinculadas à solicitação. O responsável e o próximo andamento são determinados pelo servidor.",
      security,
      parameters: [identificador("id")],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["acao", "parecer", "versao"],
              properties: {
                acao: acaoParecer,
                parecer: {
                  type: "string",
                  minLength: 1,
                  maxLength: limiteParecerReembolso,
                },
                versao: {
                  ...versaoFluxo,
                  description: "Versão recebida no detalhe da solicitação.",
                },
              },
            },
            example: {
              acao: "devolver",
              parecer: "Atualize o comprovante da despesa.",
              versao: "123456789",
            },
          },
        },
      },
      responses: {
        "200": {
          description: "Identificador e andamento após o registro da decisão.",
          content: conteudoJsonComDados({
            id: { type: "integer" },
            status: { type: "string" },
          }),
        },
        ...respostasComuns,
        "400": {
          description: "Identificador, ação, parecer ou versão inválidos.",
        },
        "403": {
          description:
            "Sessão sem permissão para decidir nesta etapa ou origem inválida.",
        },
        "404": {
          description: "Solicitação inexistente ou fora do escopo da sessão.",
        },
        "409": {
          description:
            "Versão desatualizada, etapa encerrada, hierarquia indisponível ou cadastro Oracle ambíguo.",
        },
        "415": { description: "A decisão deve ser enviada em JSON." },
        "503": { description: "Operação concorrente em andamento." },
      },
    },
  },
  "/v1/reembolsos/{id}/concluir": {
    put: {
      tags: ["Reembolso"],
      summary: "Registrar a conclusão financeira de uma solicitação aprovada",
      description:
        "Exige grupo do Financeiro e uma sessão diferente da que abriu a solicitação. O servidor registra o indicador e a data de conclusão, mantendo o andamento Aprovado.",
      security,
      parameters: [identificador("id")],
      requestBody: {
        required: true,
        content: {
          "application/json": {
            schema: {
              type: "object",
              additionalProperties: false,
              required: ["versao"],
              properties: {
                versao: {
                  ...versaoFluxo,
                  description: "Versão recebida no campo conclusao do detalhe.",
                },
              },
            },
            example: { versao: "123456789" },
          },
        },
      },
      responses: {
        "200": {
          description: "Conclusão financeira registrada.",
          content: conteudoJsonComDados({
            id: { type: "integer" },
            concluido: { type: "boolean", const: true },
          }),
        },
        ...respostasComuns,
        "400": { description: "Identificador ou versão inválidos." },
        "403": {
          description:
            "Grupo, usuário de abertura ou origem sem permissão para concluir.",
        },
        "404": { description: "Solicitação inexistente." },
        "409": {
          description:
            "Solicitação já concluída, fora da etapa aprovada ou com versão desatualizada.",
        },
        "415": { description: "A conclusão deve ser enviada em JSON." },
        "503": { description: "Operação concorrente em andamento." },
      },
    },
  },
  "/v1/reembolsos/{id}/edicao": {
    get: {
      tags: ["Reembolso"],
      summary: "Carregar uma solicitação devolvida para correção",
      description:
        "Disponível ao beneficiário ou à Secretaria da Diretoria no seu escopo.",
      security,
      parameters: [identificador("id")],
      responses: {
        "200": {
          description: "Dados editáveis, opções e versão usada no reenvio.",
          content: conteudoJsonComDados({
            id: { type: "integer" },
            versao: versaoEdicao,
            beneficiario: {
              type: "object",
              properties: {
                id: { type: ["integer", "null"] },
                nome: { type: "string" },
                cpf: { type: "string" },
              },
            },
            dados: {
              type: "object",
              properties: {
                dataIda: { type: "string" },
                dataVolta: { type: "string" },
                cidade: { type: "string" },
                justificativa: { type: "string" },
                contaCorrente: { type: "string" },
              },
            },
            opcoes: { type: "object", properties: camposOpcoes },
            parecerFinanceiro: textoOpcional,
            despesas: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  ...camposDespesa,
                  tipo: { type: "string" },
                  descricao: { type: "string" },
                },
              },
            },
          }),
        },
        ...respostasComuns,
        "404": {
          description: "Solicitação indisponível para edição pela sessão.",
        },
        "409": cadastroAmbiguo,
      },
    },
    put: {
      tags: ["Reembolso"],
      summary: "Corrigir e reenviar uma solicitação devolvida",
      description:
        "Restrito ao beneficiário identificado ou à Secretaria da Diretoria dentro do seu escopo. O servidor retorna a solicitação para Pendente Financeiro e limpa o parecer financeiro anterior.",
      security,
      parameters: [identificador("id")],
      requestBody: {
        required: true,
        content: {
          "multipart/form-data": {
            schema: {
              type: "object",
              required: ["solicitacao"],
              properties: {
                solicitacao: {
                  type: "string",
                  description:
                    "JSON com a versao de 64 caracteres hexadecimais recebida em GET /edicao, cpfFuncionario, dataIda, dataVolta, cidade, justificativa, contaCorrente e de 1 a 20 despesas. Cada despesa contém id quando já cadastrada, dados quando alterada e novoComprovante (booleano). Uma nova despesa exige dados e PDF.",
                  example: JSON.stringify({
                    ...exemploSolicitacao,
                    versao: "a".repeat(64),
                    despesas: [{ id: 1, novoComprovante: false }],
                  }),
                },
                comprovantes: {
                  type: "array",
                  maxItems: REEMBOLSO_RULES.maxDespesas,
                  items: { type: "string", format: "binary" },
                  description:
                    "PDFs de até 5 MB na ordem dos itens com novoComprovante=true. O campo pode ser omitido quando todos os comprovantes forem mantidos.",
                },
              },
            },
          },
        },
      },
      responses: {
        "200": {
          description: "Solicitação reenviada com total recalculado.",
          content: conteudoJsonComDados(dadosReembolsoSalvo),
        },
        ...respostasComuns,
        "403": {
          description:
            "Origem inválida ou novo beneficiário fora do escopo da Secretaria.",
        },
        "404": {
          description:
            "Solicitação indisponível para edição ou beneficiário não localizado.",
        },
        "409": {
          description:
            "Os dados da solicitação mudaram desde a abertura da edição ou o cadastro do funcionário é ambíguo.",
        },
        "413": { description: "Comprovante acima de 5 MB." },
        "415": { description: "Formato da requisição ou do arquivo inválido." },
        "503": {
          description:
            "Armazenamento dos comprovantes indisponível ou operação concorrente em andamento.",
        },
      },
    },
  },
  "/v1/reembolsos/{id}/edicao/funcionarios/cpf/{cpf}": {
    get: {
      tags: ["Reembolso"],
      summary: "Buscar beneficiário para uma correção autorizada",
      security,
      parameters: [identificador("id"), cpfBeneficiario],
      responses: {
        "200": {
          description: "Dados do beneficiário ativo para a correção.",
          content: conteudoJsonComDados(camposFuncionario),
        },
        ...respostasComuns,
        "403": {
          description:
            "Beneficiário fora do escopo da Secretaria da Diretoria.",
        },
        "404": {
          description:
            "Solicitação indisponível para edição ou beneficiário não localizado.",
        },
        "409": cadastroAmbiguo,
      },
    },
  },
  "/v1/reembolsos/{id}/comprovantes/{despesaId}": {
    get: {
      tags: ["Reembolso"],
      summary:
        "Baixar o PDF de uma despesa em uma solicitação visível à sessão",
      security,
      parameters: ["id", "despesaId"].map(identificador),
      responses: {
        "200": {
          description:
            "PDF privado como anexo, sem cache. A despesa deve pertencer à solicitação e o arquivo deve estar em armazenamento autorizado.",
          content: {
            "application/pdf": { schema: { type: "string", format: "binary" } },
          },
          headers: {
            "Content-Disposition": {
              description: "Nome do PDF e indicação para baixar como anexo.",
              schema: { type: "string" },
            },
            "Cache-Control": {
              schema: { type: "string", const: "private, no-store" },
            },
          },
        },
        ...respostasComuns,
        "404": { description: "PDF indisponível ou fora do escopo da sessão." },
        "409": {
          description: "Cadastro Oracle ambíguo para o login autenticado.",
        },
        "413": { description: "PDF legado acima do limite de leitura." },
        "503": { description: "Compartilhamento SMB indisponível." },
      },
    },
  },
};
