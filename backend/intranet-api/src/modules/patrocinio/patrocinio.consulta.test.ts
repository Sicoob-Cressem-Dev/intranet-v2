import jwt from "jsonwebtoken";
import oracledb from "oracledb";
import { PDFDocument } from "pdf-lib";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../../app";
import { AD_GROUPS } from "../../config/ad-groups";
import { env } from "../../config/env";
import { enviarEmails } from "../../shared/email/email.service";
import { consultarLinhasCsvPatrocinio } from "./patrocinio.consulta.repository";
import { encaminharPatrociniosDeGerentesEmFerias } from "./patrocinio.ferias.service";
import { contextoHomologacaoPatrocinio } from "./patrocinio.homologacao";
import { aguardarNotificacoesPatrocinio } from "./patrocinio.notificacoes.service";

vi.mock("../../shared/email/email.service", () => ({ enviarEmails: vi.fn() }));

const localizar = vi.hoisted(() => vi.fn());

const salvar = vi.hoisted(() => vi.fn());

const remover = vi.hoisted(() => vi.fn());

vi.mock("../../shared/storage/smb-storage.service", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../../shared/storage/smb-storage.service")
  >()),
  criarArmazenamentoSmb: vi.fn(() => ({ localizar, salvar, remover })),
}));

const segredo = "segredo-ficticio-consultas-patrocinio-testes";

const base = "/v1/patrocinios";

const referencia =
  "\\\\servidor.example\\share\\CRM\\PATROCINIO\\Entidade\\oficio.pdf";

const conselhoOriginal = env.PATROCINIO_CONSELHO_LOGINS;

const exclusoesOriginais = env.PATROCINIO_MARKETING_CHEFIA_EXCLUIR_IDS;

const notificacoesOriginais = {
  PATROCINIO_NOTIFICACOES_ATIVAS: env.PATROCINIO_NOTIFICACOES_ATIVAS,
  EMAIL_MODO_TESTE: env.EMAIL_MODO_TESTE,
  EMAIL_DESTINO_TESTE: env.EMAIL_DESTINO_TESTE,
};

const dadosLinha = {
  id: 97,
  nomeFantasia: "Entidade Teste",
  documentoFinal: "0190",
  documentoCompleto: "AB123456000190",
  andamento: "Pendente Marketing",
  status: "marketing",
};

function sessao(login: string, grupos: string[] = [AD_GROUPS.TODO_MUNDO]) {
  return (
    "access_token=" +
    jwt.sign(
      {
        sub: login,
        nome_completo: "Funcionario Teste",
        department: "",
        physicalDeliveryOfficeName: "",
        email: "",
        ramal: "",
        grupos,
      },
      segredo,
      { algorithm: "HS256" },
    )
  );
}

