import jwt from "jsonwebtoken";
import { PDFDocument } from "pdf-lib";
import request from "supertest";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { app } from "../../app";
import { AD_GROUPS } from "../../config/ad-groups";
import { env } from "../../config/env";
import {
  CommitPatrocinioIncerto,
  gravarCadastroPatrocinio,
  identificarCadastroPatrocinio,
  listarCidadesPatrocinio,
} from "./patrocinio.repository";

vi.mock("./patrocinio.repository", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./patrocinio.repository")>()),
  listarCidadesPatrocinio: vi.fn(),
  identificarCadastroPatrocinio: vi.fn(),
  gravarCadastroPatrocinio: vi.fn(),
}));

const smb = vi.hoisted(() => ({ salvar: vi.fn(), remover: vi.fn() }));

vi.mock("../../shared/storage/smb-storage.service", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../shared/storage/smb-storage.service")
  >()),
  criarArmazenamentoSmb: vi.fn(() => smb),
}));

const listarCidades = vi.mocked(listarCidadesPatrocinio);

const segredo = "segredo-ficticio-de-teste-do-patrocinio";

function cookieDeTeste(grupo: string) {
  const token = jwt.sign(
    {
      sub: "funcionario.teste",
      nome_completo: "FUNCIONÁRIO TESTE",
      department: "TI",
      physicalDeliveryOfficeName: "SEDE",
      email: "funcionario@empresa.example",
      ramal: "",
      grupos: [grupo],
    },
    segredo,
    { algorithm: "HS256" },
  );

  return `access_token=${token}`;
}

