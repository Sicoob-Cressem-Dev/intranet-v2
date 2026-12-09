import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import jwt from "jsonwebtoken";
import request from "supertest";
import { expect, it, vi } from "vitest";
import { app } from "../../app";
import { AD_GROUPS } from "../../config/ad-groups";
import { env } from "../../config/env";
import { publicarNotificacaoReembolso } from "./reembolso.notificacoes.service";
import { reembolsoRepository } from "./reembolso.repository";
import { nomeComprovante } from "./reembolso.storage";
import {
  cadastro,
  criarPersistenciaSimulada,
  perfis,
  type Perfil,
} from "../../../scripts/reembolso-teste/persistencia";

vi.mock("../../config/env", () => ({
  env: {
    NODE_ENV: "test",
    FRONTEND_URL: "http://localhost:3100",
    REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS: [],
  },
}));

vi.mock("./reembolso.repository", () => ({
  reembolsoRepository: { consultar: vi.fn(), transacionar: vi.fn() },
}));

vi.mock("./reembolso.notificacoes.service", () => ({
  publicarNotificacaoReembolso: vi.fn(),
}));

const idSolicitacao = 1;

const segredo = "segredo-local-do-fluxo-de-reembolso-sem-credenciais-reais";

const pdf = Buffer.from("%PDF-1.4\nComprovante ficticio\n%%EOF\n");

function cookieTeste(perfil: Perfil) {
  const funcionario = perfis[perfil];
  const token = jwt.sign(
    {
      sub: funcionario.NM_LOGIN,
      nome_completo: funcionario.NM_FUNCIONARIO,
      department: "TESTE",
      physicalDeliveryOfficeName: "",
      email: "",
      ramal: "",
      grupos: [
        perfil === "financeiro" ? AD_GROUPS.FINANCEIRO : AD_GROUPS.TODO_MUNDO,
      ],
    },
    segredo,
    { algorithm: "HS256", expiresIn: "5m" },
  );
  return `access_token=${token}`;
}

