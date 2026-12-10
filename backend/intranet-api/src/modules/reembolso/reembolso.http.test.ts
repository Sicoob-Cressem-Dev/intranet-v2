import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  access,
  mkdtemp,
  readFile,
  rmdir,
  unlink,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import jwt from "jsonwebtoken";
import request from "supertest";
import { app } from "../../app";
import { env } from "../../config/env";
import { AD_GROUPS } from "../../config/ad-groups";
import { reembolsoService } from "./reembolso.service";

vi.mock("./reembolso.service", () => ({
  reembolsoService: {
    listar: vi.fn(),
    detalhar: vi.fn(),
    imprimir: vi.fn(),
    decidir: vi.fn(),
    concluir: vi.fn(),
    carregarEdicao: vi.fn(),
    funcionarioEdicao: vi.fn(),
    reenviar: vi.fn(),
    opcoes: vi.fn(),
    funcionario: vi.fn(),
    cadastrar: vi.fn(),
    comprovante: vi.fn(),
  },
}));
const secret = "segredo-de-teste-reembolso-exclusivo-123456789";

function cookie(grupos: string[] = [AD_GROUPS.TODO_MUNDO]) {
  return `access_token=${jwt.sign({ sub: "autor.teste", nome_completo: "AUTOR TESTE", department: "TI", physicalDeliveryOfficeName: "SEDE", email: "", ramal: "", grupos }, secret, { algorithm: "HS256", expiresIn: "5m" })}`;
}

const dados = {
  cpfFuncionario: "52998224725",
  dataIda: "2026-01-02",
  dataVolta: "2026-01-03",
  justificativa: "Teste",
  cidade: "CIDADE TESTE",
  contaCorrente: "123-4",
  despesas: [{ tipo: "ALIMENTACAO", descricao: "Teste", valor: 20 }],
};

it("publica todas as operações do Reembolso no OpenAPI usado pelo Scalar", async () => {
  const spec = await request(app).get("/openapi.json").expect(200);
  const docs = await request(app).get("/docs").expect(200);

  expect(docs.text).toContain("/openapi.json");
  expect(spec.body.tags).toContainEqual(
    expect.objectContaining({ name: "Reembolso" }),
  );

  const operacoes = Object.fromEntries(
    Object.entries(spec.body.paths)
      .filter(([rota]) => rota.startsWith("/v1/reembolsos"))
      .map(([rota, metodos]) => [rota, Object.keys(metodos as object)]),
  );

  expect(operacoes).toEqual({
    "/v1/reembolsos": ["get", "post"],
    "/v1/reembolsos/opcoes": ["get"],
    "/v1/reembolsos/funcionarios/cpf/{cpf}": ["get"],
    "/v1/reembolsos/{id}": ["get"],
    "/v1/reembolsos/{id}/impressao": ["get"],
    "/v1/reembolsos/{id}/decisao": ["post"],
    "/v1/reembolsos/{id}/concluir": ["put"],
    "/v1/reembolsos/{id}/edicao": ["get", "put"],
    "/v1/reembolsos/{id}/edicao/funcionarios/cpf/{cpf}": ["get"],
    "/v1/reembolsos/{id}/comprovantes/{despesaId}": ["get"],
  });
});