describe("Gerenciamento de Patrocínio", () => {
  const execute = vi.fn();
  const close = vi.fn();
  const commit = vi.fn();
  const rollback = vi.fn();
  const executeMany = vi.fn();
  let vinculo: Array<{
    ID: string;
    NOME: string;
    NIVEL: string;
    SETOR: string;
    MARKETING_HERDADO: number;
  }>;
  let autorizado: boolean;
  let caminho: string;
  let versao: number;
  let andamento: string;
  let vinculado: boolean;
  let conflito: boolean;
  let emFerias: boolean;
  let solicitante: boolean;
  let ultimoMotivo: string | undefined;
  let idsCaderno: number[];

  beforeEach(() => {
    vi.stubEnv("JWT_SECRET", segredo);
    env.PATROCINIO_CONSELHO_LOGINS = ["CONSELHO.TESTE"];
    env.PATROCINIO_MARKETING_CHEFIA_EXCLUIR_IDS = ["800"];
    env.PATROCINIO_NOTIFICACOES_ATIVAS = false;
    vi.mocked(enviarEmails).mockReset().mockResolvedValue(undefined);
    vinculo = [];
    autorizado = true;
    caminho = referencia;
    versao = 1;
    andamento = "Pendente Gerencia";
    vinculado = false;
    conflito = false;
    emFerias = false;
    solicitante = false;
    ultimoMotivo = undefined;
    idsCaderno = [];
    localizar.mockReset().mockResolvedValue(Buffer.from("%PDF-1.7\nexemplo"));
    salvar.mockReset().mockResolvedValue("CRM/PATROCINIO/Entidade/novo.pdf");
    remover.mockReset().mockResolvedValue(undefined);
    close.mockReset().mockResolvedValue(undefined);
    commit.mockReset().mockResolvedValue(undefined);
    rollback.mockReset().mockResolvedValue(undefined);
    executeMany.mockReset().mockResolvedValue({ rowsAffected: 1 });
    execute.mockReset().mockImplementation(
      async (
        sql: string,
        binds: {
          andamento?: string;
          cursor?: number;
          motivo?: string;
          id?: number;
        } = {},
      ) => {
        if (sql.includes("MARKETING_HERDADO")) return { rows: vinculo };
        if (
          sql.includes('SELECT p.ID_PATROCINIO AS "id" FROM') &&
          sql.includes("= 'PENDENTE CONSELHO'")
        )
          return { rows: idsCaderno.map((id) => ({ id })) };
        if (sql.includes("NVL(MAX(")) return { rows: [{ ID: 300 }] };
        if (
          sql.startsWith("INSERT INTO DBACRESSEM.PATROCINIO_HISTORICO") &&
          binds.motivo
        )
          ultimoMotivo = binds.motivo;
        if (sql.includes("UPDATE DBACRESSEM.PATROCINIO")) {
          if (conflito) return { rowsAffected: 0 };
          versao++;
          andamento = binds.andamento ?? andamento;
          return { rowsAffected: 1 };
        }
        if (sql.includes("SELECT DISTINCT p.ID_PATROCINIO")) {
          return {
            rows: emFerias && !binds.cursor ? [{ ID_PATROCINIO: 97 }] : [],
          };
        }
        if (sql.includes("COUNT(*)"))
          return {
            rows: [
              { status: "marketing", quantidade: 11 },
              { status: "aprovado", quantidade: 3 },
            ],
          };
        if (sql.includes('AS "visaoNegocio"'))
          return {
            rows: autorizado
              ? [
                  {
                    ...dadosLinha,
                    id: binds.id ?? dadosLinha.id,
                    versao,
                    andamento,
                    solicitante: Number(solicitante),
                    solicitanteAtivo: 1,
                    temGerencia: 1,
                    cidade: "JAMBEIRO",
                    oficio: caminho,
                    declaracao: null,
                    painelSisbr: solicitante ? caminho : null,
                    visaoNegocio: 1,
                  },
                ]
              : [],
          };
        if (sql.includes('AS "oficio"'))
          return { rows: autorizado ? [{ oficio: caminho }] : [] };
        if (sql.includes("NVL(p.NR_VERSAO, 1) AS NR_VERSAO")) {
          return {
            rows: autorizado
              ? [
                  {
                    ID_PATROCINIO: 97,
                    NR_VERSAO: versao,
                    NM_ANDAMENTO: andamento,
                    NM_FUNCIONARIO: "Funcionário Teste",
                    ...(sql.includes('AS "gerenteVinculado"') && {
                      gerenteVinculado: Number(vinculado),
                      solicitante: Number(solicitante),
                      solicitanteAtivo: 1,
                      temGerencia: 1,
                    }),
                    ...(sql.includes("FERIAS_FUNCIONARIOS") && {
                      gerente: "Gerência Teste",
                      inicio: "01/12/2026",
                      fim: "15/12/2026",
                    }),
                  },
                ]
              : [],
          };
        }
        if (sql.includes("DS_DADOS_ANTERIORES"))
          return {
            rows: [
              ...(ultimoMotivo
                ? [{ versao, acao: "DEVOLUCAO", motivo: ultimoMotivo }]
                : []),
              {
                versao: 1,
                acao: "CADASTRO",
                anteriorGerencia: "Parecer do legado",
                autor: "Usuário Teste",
              },
            ],
          };
        if (sql.includes("OFFSET :offset")) return { rows: [dadosLinha] };
        if (sql.includes('p.NM_DIRETORIA AS "autorDiretoria"'))
          return {
            rows: [
              {
                ...dadosLinha,
                nomeFantasia: "<Entidade de teste>",
                auditorioSede: 0,
              },
            ],
          };
        if (sql.includes("FETCH FIRST :limite"))
          return {
            rows: [
              {
                ...dadosLinha,
                nomeFantasia: ' =exemplo("teste");',
                abertura: "10/12/2026",
              },
            ],
          };
        return { rows: [] };
      },
    );
    vi.spyOn(oracledb, "getPool").mockReturnValue({
      getConnection: async () => ({
        execute,
        close,
        commit,
        rollback,
        executeMany,
      }),
    } as unknown as oracledb.Pool);
  });

  afterEach(() => {
    env.PATROCINIO_CONSELHO_LOGINS = conselhoOriginal;
    env.PATROCINIO_MARKETING_CHEFIA_EXCLUIR_IDS = exclusoesOriginais;
    Object.assign(env, notificacoesOriginais);
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  function parecer(
    login: string,
    dados: Record<string, unknown> = {},
    grupos?: string[],
  ) {
    return request(app)
      .post(base + "/97/parecer")
      .set("Origin", env.FRONTEND_URL)
      .set("Cookie", sessao(login, grupos))
      .send({
        versao: 1,
        acao: "encaminhar",
        texto: "Parecer de teste",
        ...dados,
      });
  }

  function devolver(login: string, destino: string) {
    return request(app)
      .post(base + "/97/devolucao")
      .set("Origin", env.FRONTEND_URL)
      .set("Cookie", sessao(login))
      .send({ versao, destino, motivo: "Atualizar dados do evento" });
  }

  it("exporta o CSV no escopo da sessão com documento completo e proteção de fórmulas", async () => {
    const consulta = "/relatorios/csv?pesquisa=marketing&status=marketing";
    await request(app)
      .get(base + consulta)
      .set("Cookie", sessao("SEM.VINCULO", [AD_GROUPS.SUPORTE]))
      .expect(403);
    vinculo = [
      {
        ID: "55",
        NOME: "FUNCIONARIO TESTE",
        NIVEL: "",
        SETOR: "",
        MARKETING_HERDADO: 0,
      },
    ];

    const resposta = await request(app)
      .get(base + consulta)
      .set("Cookie", sessao("FUNCIONARIO.TESTE"))
      .expect(200);

    expect(resposta.headers["content-disposition"]).toContain(
      "participacoes_filtradas.csv",
    );
    expect(resposta.text).toBe(
      '\uFEFFNome Fantasia;CPF/CNPJ;Cidade;Funcionário;Dia;Status\r\n"\' =exemplo(""teste"");";"AB.123.456/0001-90";"";"";"10/12/2026";"Pendente Marketing"',
    );
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("FETCH FIRST :limite"),
      expect.objectContaining({
        funcionarioId: "55",
        status: "marketing",
        termo: "%MARKETING%",
      }),
      expect.anything(),
    );
  });

  it("limita a visão de Marketing na homologação aos logins fictícios", async () => {
    vinculo = [
      {
        ID: "55",
        NOME: "FUNCIONARIO TESTE",
        NIVEL: "",
        SETOR: "TI",
        MARKETING_HERDADO: 0,
      },
    ];
    const usuario = {
      sub: "FINANCEIRO.TESTE",
      nome_completo: "FUNCIONARIO TESTE",
      department: "",
      physicalDeliveryOfficeName: "",
      email: "",
      ramal: "",
      grupos: [AD_GROUPS.TODO_MUNDO],
    };
    const filtros = { pesquisa: "", status: "" } as const;

    await contextoHomologacaoPatrocinio.run(
      {
        logins: ["SOLICITANTE.TESTE", "FINANCEIRO.TESTE"],
        marketing: usuario.sub,
      },
      () => consultarLinhasCsvPatrocinio(usuario, filtros),
    );
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("AND INSTR(:loginsHomologacao"),
      expect.objectContaining({
        visaoGeral: 1,
        loginsHomologacao: ",SOLICITANTE.TESTE,FINANCEIRO.TESTE,",
      }),
      expect.anything(),
    );

    await consultarLinhasCsvPatrocinio(usuario, filtros);
    expect(execute).toHaveBeenLastCalledWith(
      expect.not.stringContaining("loginsHomologacao"),
      expect.objectContaining({ visaoGeral: 0 }),
      expect.anything(),
    );
  });

  it("gera o Caderno com todas as propostas pendentes no escopo do Conselho", async () => {
    vinculo = [
      {
        ID: "55",
        NOME: "FUNCIONARIO TESTE",
        NIVEL: "",
        SETOR: "MARKETING",
        MARKETING_HERDADO: 0,
      },
    ];
    const rota = base + "/relatorios/caderno-conselho";

    await request(app)
      .get(base + "?status=conselho")
      .set("Cookie", sessao("MARKETING.TESTE"))
      .expect(200)
      .expect(({ body }) => expect(body.data.podeBaixarCaderno).toBe(false));
    await request(app)
      .get(rota)
      .set("Cookie", sessao("MARKETING.TESTE"))
      .expect(403);
    await request(app)
      .get(base + "?status=conselho")
      .set("Cookie", sessao("CONSELHO.TESTE"))
      .expect(200)
      .expect(({ body }) => expect(body.data.podeBaixarCaderno).toBe(true));
    await request(app)
      .get(rota)
      .set("Cookie", sessao("CONSELHO.TESTE"))
      .expect(404);
    expect(localizar).not.toHaveBeenCalled();

    andamento = "Pendente Conselho";
    idsCaderno = [97, 98];
    solicitante = true;
    const anexo = await PDFDocument.create();
    anexo.addPage();
    localizar.mockResolvedValue(Buffer.from(await anexo.save()));

    const resposta = await request(app)
      .get(rota + "?pesquisa=outro&limit=10&page=2")
      .set("Cookie", sessao("CONSELHO.TESTE"))
      .expect(200);
    expect(resposta.headers["content-disposition"]).toMatch(
      /caderno_conselho_\d{4}-\d{2}-\d{2}\.pdf/u,
    );
    const caderno = await PDFDocument.load(resposta.body);
    expect(caderno.getTitle()).toBe("Caderno de Propostas do Conselho");
    const analise = await request(app)
      .get(base + "/97/relatorios/analise")
      .set("Cookie", sessao("CONSELHO.TESTE"))
      .expect(200);
    const paginasAnalise = (
      await PDFDocument.load(analise.body)
    ).getPageCount();
    expect(caderno.getPageCount()).toBe(2 + 2 * (1 + paginasAnalise + 1));
    expect(localizar).toHaveBeenCalledTimes(2);
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("= 'PENDENTE CONSELHO'"),
      expect.not.objectContaining({ termo: expect.anything() }),
      expect.anything(),
    );
  }, 15_000);

  it("autoriza o PDF completo no escopo da solicitação e deduplica anexos", async () => {
    solicitante = true;
    vinculo = [
      {
        ID: "55",
        NOME: "FUNCIONARIO TESTE",
        NIVEL: "",
        SETOR: "",
        MARKETING_HERDADO: 0,
      },
    ];
    const anexo = await PDFDocument.create();
    anexo.addPage();
    localizar.mockResolvedValue(Buffer.from(await anexo.save()));

    await request(app)
      .get(base + "/97/relatorios/completo")
      .expect(401);
    expect(localizar).not.toHaveBeenCalled();
    await request(app)
      .get(base + "/97")
      .set("Cookie", sessao("FUNCIONARIO.TESTE"))
      .expect(200)
      .expect(({ body }) => expect(body.data.podeBaixarPdfCompleto).toBe(true));
    const analise = await request(app)
      .get(base + "/97/relatorios/analise")
      .set("Cookie", sessao("FUNCIONARIO.TESTE"))
      .expect(200);
    const completo = await request(app)
      .get(base + "/97/relatorios/completo")
      .set("Cookie", sessao("FUNCIONARIO.TESTE"))
      .expect(200);

    const paginaAnalise = (await PDFDocument.load(analise.body)).getPageCount();
    expect((await PDFDocument.load(completo.body)).getPageCount()).toBe(
      paginaAnalise + 1,
    );
    expect(localizar).toHaveBeenCalledTimes(1);
    localizar.mockClear();
    autorizado = false;
    await request(app)
      .get(base + "/97/relatorios/completo")
      .set("Cookie", sessao("OUTRO.TESTE"))
      .expect(404);
    expect(localizar).not.toHaveBeenCalled();
  });

  it("só notifica após o commit e redireciona o HTML de teste ao e-mail configurado", async () => {
    env.PATROCINIO_NOTIFICACOES_ATIVAS = true;
    env.EMAIL_MODO_TESTE = true;
    env.EMAIL_DESTINO_TESTE = "caixa@example.test";
    vinculado = true;
    const parecerGerencia = {
      responsavelEvento: "Pessoa Teste",
      sugestoesParticipantes: "Equipe Teste",
    };
    commit.mockRejectedValueOnce(new Error("Conexão perdida"));
    await parecer("GERENTE.TESTE", parecerGerencia).expect(503);
    await aguardarNotificacoesPatrocinio();
    expect(enviarEmails).not.toHaveBeenCalled();

    versao = 1;
    andamento = "Pendente Gerencia";
    await parecer("GERENTE.TESTE", parecerGerencia).expect(200);
    await aguardarNotificacoesPatrocinio();

    expect(enviarEmails).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({
        destinatarios: ["caixa@example.test"],
        assunto: "[TESTE] Parecer de Marketing solicitado - Participação",
        formato: "HTML",
        texto: expect.stringContaining("&lt;Entidade de teste&gt;"),
      }),
    ]);
    expect(vi.mocked(enviarEmails).mock.calls[0][0][0].texto).toContain(
      "/auth/gerenciamento_patrocinio?solicitacao=97",
    );
    expect(vi.mocked(enviarEmails).mock.calls[0][0][0].texto).toContain(
      "AB.123.456/0001-90",
    );
  });

  it("restringe a devolução ao Conselho, limpa os pareceres afetados e exige justificativa de reenvio", async () => {
    andamento = "Pendente Diretoria";
    vinculo = [
      {
        ID: "55",
        NOME: "FUNCIONARIO TESTE",
        NIVEL: "",
        SETOR: "",
        MARKETING_HERDADO: 0,
      },
    ];

    await devolver("COLEGA.TESTE", "MARKETING").expect(403);
    await devolver("CONSELHO.TESTE", "CONSELHO").expect(400);
    await devolver("CONSELHO.TESTE", "MARKETING").expect(200, {
      data: { id: 97, versao: 2, andamento: "Correcao Marketing" },
    });
    await devolver("CONSELHO.TESTE", "SOLICITANTE").expect(403);
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("DESC_PARECER_MARKETING = NULL"),
      expect.objectContaining({ andamento: "Correcao Marketing" }),
      expect.anything(),
    );
    expect(
      execute.mock.calls.find(([sql]) =>
        sql.includes("DESC_PARECER_MARKETING = NULL"),
      )?.[0],
    ).not.toContain("DESC_PARECER_GERENCIA = NULL");
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO DBACRESSEM.PATROCINIO_HISTORICO"),
      expect.objectContaining({
        acao: "DEVOLUCAO",
        motivo: "Atualizar dados do evento",
        destino: "MARKETING",
      }),
      expect.anything(),
    );

    vinculo[0].SETOR = "MARKETING";
    await parecer("MARKETING.TESTE", { versao: 2 }).expect(400);
    await parecer("MARKETING.TESTE", {
      versao: 2,
      observacao: "Dados conferidos",
    }).expect(200, {
      data: { id: 97, versao: 3, andamento: "Pendente Diretoria" },
    });
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO DBACRESSEM.PATROCINIO_HISTORICO"),
      expect.objectContaining({
        acao: "REENVIO",
        observacao: "Dados conferidos",
        etapa: "MARKETING",
      }),
      expect.anything(),
    );
  });

  it("permite só ao solicitante reler e reenviar o cadastro, mantendo os PDFs válidos e o mesmo número", async () => {
    andamento = "Correcao Solicitante";
    ultimoMotivo = "Corrigir o cadastro";
    const pdf = await PDFDocument.create();
    pdf.addPage();
    const comprovante = Buffer.from(await pdf.save());
    localizar.mockResolvedValue(comprovante);

    await request(app)
      .get(base + "/97/correcao")
      .set("Cookie", sessao("COLEGA.TESTE"))
      .expect(403);
    solicitante = true;
    const dadosEdicao = await request(app)
      .get(base + "/97/correcao")
      .set("Cookie", sessao("SOLICITANTE.TESTE"))
      .expect(200);
    expect(dadosEdicao.body.data).toMatchObject({
      versao: 1,
      motivo: "Corrigir o cadastro",
      valores: { documento: "AB123456000190" },
    });
    expect(JSON.stringify(dadosEdicao.body)).not.toContain("servidor.example");

    const entrada = {
      nomeFantasia: "Entidade Corrigida",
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

    function reenviar(versaoEnviada: number) {
      return request(app)
        .post(base + "/97/correcao")
        .set("Cookie", sessao("SOLICITANTE.TESTE"))
        .set("Origin", env.FRONTEND_URL)
        .field(
          "dados",
          JSON.stringify({
            versao: versaoEnviada,
            observacao: "Nome corrigido",
            dados: entrada,
          }),
        );
    }

    await reenviar(2).expect(409);
    localizar.mockResolvedValueOnce(Buffer.from("%PDF-documento incompleto"));
    await reenviar(1).expect(422);
    conflito = true;
    await reenviar(1).attach("oficio", comprovante, "novo.pdf").expect(409);
    expect(remover).toHaveBeenCalledExactlyOnceWith([
      "CRM/PATROCINIO/Entidade/novo.pdf",
    ]);
    conflito = false;

    await reenviar(1).expect(200, {
      data: { id: 97, versao: 2, andamento: "Pendente Gerencia" },
    });
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("DIR_OFICIO = :DIR_OFICIO"),
      expect.objectContaining({
        id: 97,
        DIR_OFICIO: referencia,
        DIR_PAINEL_SISBR: referencia,
      }),
      expect.anything(),
    );
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO DBACRESSEM.PATROCINIO_HISTORICO"),
      expect.objectContaining({
        acao: "REENVIO",
        destino: "GERENCIA",
        observacao: "Nome corrigido",
      }),
      expect.anything(),
    );
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it("encaminha pela Gerência, pelo Marketing e pela Diretoria, e registra a aprovação do Conselho", async () => {
    vinculo = [
      {
        ID: "55",
        NOME: "FUNCIONARIO TESTE",
        NIVEL: "GERÊNCIA",
        SETOR: "",
        MARKETING_HERDADO: 0,
      },
    ];
    vinculado = true;
    const evento = {
      responsavelEvento: "Equipe de teste",
      sugestoesParticipantes: "Convidados de teste",
    };

    await parecer("GERENTE.TESTE", evento).expect(200, {
      data: { id: 97, versao: 2, andamento: "Pendente Marketing" },
    });
    vinculado = false;
    vinculo[0].SETOR = "MARKETING";
    await parecer("MARKETING.TESTE", { versao: 2 }).expect(200, {
      data: { id: 97, versao: 3, andamento: "Pendente Diretoria" },
    });
    vinculo[0].SETOR = "";
    vinculo[0].NIVEL = "DIRETORIA";
    await parecer("DIRETOR.TESTE", { ...evento, versao: 3 }).expect(200, {
      data: { id: 97, versao: 4, andamento: "Pendente Conselho" },
    });
    vinculo[0].NIVEL = "";
    await parecer("CONSELHO.TESTE", { versao: 4, acao: "aprovar" }).expect(
      200,
      { data: { id: 97, versao: 5, andamento: "Aprovado" } },
    );

    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("DT_FINALIZACAO = SYSDATE"),
      expect.objectContaining({
        autor: "FUNCIONARIO TESTE",
        andamento: "Aprovado",
      }),
      expect.anything(),
    );
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO DBACRESSEM.PATROCINIO_HISTORICO"),
      expect.objectContaining({
        acao: "APROVACAO",
        etapa: "CONSELHO",
        anterior: "Pendente Conselho",
        versao: 5,
        login: "CONSELHO.TESTE",
      }),
      expect.anything(),
    );
    expect(commit).toHaveBeenCalledTimes(4);
  });

  it("respeita a etapa, a versão e o perfil, inclusive para o Suporte", async () => {
    vinculo = [
      {
        ID: "55",
        NOME: "FUNCIONARIO TESTE",
        NIVEL: "GERÊNCIA",
        SETOR: "",
        MARKETING_HERDADO: 0,
      },
    ];
    await parecer("SUPORTE.TESTE", { acao: "reprovar" }, [
      AD_GROUPS.SUPORTE,
    ]).expect(403);
    await parecer("CONSELHO.TESTE", { acao: "aprovar" }).expect(403);
    await parecer("GERENTE.TESTE", { versao: 2 }).expect(409);
    await parecer("GERENTE.TESTE", { andamento: "Aprovado" }).expect(400);
    vinculado = true;
    await parecer("GERENTE.TESTE").expect(400);
    await parecer("GERENTE.TESTE", {
      texto: "á".repeat(286),
      responsavelEvento: "Evento",
      sugestoesParticipantes: "Equipe",
    }).expect(400);
    conflito = true;
    await parecer("GERENTE.TESTE", {
      responsavelEvento: "Evento",
      sugestoesParticipantes: "Equipe",
    }).expect(409);
    autorizado = false;
    await parecer("COLEGA.TESTE").expect(404);

    expect(commit).not.toHaveBeenCalled();
    expect(rollback).toHaveBeenCalled();
    expect(
      execute.mock.calls.some(([sql]) => sql.includes("INSERT INTO")),
    ).toBe(false);
  });

  it("permite ao Conselho reprovar quando outra área ainda analisa a solicitação", async () => {
    andamento = "Pendente Diretoria";
    await parecer("CONSELHO.TESTE", { acao: "reprovar" }).expect(403);
    vinculo = [
      {
        ID: "55",
        NOME: "FUNCIONARIO TESTE",
        NIVEL: "",
        SETOR: "",
        MARKETING_HERDADO: 0,
      },
    ];
    await parecer("CONSELHO.TESTE", { acao: "reprovar" }).expect(200, {
      data: { id: 97, versao: 2, andamento: "Reprovado" },
    });
    await parecer("CONSELHO.TESTE", { versao: 2, acao: "reprovar" }).expect(
      403,
    );
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("NM_PARECER_CONSELHO"),
      expect.not.objectContaining({ responsavel: expect.anything() }),
      expect.anything(),
    );
  });

  it("encaminha férias ao Marketing com histórico e preserva a regra de devolução", async () => {
    emFerias = true;

    await encaminharPatrociniosDeGerentesEmFerias();

    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("devolucao.TP_ACAO = 'DEVOLUCAO'"),
      expect.objectContaining({
        id: 97,
        andamento: "Pendente Marketing",
        versao: 1,
      }),
      expect.anything(),
    );
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO DBACRESSEM.PATROCINIO_HISTORICO"),
      expect.objectContaining({
        acao: "ENCAMINHAMENTO_AUTOMATICO",
        etapa: "SISTEMA",
        destino: "MARKETING",
        versao: 2,
        observacao: expect.stringContaining("01/12/2026 a 15/12/2026"),
      }),
      expect.anything(),
    );
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it("rejeita sessão ausente, grupo sem acesso e paginação inválida", async () => {
    await request(app).get(base).expect(401);
    await request(app)
      .get(base)
      .set("Cookie", sessao("COLEGA.TESTE", [AD_GROUPS.CNAB240]))
      .expect(403);
    await request(app)
      .get(base + "?limit=1000")
      .set("Cookie", sessao("COLEGA.TESTE"))
      .expect(400);
    expect(execute).not.toHaveBeenCalled();
  });

  it.each([
    {
      login: "SOLICITANTE",
      nivel: "",
      setor: "",
      heranca: 0,
      geral: 0,
      apoio: 0,
    },
    {
      login: "GERENTE",
      nivel: "GERÊNCIA",
      setor: "",
      heranca: 0,
      geral: 0,
      apoio: 0,
    },
    {
      login: "MARKETING",
      nivel: "",
      setor: "MARKETING",
      heranca: 0,
      geral: 1,
      apoio: 0,
    },
    {
      login: "CHEFIA",
      nivel: "GERENCIA",
      setor: "",
      heranca: 1,
      geral: 1,
      apoio: 0,
    },
    {
      login: "DIRETORIA",
      nivel: "DIRETORIA",
      setor: "",
      heranca: 0,
      geral: 1,
      apoio: 0,
    },
    {
      login: "CONSELHO.TESTE",
      nivel: "",
      setor: "",
      heranca: 0,
      geral: 1,
      apoio: 0,
    },
    {
      login: "SUPORTE",
      nivel: "",
      setor: "",
      heranca: 0,
      geral: 0,
      apoio: 1,
    },
  ])(
    "aplica o escopo da sessão para $login",
    async ({ login, nivel, setor, heranca, geral, apoio }) => {
      vinculo = [
        {
          ID: "55",
          NOME: "FUNCIONARIO TESTE",
          NIVEL: nivel,
          SETOR: setor,
          MARKETING_HERDADO: heranca,
        },
      ];
      const grupos = [apoio ? AD_GROUPS.SUPORTE : AD_GROUPS.TODO_MUNDO];

      await request(app)
        .get(base + "?nome=Conselho&ver_todos=1")
        .set("Cookie", sessao(login, grupos))
        .expect(200);

      expect(execute).toHaveBeenCalledWith(
        expect.stringContaining("GROUP BY"),
        expect.objectContaining({
          login,
          visaoGeral: geral,
          gerenteId: "55",
          suporte: apoio,
        }),
        expect.anything(),
      );
      expect(execute).toHaveBeenCalledWith(
        expect.stringContaining("MARKETING_HERDADO"),
        expect.objectContaining({ herdar: 1, exclusoes: ",800," }),
        expect.anything(),
      );
    },
  );

  it("aplica o filtro de status sem alterar os indicadores e ajusta a página disponível", async () => {
    const resposta = await request(app)
      .get(base)
      .query({ pesquisa: "São_%", status: "marketing", page: 9, limit: 10 })
      .set("Cookie", sessao("SOLICITANTE"))
      .expect(200)
      .expect("Cache-Control", "private, no-store");

    expect(resposta.body.data).toMatchObject({
      total: 11,
      page: 2,
      indicadores: { total: 14 },
      itens: [dadosLinha],
    });
    expect(execute).toHaveBeenCalledWith(
      expect.stringContaining("OFFSET :offset"),
      expect.objectContaining({
        termo: "%SAO!_!%%",
        status: "marketing",
        offset: 10,
      }),
      expect.anything(),
    );
  });

  it("exibe os anexos e os pareceres anteriores sem retornar o caminho SMB", async () => {
    const resposta = await request(app)
      .get(base + "/97")
      .set("Cookie", sessao("SOLICITANTE"))
      .expect(200);

    expect(resposta.body.data.anexos).toEqual([
      { tipo: "oficio", nome: "oficio.pdf" },
    ]);
    expect(resposta.body.data.historico[0].pareceresAnteriores).toEqual([
      { etapa: "Gerência", texto: "Parecer do legado" },
    ]);
    expect(resposta.text).not.toContain("servidor.example");
    expect(resposta.body.data).not.toHaveProperty("visaoNegocio");
  });

  it("nega a leitura do detalhe e do PDF antes de acessar o armazenamento", async () => {
    autorizado = false;
    const cookie = sessao("SEM.ACESSO");

    const detalhe = await request(app)
      .get(base + "/97")
      .set("Cookie", cookie)
      .expect(404);
    const anexo = await request(app)
      .get(base + "/97/anexos/oficio")
      .set("Cookie", cookie)
      .expect(404);

    expect(anexo.body).toEqual(detalhe.body);
    expect(localizar).not.toHaveBeenCalled();
  });

  it("baixa apenas o PDF do tipo autorizado e ignora caminhos enviados pelo navegador", async () => {
    const cookie = sessao("SOLICITANTE");
    await request(app)
      .get(base + "/97/anexos/arquivo")
      .set("Cookie", cookie)
      .expect(400);
    await request(app)
      .get(base + "/97/anexos/oficio")
      .query({ caminho: "\\\\externo\\arquivo.pdf" })
      .set("Cookie", cookie)
      .expect(200)
      .expect("Content-Type", /application\/pdf/)
      .expect("Content-Disposition", /attachment;.*oficio\.pdf/);

    expect(localizar).toHaveBeenCalledExactlyOnceWith(
      referencia,
      100 * 1024 * 1024,
    );
  });

  it("recusa caminho com travessia mesmo quando cadastrado no Oracle", async () => {
    caminho = "\\\\servidor.example\\share\\CRM\\PATROCINIO\\..\\oficio.pdf";

    await request(app)
      .get(base + "/97/anexos/oficio")
      .set("Cookie", sessao("SOLICITANTE"))
      .expect(404);
    expect(localizar).not.toHaveBeenCalled();
  });
});