it("cadastra, devolve, corrige, aprova e conclui com sessões fictícias e comprovante local", async () => {
  const pasta = await mkdtemp(path.join(tmpdir(), "reembolso-fluxo-"));
  const pastaOriginal = env.REEMBOLSO_COMPROVANTES_PATH;
  env.REEMBOLSO_COMPROVANTES_PATH = pasta;
  vi.stubEnv("JWT_SECRET", segredo);
  const contexto = criarPersistenciaSimulada(nomeComprovante);
  vi.mocked(reembolsoRepository.consultar).mockImplementation(async (acao) =>
    acao(contexto),
  );
  vi.mocked(reembolsoRepository.transacionar).mockImplementation(async (acao) =>
    acao(contexto),
  );

  const api = request(app);
  const base = "/v1/reembolsos";
  const detalhe = `${base}/${idSolicitacao}`;

  function consultar(perfil: Perfil, sufixo = "") {
    return api.get(`${detalhe}${sufixo}`).set("Cookie", cookieTeste(perfil));
  }

  function decidir(perfil: Perfil, dados: object) {
    return api
      .post(`${detalhe}/decisao`)
      .set("Cookie", cookieTeste(perfil))
      .set("Origin", env.FRONTEND_URL)
      .send(dados);
  }

  async function registrarDecisao(
    perfil: Exclude<Perfil, "solicitante">,
    acao: "aprovar" | "devolver",
    status: string,
  ) {
    const resposta = await consultar(perfil).expect(200);
    expect(resposta.body.data.decisao).toMatchObject({
      etapa: perfil,
      acoes: expect.arrayContaining([acao]),
    });
    const resultado = await decidir(perfil, {
      acao,
      parecer: `Parecer de ${perfil}`,
      versao: resposta.body.data.decisao.versao,
    }).expect(200);
    expect(resultado.body.data).toMatchObject({ id: idSolicitacao, status });
  }

  try {
    const consultaFuncionario = `${base}/funcionarios/cpf/${cadastro.cpfFuncionario}`;
    const consultaTitular = await api
      .get(consultaFuncionario)
      .set("Cookie", cookieTeste("solicitante"))
      .expect(200);
    expect(consultaTitular.body.data.contaCorrente).toBe(
      cadastro.contaCorrente,
    );

    const consultaTerceiro = await api
      .get(consultaFuncionario)
      .set("Cookie", cookieTeste("gerencia"))
      .expect(200);
    expect(consultaTerceiro.body.data).toEqual({
      id: perfis.solicitante.ID_FUNCIONARIO,
      nome: perfis.solicitante.NM_FUNCIONARIO,
      cpf: cadastro.cpfFuncionario,
      contaCorrente: null,
    });

    const criado = await api
      .post(base)
      .set("Cookie", cookieTeste("solicitante"))
      .set("Origin", env.FRONTEND_URL)
      .field("solicitacao", JSON.stringify(cadastro))
      .attach("comprovantes", pdf, "comprovante.pdf")
      .expect(201);
    expect(criado.body.data).toMatchObject({
      id: idSolicitacao,
      status: "Pendente Financeiro",
      total: 20,
    });
    const idDespesa = criado.body.data.despesas[0].id;

    await decidir("diretoria", {
      acao: "aprovar",
      parecer: "Fora da etapa",
      versao: "1",
    }).expect(403);
    await registrarDecisao("financeiro", "devolver", "Pendente Funcionario");

    const edicao = await consultar("solicitante", "/edicao").expect(200);
    expect(edicao.body.data.parecerFinanceiro).toBe("Parecer de financeiro");
    const reenviado = await api
      .put(`${detalhe}/edicao`)
      .set("Cookie", cookieTeste("solicitante"))
      .set("Origin", env.FRONTEND_URL)
      .field(
        "solicitacao",
        JSON.stringify({
          ...cadastro,
          justificativa: "Viagem corrigida",
          versao: edicao.body.data.versao,
          despesas: [{ id: idDespesa, novoComprovante: false }],
        }),
      )
      .expect(200);
    expect(reenviado.body.data).toMatchObject({
      id: idSolicitacao,
      status: "Pendente Financeiro",
      total: 20,
    });

    await registrarDecisao("financeiro", "aprovar", "Pendente Gerencia");
    await registrarDecisao("gerencia", "aprovar", "Pendente Gerencia Superior");
    await registrarDecisao("gerenciaSuperior", "aprovar", "Pendente Diretoria");
    await registrarDecisao("diretoria", "aprovar", "Aprovado");

    const aprovado = await consultar("financeiro").expect(200);
    const conclusao = await api
      .put(`${detalhe}/concluir`)
      .set("Cookie", cookieTeste("financeiro"))
      .set("Origin", env.FRONTEND_URL)
      .send({ versao: aprovado.body.data.conclusao.versao })
      .expect(200);
    expect(conclusao.body.data).toMatchObject({
      id: idSolicitacao,
      concluido: true,
    });

    const relatorio = await consultar("financeiro", "/impressao").expect(200);
    expect(relatorio.body.data).toMatchObject({
      justificativa: "Viagem corrigida",
      status: "Aprovado",
      concluido: true,
      dataConclusao: "2025-05-14",
      pareceres: { diretoria: "Parecer de diretoria" },
    });
    await consultar("solicitante", "/impressao").expect(403);

    const comprovante = await consultar(
      "solicitante",
      `/comprovantes/${idDespesa}`,
    )
      .expect("Content-Type", /application\/pdf/)
      .expect(200);
    expect(comprovante.body).toEqual(pdf);
    expect(publicarNotificacaoReembolso).toHaveBeenCalledWith({
      tipo: "reenvio",
      id: idSolicitacao,
    });
  } finally {
    vi.unstubAllEnvs();
    env.REEMBOLSO_COMPROVANTES_PATH = pastaOriginal;
    await rm(pasta, { recursive: true, force: true });
  }
});