describe("HTTP do cadastro de reembolso", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("JWT_SECRET", secret);
  });

  it("exige autenticação nas opções", async () => {
    expect((await request(app).get("/v1/reembolsos/opcoes")).status).toBe(401);
  });

  it("exige autorização por grupos", async () => {
    expect(
      (
        await request(app)
          .get("/v1/reembolsos/opcoes")
          .set("Cookie", cookie(["SEM_PERMISSAO"]))
      ).status,
    ).toBe(403);
    expect(reembolsoService.opcoes).not.toHaveBeenCalled();
  });

  it("retorna opções com os dados do solicitante identificado pela sessão", async () => {
    const solicitante = {
      cpf: dados.cpfFuncionario,
      nome: "AUTOR TESTE",
      contaCorrente: dados.contaCorrente,
    };
    vi.mocked(reembolsoService.opcoes).mockResolvedValue({
      cidades: [],
      tiposDespesa: [],
      valorKm: 0.77,
      banco: "756",
      agencia: "4317",
      maxComprovanteBytes: 5242880,
      maxDespesas: 20,
      solicitante,
    });
    const resposta = await request(app)
      .get("/v1/reembolsos/opcoes?login=outro.teste")
      .set("Cookie", cookie())
      .expect(200);

    expect(resposta.headers["cache-control"]).toBe("private, no-store");
    expect(resposta.body.data.solicitante).toEqual(solicitante);
    expect(reembolsoService.opcoes).toHaveBeenCalledWith(
      expect.objectContaining({ sub: "autor.teste" }),
    );
  });

  it("não aceita criação sem origem CSRF válida", async () => {
    expect(
      (
        await request(app)
          .post("/v1/reembolsos")
          .set("Cookie", cookie())
          .send(dados)
      ).status,
    ).toBe(403);
    expect(reembolsoService.cadastrar).not.toHaveBeenCalled();
  });

  it("não aceita JSON sem multipart", async () => {
    expect(
      (
        await request(app)
          .post("/v1/reembolsos")
          .set("Cookie", cookie())
          .set("Origin", env.FRONTEND_URL)
          .send(dados)
      ).status,
    ).toBe(415);
  });

  it("cadastra multipart e passa identidade somente da sessão", async () => {
    let caminho = "";
    vi.mocked(reembolsoService.cadastrar).mockImplementationOnce(
      async (_dados, [arquivo]) => {
        caminho = arquivo.path;
        expect(arquivo.buffer).toBeUndefined();
        expect(await readFile(caminho, "utf8")).toBe("%PDF-1.7\nteste");
        return {
          id: 1,
          status: "Pendente Financeiro",
          total: 20,
          despesas: [],
        };
      },
    );
    const result = await request(app)
      .post("/v1/reembolsos")
      .set("Cookie", cookie())
      .set("Origin", env.FRONTEND_URL)
      .field("solicitacao", JSON.stringify(dados))
      .attach("comprovantes", Buffer.from("%PDF-1.7\nteste"), "teste.pdf");
    expect(result.status).toBe(201);
    expect(reembolsoService.cadastrar).toHaveBeenCalledWith(
      dados,
      expect.any(Array),
      expect.objectContaining({ sub: "autor.teste" }),
    );
    await vi.waitFor(() =>
      expect(access(caminho)).rejects.toMatchObject({ code: "ENOENT" }),
    );
  });

  it("rejeita cadastro em nome de terceiro por sessão fora dos grupos permitidos", async () => {
    const result = await request(app)
      .post("/v1/reembolsos")
      .set("Cookie", cookie([AD_GROUPS.FINANCEIRO]))
      .set("Origin", env.FRONTEND_URL)
      .field("solicitacao", JSON.stringify(dados))
      .attach("comprovantes", Buffer.from("%PDF-1.7\nteste"), "teste.pdf");
    expect(result.status).toBe(403);
    expect(reembolsoService.cadastrar).not.toHaveBeenCalled();
  });

  it("rejeita adulteração de status ou autor", async () => {
    const result = await request(app)
      .post("/v1/reembolsos")
      .set("Cookie", cookie())
      .set("Origin", env.FRONTEND_URL)
      .field(
        "solicitacao",
        JSON.stringify({
          ...dados,
          NM_LOGIN_ABERTURA: "outro",
          DESC_ANDAMENTO: "Aprovado",
        }),
      );
    expect(result.status).toBe(400);
    expect(reembolsoService.cadastrar).not.toHaveBeenCalled();
  });

  it("rejeita arquivo acima de 5 MB antes do service", async () => {
    const result = await request(app)
      .post("/v1/reembolsos")
      .set("Cookie", cookie())
      .set("Origin", env.FRONTEND_URL)
      .field("solicitacao", JSON.stringify(dados))
      .attach("comprovantes", Buffer.alloc(5242881), "grande.pdf");
    expect(result.status).toBe(413);
    expect(reembolsoService.cadastrar).not.toHaveBeenCalled();
  });

  it("protege download sem autenticação", async () => {
    expect(
      (await request(app).get("/v1/reembolsos/1/comprovantes/2")).status,
    ).toBe(401);
    expect(reembolsoService.comprovante).not.toHaveBeenCalled();
  });
});

