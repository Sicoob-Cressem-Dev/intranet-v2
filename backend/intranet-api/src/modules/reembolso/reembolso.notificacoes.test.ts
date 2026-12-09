import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../../config/env";
import {
  encaminharPendenciasPorFerias,
  iniciarEncaminhamentoPorFerias,
} from "./reembolso.ferias.service";
import {
  aguardarNotificacoesReembolso,
  publicarNotificacaoReembolso,
} from "./reembolso.notificacoes.service";
import {
  reembolsoRepository,
  type ReembolsoContexto,
} from "./reembolso.repository";

vi.mock("node:os", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:os")>()),
  networkInterfaces: () => ({
    teste: [{ family: "IPv4", internal: false, address: "192.0.2.10" }],
  }),
}));
vi.mock("./reembolso.repository", () => ({
  reembolsoRepository: { consultar: vi.fn(), transacionar: vi.fn() },
}));

const vinculos = {
  idSolicitante: 10,
  idGerencia: 20,
  idGerenciaSuperior: 30,
  idDiretoria: 40,
};

const contexto = {
  detalhar: vi.fn(),
  buscarFuncionarioPorId: vi.fn(),
  buscarFuncionarioPorCpf: vi.fn(),
  listarPendentesEmFerias: vi.fn(),
  aprovadorEmFerias: vi.fn(),
  consultarDecisao: vi.fn(),
  atualizarEtapaPorFerias: vi.fn(),
};

const detalhe = {
  id: 77,
  nome: "Pessoa Teste",
  cpfFinal: "4725",
  cpfCompleto: "52998224725",
  dadosBancarios: { conta: "PROTEGIDA" },
  pareceres: { financeiro: "PARECER PRIVADO" },
  dataIda: "2026-01-05",
  dataVolta: "2026-01-06",
  cidade: "Cidade Teste",
  justificativa: "Visita <externa> & reunião",
  despesas: [{ tipo: "ALIMENTACAO", descricao: "<img src=x>", valor: 1234.56 }],
  total: 1234.56,
  status: "Pendente Gerencia",
};

const configuracao = { ...env };

const fetchSimulado = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.resetAllMocks();
  Object.assign(env, {
    REEMBOLSO_NOTIFICACOES_ATIVAS: true,
    REEMBOLSO_FERIAS_ATIVO: false,
    REEMBOLSO_FINANCEIRO_EMAIL: "financeiro@empresa.example",
    REEMBOLSO_DEBUG_EMAIL: "",
    EMAIL_MODO_TESTE: false,
    EMAIL_DESTINO_TESTE: "",
    EMAIL_ALLOWED_IPS: "192.0.2.10",
    TENANTID: "empresa.example",
    CLIENTID: "cliente-teste",
    CLIENTSECRET: "segredo-ficticio",
    DEPARTAMENTBOX: "intranet@empresa.example",
    FRONTEND_URL: "https://intranet.example",
  });
  vi.stubGlobal("fetch", fetchSimulado);
  contexto.detalhar.mockResolvedValue(detalhe);
  fetchSimulado.mockImplementation(async (input) =>
    String(input).includes("oauth2")
      ? Response.json({ access_token: "token-ficticio" })
      : new Response(null, { status: 202 }),
  );
  vi.mocked(reembolsoRepository.consultar).mockImplementation(async (acao) =>
    acao(contexto as unknown as ReembolsoContexto),
  );
  vi.mocked(reembolsoRepository.transacionar).mockImplementation(async (acao) =>
    acao(contexto as unknown as ReembolsoContexto),
  );
  contexto.buscarFuncionarioPorId.mockImplementation(async (id: number) => ({
    ID_FUNCIONARIO: id,
    EMAIL: `pessoa${id}@empresa.example`,
  }));
});