describe("GET /v1/patrocinios/opcoes", () => {
  const rota = "/v1/patrocinios/opcoes";

  beforeEach(() => {
    vi.stubEnv("JWT_SECRET", segredo);
    listarCidades.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("bloqueia acesso sem sessão", async () => {
    await request(app).get(rota).expect(401);

    expect(listarCidades).not.toHaveBeenCalled();
  });

  it("bloqueia usuários que não têm acesso ao módulo", async () => {
    await request(app)
      .get(rota)
      .set("Cookie", cookieDeTeste(AD_GROUPS.CNAB240))
      .expect(403);

    expect(listarCidades).not.toHaveBeenCalled();
  });

  it.each([AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO])(
    "retorna os nomes disponíveis para o grupo %s",
    async (grupo) => {
      const cidades = ["Jambeiro", "Paraibuna"];
      listarCidades.mockResolvedValue(cidades);

      await request(app)
        .get(rota)
        .set("Cookie", cookieDeTeste(grupo))
        .expect(200, { data: { cidades } });
    },
  );

  it("responde com erro genérico quando a consulta falha", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    listarCidades.mockRejectedValue(new Error("Detalhe interno do Oracle"));

    try {
      await request(app)
        .get(rota)
        .set("Cookie", cookieDeTeste(AD_GROUPS.TODO_MUNDO))
        .expect(500, { error: "Erro interno do servidor." });
    } finally {
      log.mockRestore();
    }
  });
});

describe("POST /v1/patrocinios", () => {
  const rota = "/v1/patrocinios";
  const dados = {
    nomeFantasia: "Entidade de Teste",
    documento: "AB.123.456/0001-90",
    cidade: "Jambeiro",
    descricaoSolicitacao: "Apoio para evento",
    resumoEvento: "Resumo",
    dias: [{ data: "2026-12-20", inicio: "09:00", fim: "11:00" }],
    semFinsLucrativos: "0",
    eventoAnterior: "0",
    contaCooperativa: "0",
    apoioFinanceiro: "0",
    precisaInsumos: "0",
    precisaMotorista: "0",
    precisaFuncionarios: "0",
    precisaAuditorio: "0",
    vinculo: "Comunidade local",
  };
  const gravar = vi.mocked(gravarCadastroPatrocinio);
  const identificar = vi.mocked(identificarCadastroPatrocinio);
  const gravado = {
    id: 845,
    versao: 1,
    andamento: "Pendente Diretoria",
  } as const;
  const responsavel = {
    nome: "FUNCIONÁRIO TESTE",
    login: "funcionario.teste",
    ip: "::1",
    andamento: gravado.andamento,
  };
  let pdf: Buffer;

  beforeAll(async () => {
    const documento = await PDFDocument.create();
    documento.addPage();
    pdf = Buffer.from(await documento.save());
  });

  beforeEach(() => {
    vi.stubEnv("JWT_SECRET", segredo);
    identificar.mockReset().mockResolvedValue(responsavel);
    gravar.mockReset().mockResolvedValue(gravado);
    smb.salvar
      .mockReset()
      .mockImplementation(
        async (arquivo: { nomeOriginal: string }) =>
          "CRM/PATROCINIO/" + arquivo.nomeOriginal,
      );
    smb.remover.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  function enviar(campos: Record<string, unknown> = {}) {
    return request(app)
      .post(rota)
      .set("Origin", env.FRONTEND_URL)
      .set("Cookie", cookieDeTeste(AD_GROUPS.TODO_MUNDO))
      .field("dados", JSON.stringify({ ...dados, ...campos }));
  }

  it("restringe o registro informal ao Conselho e mantém o cadastro pendente para decisão", async () => {
    const original = env.PATROCINIO_CONSELHO_LOGINS;
    const dadosInformais = {
      registroInformal: "on",
      relatoInformal: "Relato de teste",
    };

    try {
      env.PATROCINIO_CONSELHO_LOGINS = [];
      await enviar(dadosInformais)
        .attach("oficio", pdf, "oficio.pdf")
        .attach("painelSisbr", pdf, "painel.pdf")
        .expect(403);
      expect(smb.salvar).not.toHaveBeenCalled();

      env.PATROCINIO_CONSELHO_LOGINS = ["FUNCIONARIO.TESTE"];
      listarCidades.mockResolvedValue(["Jambeiro"]);
      await request(app)
        .get(rota + "/opcoes")
        .set("Cookie", cookieDeTeste(AD_GROUPS.TODO_MUNDO))
        .expect(200, {
          data: { cidades: ["Jambeiro"], podeRegistrarInformal: true },
        });
      gravar.mockResolvedValue({ ...gravado, andamento: "Pendente Conselho" });
      await enviar(dadosInformais)
        .attach("oficio", pdf, "oficio.pdf")
        .attach("painelSisbr", pdf, "painel.pdf")
        .expect(201, { data: { ...gravado, andamento: "Pendente Conselho" } });
      expect(gravar).toHaveBeenCalledWith(
        expect.objectContaining({
          registroInformal: true,
          relatoInformal: "Relato de teste",
        }),
        expect.objectContaining({
          andamento: "Pendente Conselho",
          nome: responsavel.nome,
        }),
        expect.anything(),
      );
    } finally {
      env.PATROCINIO_CONSELHO_LOGINS = original;
      listarCidades.mockReset();
    }
  });

  it("aplica autenticação e valida a origem antes de receber os anexos", async () => {
    await request(app).post(rota).set("Origin", env.FRONTEND_URL).expect(401);
    await request(app)
      .post(rota)
      .set("Origin", "https://origem.example")
      .set("Cookie", cookieDeTeste(AD_GROUPS.TODO_MUNDO))
      .expect(403);

    expect(identificar).not.toHaveBeenCalled();
  });

  it("recusa o envio em JSON", async () => {
    await request(app)
      .post(rota)
      .set("Origin", env.FRONTEND_URL)
      .set("Cookie", cookieDeTeste(AD_GROUPS.TODO_MUNDO))
      .send(dados)
      .expect(415);
  });

  it.each([
    { dias: [{ data: "2026-02-30", inicio: "09:00", fim: "11:00" }] },
    { apoioFinanceiro: "1", valorSolicitado: "R$ 1.234,56" },
    { temAuditorio: "1", precisaAuditorio: "1" },
  ])("rejeita campos inconsistentes antes do armazenamento", async (campos) => {
    await enviar(campos)
      .attach("oficio", pdf, "oficio.pdf")
      .attach("painelSisbr", pdf, "painel.pdf")
      .expect(400);

    expect(smb.salvar).not.toHaveBeenCalled();
  });

  it("exige os dois PDFs básicos e a declaração da entidade sem fins lucrativos", async () => {
    const semPainel = await enviar()
      .attach("oficio", pdf, "oficio.pdf")
      .expect(400);
    expect(semPainel.body.error).toContain("Painel SISBR");

    const semDeclaracao = await enviar({ semFinsLucrativos: "1" })
      .attach("oficio", pdf, "oficio.pdf")
      .attach("painelSisbr", pdf, "painel.pdf")
      .expect(400);
    expect(semDeclaracao.body.error).toContain("Declaração");
    expect(smb.salvar).not.toHaveBeenCalled();
  });

  it("armazenha os PDFs válidos, usa o funcionário da sessão e reconhece um reenvio", async () => {
    const entrada = {
      semFinsLucrativos: "1",
      nomeFuncionario: "Nome enviado no corpo",
    };

    for (const status of [201, 200]) {
      await enviar(entrada)
        .attach("oficio", pdf, "oficio.pdf")
        .attach("painelSisbr", pdf, "painel.pdf")
        .attach("declaracaoUtilidadePublica", pdf, "declaracao.pdf")
        .expect(status, { data: gravado });
    }

    expect(identificar).toHaveBeenCalledWith(
      expect.objectContaining({
        sub: responsavel.login,
        nome_completo: responsavel.nome,
      }),
      "JAMBEIRO",
      expect.any(String),
    );
    expect(smb.salvar).toHaveBeenCalledTimes(3);
    expect(smb.salvar).toHaveBeenCalledWith(
      expect.objectContaining({
        subpastas: ["ENTIDADE DE TESTE"],
        extensao: "pdf",
      }),
    );
    expect(gravar).toHaveBeenCalledOnce();
    expect(gravar).toHaveBeenCalledWith(
      expect.objectContaining({ documento: "AB123456000190" }),
      responsavel,
      {
        oficio: "CRM/PATROCINIO/oficio.pdf",
        painelSisbr: "CRM/PATROCINIO/painel_sisbr.pdf",
        declaracao: "CRM/PATROCINIO/declaracao.pdf",
      },
    );
  });

  it("rejeita um PDF adulterado e remove o anexo enviado antes da falha", async () => {
    await enviar()
      .attach("oficio", pdf, "oficio.pdf")
      .attach("painelSisbr", Buffer.from("%PDF-1.7\ninválido"), "painel.pdf")
      .expect(422);

    expect(smb.remover).toHaveBeenCalledWith(["CRM/PATROCINIO/oficio.pdf"]);
    expect(gravar).not.toHaveBeenCalled();
  });

  it("remove os PDFs se a gravação falhar antes do commit", async () => {
    gravar.mockRejectedValueOnce(new Error("Falha de inserção simulada"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      await enviar({ nomeFantasia: "Falha de gravação" })
        .attach("oficio", pdf, "oficio.pdf")
        .attach("painelSisbr", pdf, "painel.pdf")
        .expect(500);
    } finally {
      log.mockRestore();
    }

    expect(smb.remover).toHaveBeenCalledWith([
      "CRM/PATROCINIO/oficio.pdf",
      "CRM/PATROCINIO/painel_sisbr.pdf",
    ]);
  });

  it("preserva os PDFs e evita nova gravação se o commit não for confirmado", async () => {
    gravar.mockRejectedValueOnce(new CommitPatrocinioIncerto(845));

    for (let tentativa = 0; tentativa < 2; tentativa++) {
      const resposta = await enviar({ nomeFantasia: "Confirmação incerta" })
        .attach("oficio", pdf, "oficio.pdf")
        .attach("painelSisbr", pdf, "painel.pdf")
        .expect(503);
      expect(resposta.body.error).toContain("845");
    }

    expect(gravar).toHaveBeenCalledOnce();
    expect(smb.remover).not.toHaveBeenCalled();
  });
});