describe("HTTP da consulta de reembolso", () => {
  const endpoint = "/v1/reembolsos";

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("JWT_SECRET", secret);
  });

  it("exige sessão antes de consultar solicitações", async () => {
    const result = await request(app).get(endpoint);
    expect(result.status).toBe(401);
    expect(reembolsoService.listar).not.toHaveBeenCalled();
  });

  it.each([
    { login: "outro" },
    { ver_todos: "1" },
    { page: 0 },
    { limit: 101 },
    { cpf: "123" },
  ])("rejeita parâmetro inválido ou fora do contrato (%j)", async (query) => {
    const result = await request(app)
      .get(endpoint)
      .query(query)
      .set("Cookie", cookie());
    expect(result.status).toBe(400);
    expect(reembolsoService.listar).not.toHaveBeenCalled();
  });

  it("mantém a consulta do Financeiro sem ampliar o acesso às rotas de cadastro", async () => {
    const finance = cookie([AD_GROUPS.FINANCEIRO]);
    const pagina = {
      items: [],
      page: 2,
      limit: 20,
      total: 0,
      totalPages: 1,
      indicadores: { total: 3, porStatus: [] },
    };
    vi.mocked(reembolsoService.listar).mockResolvedValue(pagina);

    const result = await request(app)
      .get(endpoint)
      .query({
        cidade: " Cidade teste ",
        cpf: "000.000.000-00",
        page: 2,
        limit: 20,
      })
      .set("Cookie", finance);

    expect(result.status).toBe(200);
    expect(result.headers["cache-control"]).toBe("private, no-store");
    expect(result.body).toEqual({ data: pagina });
    expect(reembolsoService.listar).toHaveBeenCalledWith(
      { cidade: "Cidade teste", cpf: "00000000000", page: 2, limit: 20 },
      expect.objectContaining({
        sub: "autor.teste",
        grupos: [AD_GROUPS.FINANCEIRO],
      }),
    );

    const opcoes = await request(app)
      .get(endpoint + "/opcoes")
      .set("Cookie", finance);
    expect(opcoes.status).toBe(403);
    expect(reembolsoService.opcoes).not.toHaveBeenCalled();
  });

  it("exige sessão e identificadores válidos para o detalhe e o PDF", async () => {
    expect((await request(app).get(endpoint + "/1")).status).toBe(401);
    expect(
      (
        await request(app)
          .get(endpoint + "/0")
          .set("Cookie", cookie())
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .get(endpoint + "/1/comprovantes/0")
          .set("Cookie", cookie())
      ).status,
    ).toBe(400);
    expect(reembolsoService.detalhar).not.toHaveBeenCalled();
    expect(reembolsoService.comprovante).not.toHaveBeenCalled();
  });

  it("obtém o detalhe com a identidade da sessão do Financeiro e sem cache", async () => {
    const detalhe = {
      id: 15,
      nome: "PESSOA TESTE",
      cpfFinal: "1234",
      cidade: null,
      dataAbertura: "2026-01-01",
      dataIda: null,
      dataVolta: null,
      status: "Aprovado",
      concluido: false,
      podeEditar: false,
      podeImprimir: true,
      decisao: null,
      conclusao: null,
      dataConclusao: null,
      autor: null,
      justificativa: null,
      dadosBancarios: null,
      pareceres: {
        financeiro: null,
        gerencia: null,
        gerenciaSuperior: null,
        diretoria: null,
      },
      responsaveisParecer: {
        financeiro: null,
        gerencia: null,
        gerenciaSuperior: null,
        diretoria: null,
      },
      despesas: [],
      total: 0,
    };
    vi.mocked(reembolsoService.detalhar).mockResolvedValue(detalhe);

    const resultado = await request(app)
      .get(endpoint + "/15")
      .set("Cookie", cookie([AD_GROUPS.FINANCEIRO]));

    expect(resultado.status).toBe(200);
    expect(resultado.headers["cache-control"]).toBe("private, no-store");
    expect(resultado.body).toEqual({ data: detalhe });
    expect(reembolsoService.detalhar).toHaveBeenCalledWith(
      15,
      expect.objectContaining({
        sub: "autor.teste",
        grupos: [AD_GROUPS.FINANCEIRO],
      }),
    );
  });

  it("entrega PDF privado como anexo aos perfis com consulta, usando a sessão e os IDs", async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), "reembolso-http-"));
    const caminho = path.join(directory, "recibo.pdf");
    const pdf = Buffer.from("%PDF-1.7\nteste");
    try {
      await writeFile(caminho, pdf);
      vi.mocked(reembolsoService.comprovante).mockResolvedValue({
        caminho,
        nome: "recibo.pdf",
      });

      const resultado = await request(app)
        .get(endpoint + "/15/comprovantes/21")
        .set("Cookie", cookie([AD_GROUPS.FINANCEIRO]));

      expect(resultado.status).toBe(200);
      expect(resultado.body).toEqual(pdf);
      expect(resultado.headers).toMatchObject({
        "cache-control": "private, no-store",
        "content-disposition": expect.stringMatching(
          /^attachment; filename=(?:recibo\.pdf|"recibo\.pdf")$/,
        ),
        "content-type": "application/pdf",
        "x-content-type-options": "nosniff",
      });
      expect(reembolsoService.comprovante).toHaveBeenCalledWith(
        15,
        21,
        expect.objectContaining({
          sub: "autor.teste",
          grupos: [AD_GROUPS.FINANCEIRO],
        }),
      );

      vi.mocked(reembolsoService.comprovante).mockResolvedValue({
        conteudo: pdf,
        nome: "recibo.pdf",
      });
      const resultadoSmb = await request(app)
        .get(endpoint + "/15/comprovantes/21")
        .set("Cookie", cookie([AD_GROUPS.FINANCEIRO]));
      expect(resultadoSmb.status).toBe(200);
      expect(resultadoSmb.body).toEqual(pdf);
      expect(resultadoSmb.headers).toMatchObject({
        "cache-control": "private, no-store",
        "content-disposition": resultado.headers["content-disposition"],
        "content-type": "application/pdf",
        "x-content-type-options": "nosniff",
      });
    } finally {
      await unlink(caminho);
      await rmdir(directory);
    }
  });
});