afterEach(async () => {
  await aguardarNotificacoesReembolso();
  Object.assign(env, configuracao);
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function mensagensGraph() {
  return fetchSimulado.mock.calls
    .filter(([url]) => String(url).endsWith("/sendMail"))
    .map(([, init]) => JSON.parse(String(init?.body)).message);
}

describe("Notificações de reembolso", () => {
  it("mantém o envio desativado por configuração e bloqueia host fora da lista", async () => {
    env.REEMBOLSO_NOTIFICACOES_ATIVAS = false;
    publicarNotificacaoReembolso({ tipo: "cadastro", id: 77 });
    await aguardarNotificacoesReembolso();
    expect(fetchSimulado).not.toHaveBeenCalled();

    env.REEMBOLSO_NOTIFICACOES_ATIVAS = true;
    env.EMAIL_ALLOWED_IPS = "192.0.2.11";
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    publicarNotificacaoReembolso({ tipo: "cadastro", id: 77 });
    await aguardarNotificacoesReembolso();
    expect(fetchSimulado).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledOnce();
  });

  it.each(["cadastro", "reenvio"] as const)(
    "avisa o Financeiro após %s",
    async (tipo) => {
      publicarNotificacaoReembolso({ tipo, id: 77 });
      await aguardarNotificacoesReembolso();
      expect(mensagensGraph()).toEqual([
        expect.objectContaining({
          toRecipients: [
            { emailAddress: { address: "financeiro@empresa.example" } },
          ],
          body: expect.objectContaining({
            contentType: "HTML",
            content: expect.stringContaining(
              "/gerenciamento_reembolso?solicitacao=77",
            ),
          }),
        }),
      ]);
      const [mensagem] = mensagensGraph();
      expect(mensagem.subject).toBe(
        tipo === "cadastro"
          ? "Nova solicitação de reembolso #77 - PESSOA TESTE"
          : "Solicitação de reembolso #77 reenviada pelo funcionário",
      );
      const html = mensagem.body.content;
      expect(html).toContain("background:#00AE9D");
      expect(html).toContain("Despesas informadas");
      expect(html).toContain("05/01/2026");
      expect(html).toContain("Visita &lt;externa&gt; &amp; reunião");
      expect(html).toContain("&lt;img src=x&gt;");
      expect(html).toContain("***.***.*47-25");
      expect(html).not.toMatch(/<img|52998224725|PROTEGIDA|PARECER PRIVADO/);
      expect(html.match(/R\$\s1\.234,56/g)).toHaveLength(2);
    },
  );

  it.each([false, true])(
    "avisa somente o próximo aprovador com modo de teste %s",
    async (modoTeste) => {
      env.EMAIL_MODO_TESTE = modoTeste;
      env.EMAIL_DESTINO_TESTE = "homologacao@empresa.example";
      publicarNotificacaoReembolso({
        tipo: "decisao",
        id: 77,
        etapa: "financeiro",
        statusAnterior: "Pendente Financeiro",
        acao: "aprovar",
        responsavel: "Pessoa <Teste>",
        status: "Pendente Gerencia",
        vinculos,
        cpf: "52998224725",
      });
      await aguardarNotificacoesReembolso();
      const mensagens = mensagensGraph();
      expect(mensagens).toHaveLength(1);
      const [pendencia] = mensagens;
      expect(pendencia.body.content).toContain("Despesas informadas");
      expect(pendencia.toRecipients[0].emailAddress.address).toBe(
        modoTeste ? "homologacao@empresa.example" : "pessoa20@empresa.example",
      );
      expect(pendencia.subject).toContain("Aguardando sua aprovação");
      expect(JSON.stringify(mensagens)).not.toMatch(
        /52998224725|PARECER PRIVADO/,
      );
      expect(contexto.buscarFuncionarioPorId).toHaveBeenCalledExactlyOnceWith(
        20,
      );
    },
  );

  it("avisa o beneficiário quando há uma pendência para correção", async () => {
    publicarNotificacaoReembolso({
      tipo: "decisao",
      id: 77,
      etapa: "financeiro",
      statusAnterior: "Pendente Financeiro",
      acao: "devolver",
      responsavel: "Pessoa <Teste>",
      status: "Pendente Funcionario",
      vinculos,
      cpf: "52998224725",
    });
    await aguardarNotificacoesReembolso();
    expect(mensagensGraph()).toEqual([
      expect.objectContaining({
        toRecipients: [
          { emailAddress: { address: "pessoa10@empresa.example" } },
        ],
        subject: "Reembolso #77 - Pendente Funcionario",
        body: expect.objectContaining({
          content: expect.stringContaining("Pessoa &lt;Teste&gt;"),
        }),
      }),
    ]);
  });

  it("dá ciência da reprovação pela Gerência Superior à Gerência e ao Financeiro", async () => {
    publicarNotificacaoReembolso({
      tipo: "decisao",
      id: 77,
      etapa: "gerenciaSuperior",
      statusAnterior: "Pendente Gerencia Superior",
      acao: "reprovar",
      responsavel: "Gerência Superior Teste",
      status: "Reprovado",
      vinculos,
      cpf: null,
    });
    await aguardarNotificacoesReembolso();
    const [mensagem] = mensagensGraph();
    expect(
      mensagem.toRecipients.map(
        (item: { emailAddress: { address: string } }) =>
          item.emailAddress.address,
      ),
    ).toEqual(["pessoa20@empresa.example", "financeiro@empresa.example"]);
  });

  it.each([false, true])(
    "avisa a aprovação com modo de teste %s e mantém a orientação do legado",
    async (modoTeste) => {
      env.EMAIL_MODO_TESTE = modoTeste;
      env.EMAIL_DESTINO_TESTE = "homologacao@empresa.example";
      publicarNotificacaoReembolso({
        tipo: "decisao",
        id: 77,
        etapa: "diretoria",
        statusAnterior: "Pendente Diretoria",
        acao: "aprovar",
        responsavel: "Diretoria Teste",
        status: "Aprovado",
        vinculos,
        cpf: null,
      });
      await aguardarNotificacoesReembolso();
      expect(mensagensGraph()).toEqual([
        expect.objectContaining({
          toRecipients: (modoTeste
            ? ["homologacao@empresa.example"]
            : ["pessoa10@empresa.example", "financeiro@empresa.example"]
          ).map((address) => ({ emailAddress: { address } })),
          body: expect.objectContaining({
            content: expect.stringContaining("48 horas"),
          }),
        }),
      ]);
    },
  );

  it("avisa somente o Financeiro quando a conclusão é registrada", async () => {
    contexto.detalhar.mockResolvedValue({
      ...detalhe,
      status: "Aprovado",
      concluido: true,
    });
    publicarNotificacaoReembolso({ tipo: "conclusao", id: 77 });
    await aguardarNotificacoesReembolso();
    expect(mensagensGraph()).toEqual([
      expect.objectContaining({
        toRecipients: [
          { emailAddress: { address: "financeiro@empresa.example" } },
        ],
        subject: "Reembolso #77 - Concluído pelo Financeiro",
        body: expect.objectContaining({
          content: expect.stringContaining(
            "A conclusão financeira desta solicitação foi registrada.",
          ),
        }),
      }),
    ]);
  });
});

describe("Encaminhamento por férias", () => {
  beforeEach(() => {
    contexto.detalhar.mockResolvedValue({
      ...detalhe,
      status: "Pendente Diretoria",
    });
    contexto.listarPendentesEmFerias
      .mockResolvedValueOnce([77])
      .mockResolvedValue([]);
    contexto.consultarDecisao.mockResolvedValue({
      ...vinculos,
      status: "Pendente Gerencia Superior",
      concluido: 0,
      versao: "8520",
    });
    contexto.aprovadorEmFerias.mockImplementation(
      async (id: number) => id === 30,
    );
    contexto.atualizarEtapaPorFerias.mockResolvedValue(true);
  });

  it("revalida sob bloqueio, encaminha ao aprovador disponível e envia um aviso de pendência", async () => {
    await encaminharPendenciasPorFerias();
    await aguardarNotificacoesReembolso();
    expect(contexto.consultarDecisao).toHaveBeenCalledWith(
      77,
      { tipo: "geral" },
      true,
    );
    expect(contexto.atualizarEtapaPorFerias).toHaveBeenCalledWith(
      77,
      "Pendente Gerencia Superior",
      "Pendente Diretoria",
    );
    expect(contexto.listarPendentesEmFerias.mock.calls).toEqual([[0], [77]]);
    expect(mensagensGraph()).toEqual([
      expect.objectContaining({
        toRecipients: [
          { emailAddress: { address: "pessoa40@empresa.example" } },
        ],
        body: expect.objectContaining({
          content: expect.stringContaining("está em férias"),
        }),
      }),
    ]);
  });

  it("mantém a pendência quando o próximo aprovador também está em férias", async () => {
    contexto.aprovadorEmFerias.mockResolvedValue(true);
    await encaminharPendenciasPorFerias();
    expect(contexto.atualizarEtapaPorFerias).not.toHaveBeenCalled();
    expect(fetchSimulado).not.toHaveBeenCalled();
  });

  it("agenda a rotina para as 06h10 de São Paulo quando habilitada", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-07T09:09:00Z"));
    env.REEMBOLSO_FERIAS_ATIVO = true;
    contexto.listarPendentesEmFerias.mockReset().mockResolvedValue([]);
    const parar = iniciarEncaminhamentoPorFerias();
    try {
      expect(contexto.listarPendentesEmFerias).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(60_000);
      expect(contexto.listarPendentesEmFerias).toHaveBeenCalledOnce();
      await vi.advanceTimersByTimeAsync(120_000);
      expect(contexto.listarPendentesEmFerias).toHaveBeenCalledOnce();
    } finally {
      await parar();
    }
  });
});