describe("HTTP do relatório de reembolso", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("JWT_SECRET", secret);
  });

  it("exige sessão do Financeiro antes de abrir o relatório", async () => {
    const endpoint = "/v1/reembolsos/15/impressao";
    expect((await request(app).get(endpoint)).status).toBe(401);
    expect(
      (
        await request(app)
          .get(endpoint)
          .set("Cookie", cookie([AD_GROUPS.SUPORTE]))
      ).status,
    ).toBe(403);
    expect(reembolsoService.imprimir).not.toHaveBeenCalled();
  });
});

describe("HTTP da decisão de reembolso", () => {
  const endpoint = "/v1/reembolsos/15/decisao";
  const dados = { acao: "aprovar", parecer: "Conferido.", versao: "1234" };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("JWT_SECRET", secret);
  });

  it("exige sessão e origem válida", async () => {
    expect(
      (
        await request(app)
          .post(endpoint)
          .set("Origin", env.FRONTEND_URL)
          .send(dados)
      ).status,
    ).toBe(401);
    expect(
      (await request(app).post(endpoint).set("Cookie", cookie()).send(dados))
        .status,
    ).toBe(403);
    expect(reembolsoService.decidir).not.toHaveBeenCalled();
  });

  it.each([
    { ...dados, parecer: " " },
    { ...dados, versao: 1234 },
    { ...dados, responsavel: "Pessoa diferente" },
    { ...dados, status: "Aprovado" },
    { ...dados, etapa: "diretoria" },
  ])("rejeita uma decisão fora do contrato", async (payload) => {
    const resultado = await request(app)
      .post(endpoint)
      .set("Cookie", cookie())
      .set("Origin", env.FRONTEND_URL)
      .send(payload);
    expect(resultado.status).toBe(400);
    expect(reembolsoService.decidir).not.toHaveBeenCalled();
  });

  it("encaminha a identidade autenticada e devolve o status gravado sem cache", async () => {
    vi.mocked(reembolsoService.decidir).mockResolvedValue({
      id: 15,
      status: "Pendente Gerencia",
    });
    const resultado = await request(app)
      .post(endpoint)
      .set("Cookie", cookie([AD_GROUPS.FINANCEIRO]))
      .set("Origin", env.FRONTEND_URL)
      .send(dados);
    expect(resultado.status).toBe(200);
    expect(resultado.headers["cache-control"]).toBe("private, no-store");
    expect(resultado.body).toEqual({
      data: { id: 15, status: "Pendente Gerencia" },
    });
    expect(reembolsoService.decidir).toHaveBeenCalledWith(
      15,
      dados,
      expect.objectContaining({
        sub: "autor.teste",
        grupos: [AD_GROUPS.FINANCEIRO],
      }),
    );
  });
});

describe("HTTP da conclusão financeira de reembolso", () => {
  const endpoint = "/v1/reembolsos/15/concluir";
  const dados = { versao: "4001" };

  const financeiro = () => cookie([AD_GROUPS.FINANCEIRO]);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("JWT_SECRET", secret);
  });

  it("exige sessão do Financeiro e origem autorizada", async () => {
    const semSessao = await request(app)
      .put(endpoint)
      .set("Origin", env.FRONTEND_URL)
      .send(dados);
    const suporte = await request(app)
      .put(endpoint)
      .set("Origin", env.FRONTEND_URL)
      .set("Cookie", cookie([AD_GROUPS.SUPORTE]))
      .send(dados);
    const semOrigem = await request(app)
      .put(endpoint)
      .set("Cookie", financeiro())
      .send(dados);
    expect([semSessao.status, suporte.status, semOrigem.status]).toEqual([
      401, 403, 403,
    ]);
    expect(reembolsoService.concluir).not.toHaveBeenCalled();
  });

  it.each([
    {},
    { versao: 4001 },
    { ...dados, concluido: true },
    { ...dados, dataConclusao: "2026-10-03" },
    { ...dados, login: "OUTRA.PESSOA" },
  ])(
    "valida a versão e aceita somente os campos do contrato",
    async (payload) => {
      const resultado = await request(app)
        .put(endpoint)
        .set("Cookie", financeiro())
        .set("Origin", env.FRONTEND_URL)
        .send(payload);
      expect(resultado.status).toBe(400);
      expect(reembolsoService.concluir).not.toHaveBeenCalled();
    },
  );

  it("usa o identificador da rota, a sessão e a origem da conexão, sem cache", async () => {
    vi.mocked(reembolsoService.concluir).mockResolvedValue({
      id: 15,
      concluido: true,
    });
    const resultado = await request(app)
      .put(endpoint)
      .set("Cookie", financeiro())
      .set("Origin", env.FRONTEND_URL)
      .set("X-Forwarded-For", "192.0.2.10")
      .send(dados);
    expect(resultado.status).toBe(200);
    expect(resultado.headers["cache-control"]).toBe("private, no-store");
    expect(resultado.body).toEqual({ data: { id: 15, concluido: true } });
    expect(reembolsoService.concluir).toHaveBeenCalledWith(
      15,
      dados.versao,
      expect.objectContaining({
        sub: "autor.teste",
        grupos: [AD_GROUPS.FINANCEIRO],
      }),
      expect.stringMatching(/127\.0\.0\.1|::1/),
    );
  });
});

describe("HTTP da correção de reembolso", () => {
  const path = "/v1/reembolsos/15/edicao";
  const correcao = {
    ...dados,
    versao: "a".repeat(64),
    despesas: [{ id: 20, novoComprovante: false }],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("JWT_SECRET", secret);
  });

  it("exige sessão para carregar o formulário e origem autorizada para reenviar", async () => {
    expect((await request(app).get(path)).status).toBe(401);
    expect(
      (
        await request(app)
          .put(path)
          .set("Cookie", cookie())
          .field("solicitacao", JSON.stringify(correcao))
      ).status,
    ).toBe(403);
    expect(reembolsoService.carregarEdicao).not.toHaveBeenCalled();
    expect(reembolsoService.reenviar).not.toHaveBeenCalled();
  });

  it.each([
    { ...correcao, status: "Aprovado" },
    {
      ...correcao,
      despesas: [{ id: 20, novoComprovante: false, caminho: "/arquivo.pdf" }],
    },
    { ...correcao, despesas: [...correcao.despesas, ...correcao.despesas] },
    { ...correcao, despesas: [{ novoComprovante: false }] },
  ])("rejeita dados fora do contrato de reenvio", async (payload) => {
    const retorno = await request(app)
      .put(path)
      .set("Cookie", cookie())
      .set("Origin", env.FRONTEND_URL)
      .field("solicitacao", JSON.stringify(payload));
    expect(retorno.status).toBe(400);
    expect(reembolsoService.reenviar).not.toHaveBeenCalled();
  });

  it("envia somente a sessão autenticada, o ID da rota e os PDFs adicionados", async () => {
    vi.mocked(reembolsoService.reenviar).mockResolvedValue({
      id: 15,
      status: "Pendente Financeiro",
      total: 20,
    });
    const payload = {
      ...correcao,
      despesas: [{ id: 20, novoComprovante: true }],
    };
    const retorno = await request(app)
      .put(path)
      .set("Cookie", cookie())
      .set("Origin", env.FRONTEND_URL)
      .field("solicitacao", JSON.stringify(payload))
      .attach("comprovantes", Buffer.from("%PDF-1.7\nteste"), "recibo.pdf");
    expect(retorno.status).toBe(200);
    expect(retorno.body.data.status).toBe("Pendente Financeiro");
    expect(reembolsoService.reenviar).toHaveBeenCalledWith(
      15,
      payload,
      [expect.objectContaining({ mimetype: "application/pdf" })],
      expect.objectContaining({ sub: "autor.teste" }),
    );
  });
});
