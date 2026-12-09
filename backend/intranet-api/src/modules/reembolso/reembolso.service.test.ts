import { beforeEach, describe, expect, it, vi } from "vitest";
import { AD_GROUPS } from "../../config/ad-groups";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";
import { reembolsoService } from "./reembolso.service";
import { publicarNotificacaoReembolso } from "./reembolso.notificacoes.service";
import {
  reembolsoRepository,
  type ReembolsoContexto,
} from "./reembolso.repository";
import { reembolsoStorage } from "./reembolso.storage";
import type { AuthTokenPayload } from "../auth/auth.types";
import type { SolicitacaoParaDecisao } from "./reembolso.types";

vi.mock("./reembolso.repository", () => ({
  reembolsoRepository: { consultar: vi.fn(), transacionar: vi.fn() },
}));
vi.mock("./reembolso.notificacoes.service", () => ({
  publicarNotificacaoReembolso: vi.fn(),
}));
vi.mock("./reembolso.storage", async (original) => {
  const actual = await original<typeof import("./reembolso.storage")>();
  return {
    ...actual,
    reembolsoStorage: { salvar: vi.fn(), remover: vi.fn(), localizar: vi.fn() },
  };
});
const user: AuthTokenPayload = {
  sub: "autor.teste",
  nome_completo: "AUTOR TESTE",
  department: "TI",
  physicalDeliveryOfficeName: "SEDE",
  email: "",
  ramal: "",
  grupos: [],
};

const dados = {
  cpfFuncionario: "52998224725",
  dataIda: "2026-01-02",
  dataVolta: "2026-01-03",
  justificativa: "Teste",
  cidade: "CIDADE TESTE",
  contaCorrente: "123-4",
  despesas: [{ tipo: "ALIMENTACAO", descricao: "Teste", valor: 20 }],
};

const file = {
  originalname: "teste.pdf",
  mimetype: "application/pdf",
  buffer: Buffer.from("%PDF-1.7\nteste"),
} as Express.Multer.File;

const contexto = {
  listar: vi.fn(),
  detalhar: vi.fn(),
  consultarDecisao: vi.fn(),
  gravarDecisao: vi.fn(),
  registrarConclusao: vi.fn(),
  aprovadorEmFerias: vi.fn(),
  verificarEdicao: vi.fn(),
  consultarEdicao: vi.fn(),
  atualizarSolicitacao: vi.fn(),
  corrigirDespesas: vi.fn(),
  opcoes: vi.fn(),
  buscarFuncionarioPorCpf: vi.fn(),
  buscarFuncionarioPorId: vi.fn(),
  buscarFuncionarioPorLogin: vi.fn(),
  buscarFuncionarioPorEmail: vi.fn(),
  inserir: vi.fn(),
  buscarComprovante: vi.fn(),
};

describe("Opções do cadastro de reembolso", () => {
  const sessao = { ...user, email: " autor.teste@empresa.example " };
  const cadastroSemLogin = {
    ID_FUNCIONARIO: 1,
    NM_LOGIN: null,
    NM_FUNCIONARIO: "AUTOR TESTE",
    NR_CPF: dados.cpfFuncionario,
    NR_CONTA_CORRENTE: dados.contaCorrente,
  };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(reembolsoRepository.consultar).mockImplementation(async (acao) =>
      acao(contexto as ReembolsoContexto),
    );
    contexto.opcoes.mockResolvedValue({ cidades: [], tiposDespesa: [] });
  });

  it("retorna nome, CPF e conta corrente do funcionário vinculado ao login da sessão", async () => {
    contexto.buscarFuncionarioPorLogin.mockResolvedValue({
      ID_FUNCIONARIO: 1,
      NM_FUNCIONARIO: " SOLICITANTE TESTE ",
      NR_CPF: "529.982.247-25",
      NR_CONTA_CORRENTE: " 00123-4 ",
    });

    const { solicitante } = await reembolsoService.opcoes(sessao);

    expect(contexto.buscarFuncionarioPorLogin).toHaveBeenCalledWith(
      "AUTOR.TESTE",
    );
    expect(solicitante).toEqual({
      cpf: dados.cpfFuncionario,
      nome: "SOLICITANTE TESTE",
      contaCorrente: "00123-4",
    });
    expect(contexto.buscarFuncionarioPorEmail).not.toHaveBeenCalled();
  });

  it("localiza pelo e-mail da sessão quando o cadastro ativo está sem login e o nome confere", async () => {
    contexto.buscarFuncionarioPorLogin.mockResolvedValue(null);
    contexto.buscarFuncionarioPorEmail.mockResolvedValue(cadastroSemLogin);

    const { solicitante } = await reembolsoService.opcoes(sessao);

    expect(contexto.buscarFuncionarioPorEmail).toHaveBeenCalledWith(
      sessao.email.trim(),
    );
    expect(solicitante).toEqual({
      cpf: dados.cpfFuncionario,
      nome: "AUTOR TESTE",
      contaCorrente: dados.contaCorrente,
    });
  });

  it("mantém o nome e o CPF preenchidos quando o funcionário não tem conta cadastrada", async () => {
    contexto.buscarFuncionarioPorLogin.mockResolvedValue({
      ...cadastroSemLogin,
      NM_LOGIN: sessao.sub,
      NR_CONTA_CORRENTE: null,
    });

    await expect(reembolsoService.opcoes(sessao)).resolves.toMatchObject({
      solicitante: {
        cpf: dados.cpfFuncionario,
        nome: "AUTOR TESTE",
        contaCorrente: "",
      },
    });
  });

  it("preenche a conta na busca pelo próprio CPF com identidade confirmada pelo e-mail", async () => {
    contexto.buscarFuncionarioPorLogin.mockResolvedValue(null);
    contexto.buscarFuncionarioPorEmail.mockResolvedValue(cadastroSemLogin);
    contexto.buscarFuncionarioPorCpf.mockResolvedValue(cadastroSemLogin);

    await expect(
      reembolsoService.funcionario(dados.cpfFuncionario, sessao),
    ).resolves.toEqual({
      id: 1,
      cpf: dados.cpfFuncionario,
      nome: cadastroSemLogin.NM_FUNCIONARIO,
      contaCorrente: dados.contaCorrente,
    });
  });

  it.each([
    { grupo: AD_GROUPS.TODO_MUNDO, contaCorrente: null },
    { grupo: AD_GROUPS.SUPORTE, contaCorrente: null },
    { grupo: AD_GROUPS.FINANCEIRO, contaCorrente: dados.contaCorrente },
  ])(
    "filtra os dados bancários de outra pessoa para $grupo",
    async ({ grupo, contaCorrente }) => {
      contexto.buscarFuncionarioPorLogin.mockResolvedValue({
        ID_FUNCIONARIO: 2,
      });
      contexto.buscarFuncionarioPorCpf.mockResolvedValue(cadastroSemLogin);

      await expect(
        reembolsoService.funcionario(dados.cpfFuncionario, {
          ...sessao,
          grupos: [grupo],
        }),
      ).resolves.toEqual({
        id: 1,
        cpf: dados.cpfFuncionario,
        nome: cadastroSemLogin.NM_FUNCIONARIO,
        contaCorrente,
      });
    },
  );

  it.each([
    { ...cadastroSemLogin, NM_FUNCIONARIO: "OUTRA PESSOA TESTE" },
    { ...cadastroSemLogin, NM_LOGIN: "OUTRO.LOGIN" },
  ])(
    "mantém a busca manual quando o cadastro encontrado pelo e-mail diverge da sessão",
    async (cadastro) => {
      contexto.buscarFuncionarioPorLogin.mockResolvedValue(null);
      contexto.buscarFuncionarioPorEmail.mockResolvedValue(cadastro);

      await expect(reembolsoService.opcoes(sessao)).resolves.toMatchObject({
        solicitante: null,
      });
    },
  );

  it("mantém a busca manual quando o e-mail corresponde a mais de um cadastro", async () => {
    contexto.buscarFuncionarioPorLogin.mockResolvedValue(null);
    contexto.buscarFuncionarioPorEmail.mockRejectedValue(
      new AppError(409, "Cadastro ambíguo."),
    );

    await expect(reembolsoService.opcoes(sessao)).resolves.toMatchObject({
      solicitante: null,
    });
  });

  it("permite carregar as opções quando o funcionário não foi encontrado ou há duplicidade", async () => {
    contexto.buscarFuncionarioPorLogin
      .mockResolvedValueOnce(null)
      .mockRejectedValueOnce(new AppError(409, "Cadastro ambíguo."));

    await expect(reembolsoService.opcoes(user)).resolves.toMatchObject({
      solicitante: null,
    });
    await expect(reembolsoService.opcoes(user)).resolves.toMatchObject({
      solicitante: null,
    });
  });
});

describe("Relatório protegido de reembolso", () => {
  const financeiro = { ...user, grupos: [AD_GROUPS.FINANCEIRO] };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(reembolsoRepository.consultar).mockImplementation(async (acao) =>
      acao(contexto as ReembolsoContexto),
    );
    contexto.detalhar.mockResolvedValue({
      id: 15,
      status: "Aprovado",
      concluido: true,
      cpfFinal: "4725",
      cpfCompleto: "52998224725",
      dataConclusao: "2026-12-07",
      versao: "4001",
    });
  });

  it("isola o CPF completo no relatório do Financeiro", async () => {
    const detalhe = await reembolsoService.detalhar(15, financeiro);
    expect(detalhe).toMatchObject({ podeImprimir: true, cpfFinal: "4725" });
    expect(detalhe).not.toHaveProperty("cpfCompleto");
    await expect(
      reembolsoService.imprimir(15, financeiro),
    ).resolves.toMatchObject({
      cpfCompleto: "52998224725",
      dataConclusao: "2026-12-07",
    });
    expect(contexto.detalhar).toHaveBeenLastCalledWith(
      15,
      { tipo: "geral" },
      {
        financeiro: true,
        login: "AUTOR.TESTE",
        imprimir: true,
      },
    );
  });

  it("condiciona o relatório ao Financeiro e à aprovação", async () => {
    await expect(
      reembolsoService.imprimir(15, { ...user, grupos: [AD_GROUPS.SUPORTE] }),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(contexto.detalhar).not.toHaveBeenCalled();
    contexto.detalhar.mockResolvedValue(null);
    await expect(
      reembolsoService.imprimir(15, financeiro),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("Conclusão financeira do reembolso", () => {
  const financeiro = { ...user, grupos: [AD_GROUPS.FINANCEIRO] };
  const aprovado: SolicitacaoParaDecisao = {
    status: "Aprovado",
    concluido: 0,
    versao: "4001",
    cpf: "52998224725",
    loginAbertura: "OUTRA.PESSOA",
    nomeAbertura: "Outra Pessoa",
    idSolicitante: 12,
    idGerencia: 20,
    idGerenciaSuperior: 30,
    idDiretoria: 40,
  };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(reembolsoRepository.consultar).mockImplementation(async (acao) =>
      acao(contexto as ReembolsoContexto),
    );
    vi.mocked(reembolsoRepository.transacionar).mockImplementation(
      async (acao) => acao(contexto as ReembolsoContexto),
    );
    contexto.consultarDecisao.mockResolvedValue(aprovado);
    contexto.detalhar.mockResolvedValue({
      id: 15,
      status: "Aprovado",
      concluido: false,
      versao: "4001",
      dataConclusao: null,
    });
  });

  it("libera a conclusão somente para o Financeiro que pode atuar", async () => {
    await expect(
      reembolsoService.detalhar(15, financeiro),
    ).resolves.toMatchObject({
      conclusao: { versao: "4001" },
      decisao: null,
      dataConclusao: null,
    });
    await expect(
      reembolsoService.detalhar(15, { ...user, grupos: [AD_GROUPS.SUPORTE] }),
    ).resolves.toMatchObject({ conclusao: null });
    await expect(
      reembolsoService.concluir(
        15,
        "4001",
        { ...user, grupos: [AD_GROUPS.SUPORTE] },
        null,
      ),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(reembolsoRepository.transacionar).not.toHaveBeenCalled();
  });

  it.each([
    { loginAbertura: "  autor.teste " },
    { loginAbertura: null, nomeAbertura: "Áutor   Teste" },
  ])(
    "reserva a conclusão a outro analista quando a sessão abriu a solicitação",
    async (abertura) => {
      contexto.consultarDecisao.mockResolvedValue({ ...aprovado, ...abertura });
      await expect(
        reembolsoService.detalhar(15, financeiro),
      ).resolves.toMatchObject({ conclusao: null });
      await expect(
        reembolsoService.concluir(15, "4001", financeiro, null),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(contexto.registrarConclusao).not.toHaveBeenCalled();
    },
  );

  it("registra uma única conclusão e usa o login da sessão para auditoria", async () => {
    contexto.consultarDecisao
      .mockResolvedValueOnce(aprovado)
      .mockResolvedValueOnce({ ...aprovado, concluido: 1, versao: "4002" });

    await expect(
      reembolsoService.concluir(15, "4001", financeiro, "127.0.0.1"),
    ).resolves.toEqual({ id: 15, concluido: true });
    await expect(
      reembolsoService.concluir(15, "4001", financeiro, "127.0.0.1"),
    ).rejects.toMatchObject({
      statusCode: 409,
      message: "A solicitação já foi concluída.",
    });
    expect(contexto.consultarDecisao).toHaveBeenLastCalledWith(
      15,
      { tipo: "geral" },
      true,
    );
    expect(contexto.registrarConclusao).toHaveBeenCalledExactlyOnceWith(15);
    expect(publicarNotificacaoReembolso).toHaveBeenCalledExactlyOnceWith({
      tipo: "conclusao",
      id: 15,
    });
    expect(reembolsoRepository.transacionar).toHaveBeenCalledWith(
      expect.any(Function),
      {
        login: "AUTOR.TESTE",
        acao: "CONCLUIR_REEMBOLSO",
        ip: "127.0.0.1",
      },
    );
  });

  it("não publica o aviso de conclusão quando o commit falha", async () => {
    vi.mocked(reembolsoRepository.transacionar).mockImplementationOnce(
      async (acao) => {
        await acao(contexto as ReembolsoContexto);
        throw new Error("Commit simulado falhou");
      },
    );

    await expect(
      reembolsoService.concluir(15, "4001", financeiro, null),
    ).rejects.toThrow("Commit simulado falhou");
    expect(contexto.registrarConclusao).toHaveBeenCalledOnce();
    expect(publicarNotificacaoReembolso).not.toHaveBeenCalled();
  });

  it.each([
    { status: "Pendente Diretoria" },
    { status: "Reprovado" },
    { versao: "4002" },
  ])(
    "preserva solicitações fora do estado ou da versão exibida",
    async (mudanca) => {
      contexto.consultarDecisao.mockResolvedValue({ ...aprovado, ...mudanca });
      await expect(
        reembolsoService.concluir(15, "4001", financeiro, null),
      ).rejects.toMatchObject({ statusCode: 409 });
      expect(contexto.registrarConclusao).not.toHaveBeenCalled();
    },
  );

  it("mantém a data de uma solicitação já concluída visível no detalhe", async () => {
    contexto.detalhar.mockResolvedValue({
      id: 15,
      status: "Aprovado",
      concluido: true,
      versao: "4002",
      dataConclusao: "2026-10-03",
    });
    await expect(
      reembolsoService.detalhar(15, financeiro),
    ).resolves.toMatchObject({
      conclusao: null,
      concluido: true,
      dataConclusao: "2026-10-03",
      status: "Aprovado",
    });
    expect(contexto.consultarDecisao).not.toHaveBeenCalled();
  });
});

describe("Pareceres e decisões do reembolso", () => {
  const financeiro = { ...user, grupos: [AD_GROUPS.FINANCEIRO] };
  const atual: SolicitacaoParaDecisao = {
    status: "Pendente Financeiro",
    concluido: 0,
    versao: "1234",
    cpf: "52998224725",
    loginAbertura: "OUTRA.PESSOA",
    nomeAbertura: "Outra Pessoa",
    idSolicitante: 12,
    idGerencia: 20,
    idGerenciaSuperior: 30,
    idDiretoria: 40,
  };
  const aprovar = {
    acao: "aprovar" as const,
    parecer: "Documentos conferidos.",
    versao: atual.versao,
  };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(reembolsoRepository.consultar).mockImplementation(
      async (action) => action(contexto as ReembolsoContexto),
    );
    vi.mocked(reembolsoRepository.transacionar).mockImplementation(
      async (action) => action(contexto as ReembolsoContexto),
    );
    contexto.consultarDecisao.mockResolvedValue(atual);
    contexto.buscarFuncionarioPorLogin.mockResolvedValue({
      ID_FUNCIONARIO: 20,
    });
    contexto.buscarFuncionarioPorId.mockImplementation(async (id: number) => ({
      ID_FUNCIONARIO: id,
      NM_NIVEL: id === 40 || id === 94 ? "DIRETORIA" : "GERENCIA",
    }));
    contexto.aprovadorEmFerias.mockResolvedValue(false);
  });

  it("entrega as ações financeiras no detalhe e grava o parecer e o responsável da sessão", async () => {
    contexto.detalhar.mockResolvedValue({
      id: 15,
      status: atual.status,
      versao: atual.versao,
      concluido: false,
    });
    const detalhe = await reembolsoService.detalhar(15, financeiro);
    expect(detalhe.decisao).toMatchObject({
      etapa: "financeiro",
      acoes: ["aprovar", "devolver"],
      versao: atual.versao,
    });
    expect(detalhe).not.toHaveProperty("versao");

    await expect(
      reembolsoService.decidir(15, aprovar, financeiro),
    ).resolves.toEqual({ id: 15, status: "Pendente Gerencia" });
    expect(contexto.consultarDecisao).toHaveBeenLastCalledWith(
      15,
      { tipo: "geral" },
      true,
    );
    expect(contexto.gravarDecisao).toHaveBeenCalledWith(
      expect.objectContaining({
        etapa: "financeiro",
        statusAnterior: "Pendente Financeiro",
        parecer: aprovar.parecer,
        responsavel: user.nome_completo,
      }),
    );
  });

  it("publica após o commit e preserva o fluxo quando a transação falha", async () => {
    vi.mocked(reembolsoRepository.transacionar).mockImplementationOnce(
      async (acao) => {
        await acao(contexto as ReembolsoContexto);
        throw new Error("Commit simulado falhou");
      },
    );
    await expect(
      reembolsoService.decidir(15, aprovar, financeiro),
    ).rejects.toThrow("Commit simulado falhou");
    expect(publicarNotificacaoReembolso).not.toHaveBeenCalled();

    vi.mocked(reembolsoRepository.transacionar).mockImplementationOnce(
      async (acao) => {
        const resultado = await acao(contexto as ReembolsoContexto);
        expect(publicarNotificacaoReembolso).not.toHaveBeenCalled();
        return resultado;
      },
    );
    await reembolsoService.decidir(15, aprovar, financeiro);
    expect(publicarNotificacaoReembolso).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo: "decisao",
        id: 15,
        status: "Pendente Gerencia",
      }),
    );
  });

  it.each([
    { loginAbertura: "autor.teste" },
    { loginAbertura: null, nomeAbertura: "Áutor  Teste" },
  ])(
    "reserva o parecer financeiro a um analista diferente do autor",
    async (autor) => {
      const registro = { ...atual, ...autor };
      contexto.consultarDecisao.mockResolvedValue(registro);
      contexto.detalhar.mockResolvedValue({
        id: 15,
        status: atual.status,
        versao: atual.versao,
        concluido: false,
      });
      expect(
        (await reembolsoService.detalhar(15, financeiro)).decisao,
      ).toBeNull();
      await expect(
        reembolsoService.decidir(15, aprovar, financeiro),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(contexto.gravarDecisao).not.toHaveBeenCalled();
    },
  );

  it("permite devolver para correção mesmo sem aprovadores e restringe a reprovação à etapa de aprovação", async () => {
    const registro = {
      ...atual,
      idGerencia: null,
      idGerenciaSuperior: null,
      idDiretoria: null,
    };
    contexto.consultarDecisao.mockResolvedValue(registro);
    await expect(
      reembolsoService.decidir(
        15,
        { ...aprovar, acao: "devolver" },
        financeiro,
      ),
    ).resolves.toMatchObject({ status: "Pendente Funcionario" });
    await expect(
      reembolsoService.decidir(
        15,
        { ...aprovar, acao: "reprovar" },
        financeiro,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(contexto.gravarDecisao).toHaveBeenCalledOnce();
    expect(contexto.buscarFuncionarioPorId).not.toHaveBeenCalled();
  });

  it.each([
    ["Pendente Gerencia", 20, "Pendente Gerencia Superior"],
    ["Pendente Gerencia Superior", 30, "Pendente Diretoria"],
    ["Pendente Diretoria", 40, "Aprovado"],
  ])(
    "encaminha %s somente pelo aprovador designado",
    async (etapa, id, status) => {
      contexto.consultarDecisao.mockResolvedValue({ ...atual, status: etapa });
      contexto.buscarFuncionarioPorLogin.mockResolvedValue({
        ID_FUNCIONARIO: id,
      });
      await expect(
        reembolsoService.decidir(15, aprovar, user),
      ).resolves.toMatchObject({ status });
    },
  );

  it("permite reprovar na Diretoria sem concluir a solicitação", async () => {
    contexto.consultarDecisao.mockResolvedValue({
      ...atual,
      status: "Pendente Diretoria",
    });
    contexto.buscarFuncionarioPorLogin.mockResolvedValue({
      ID_FUNCIONARIO: 40,
    });
    await expect(
      reembolsoService.decidir(15, { ...aprovar, acao: "reprovar" }, user),
    ).resolves.toMatchObject({ status: "Reprovado" });
  });

  it("mantém a consulta da Secretaria sem delegar a decisão do diretor", async () => {
    const logins = env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS;
    env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS = ["AUTOR.TESTE"];
    contexto.buscarFuncionarioPorLogin.mockResolvedValue(null);
    contexto.consultarDecisao.mockResolvedValue({
      ...atual,
      status: "Pendente Diretoria",
    });
    try {
      await expect(
        reembolsoService.decidir(15, aprovar, user),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(contexto.consultarDecisao).toHaveBeenCalledWith(
        15,
        expect.objectContaining({
          idFuncionario: null,
          loginsSecretaria: ["AUTOR.TESTE"],
        }),
        true,
      );
      expect(contexto.gravarDecisao).not.toHaveBeenCalled();
    } finally {
      env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS = logins;
    }
  });

  it("considera férias e segue para a Diretoria quando as gerências estão em férias", async () => {
    contexto.aprovadorEmFerias.mockImplementation(
      async (id: number) => id !== 40,
    );
    await expect(
      reembolsoService.decidir(15, aprovar, financeiro),
    ).resolves.toMatchObject({ status: "Pendente Diretoria" });
    expect(contexto.aprovadorEmFerias.mock.calls).toEqual([[20], [30], [40]]);
  });

  it("mantém uma etapa atribuída quando todos os aprovadores estão em férias", async () => {
    contexto.aprovadorEmFerias.mockResolvedValue(true);
    await expect(
      reembolsoService.decidir(15, aprovar, financeiro),
    ).resolves.toMatchObject({ status: "Pendente Gerencia" });
  });

  it("recupera a diretoria padrão para um registro histórico sem hierarquia identificada", async () => {
    contexto.consultarDecisao.mockResolvedValue({
      ...atual,
      idSolicitante: null,
      cpf: null,
      idGerencia: null,
      idGerenciaSuperior: null,
      idDiretoria: null,
    });
    await expect(
      reembolsoService.decidir(15, aprovar, financeiro),
    ).resolves.toMatchObject({ status: "Pendente Diretoria" });
    expect(contexto.gravarDecisao).toHaveBeenCalledWith(
      expect.objectContaining({
        vinculos: expect.objectContaining({ idDiretoria: 94 }),
      }),
    );
  });

  it("recupera a Gerência Superior para o gerente que ainda aguarda a triagem financeira", async () => {
    contexto.consultarDecisao.mockResolvedValue({
      ...atual,
      idGerencia: null,
      idGerenciaSuperior: null,
    });
    const equipe = [
      { ID_FUNCIONARIO: 12, NM_NIVEL: "GERENCIA", CD_GERENCIA: 30 },
      { ID_FUNCIONARIO: 30, NM_NIVEL: "GERENCIA SUPERIOR", CD_GERENCIA: 40 },
      { ID_FUNCIONARIO: 40, NM_NIVEL: "DIRETORIA", CD_GERENCIA: null },
    ];
    contexto.buscarFuncionarioPorId.mockImplementation(
      async (id: number) =>
        equipe.find((pessoa) => pessoa.ID_FUNCIONARIO === id) ?? null,
    );

    await expect(
      reembolsoService.decidir(15, aprovar, financeiro),
    ).resolves.toMatchObject({ status: "Pendente Gerencia Superior" });
    expect(contexto.gravarDecisao).toHaveBeenCalledWith(
      expect.objectContaining({
        vinculos: {
          idSolicitante: 12,
          idGerencia: null,
          idGerenciaSuperior: 30,
          idDiretoria: 40,
        },
      }),
    );
  });

  it("encaminha à Diretoria padrão ativa se o funcionário não tiver superiores vinculados", async () => {
    contexto.consultarDecisao.mockResolvedValue({
      ...atual,
      idGerencia: null,
      idGerenciaSuperior: null,
      idDiretoria: null,
    });
    contexto.buscarFuncionarioPorId.mockResolvedValueOnce({
      ID_FUNCIONARIO: atual.idSolicitante,
      NM_NIVEL: "FUNCIONARIO",
      CD_GERENCIA: null,
    });

    await expect(
      reembolsoService.decidir(15, aprovar, financeiro),
    ).resolves.toMatchObject({ status: "Pendente Diretoria" });
    expect(contexto.gravarDecisao).toHaveBeenCalledWith(
      expect.objectContaining({
        vinculos: {
          idSolicitante: 12,
          idGerencia: null,
          idGerenciaSuperior: null,
          idDiretoria: 94,
        },
      }),
    );
  });

  it("mantém o andamento se a versão estiver desatualizada ou faltar aprovador ativo", async () => {
    await expect(
      reembolsoService.decidir(15, { ...aprovar, versao: "1233" }, financeiro),
    ).rejects.toMatchObject({ statusCode: 409 });
    contexto.buscarFuncionarioPorId.mockResolvedValue(null);
    await expect(
      reembolsoService.decidir(15, aprovar, financeiro),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(contexto.gravarDecisao).not.toHaveBeenCalled();
  });
});

describe("Correção e reenvio de solicitação devolvida", () => {
  const cpfFuncionario = dados.cpfFuncionario;
  const atual = {
    id: 15,
    idBeneficiario: 12,
    cpf: cpfFuncionario,
    nome: "Beneficiário",
    dataHoraAbertura: "2026-09-28 09:16:00",
    proprioBeneficiario: true,
    banco: "756",
    agencia: "4317",
    parecerFinanceiro: "Confira as despesas.",
    dados: {
      dataIda: dados.dataIda,
      dataVolta: dados.dataVolta,
      justificativa: dados.justificativa,
      cidade: dados.cidade,
      contaCorrente: dados.contaCorrente,
    },
    despesas: [
      {
        id: 20,
        tipo: "KMS",
        descricao: "Registro histórico",
        valor: 12.34,
        comprovante: "/privado/antigo.pdf",
      },
    ],
  };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(reembolsoRepository.consultar).mockImplementation(
      async (action) => action(contexto as ReembolsoContexto),
    );
    vi.mocked(reembolsoRepository.transacionar).mockImplementation(
      async (action) => action(contexto as ReembolsoContexto),
    );
    contexto.buscarFuncionarioPorLogin.mockResolvedValue({
      ID_FUNCIONARIO: 12,
      NM_FUNCIONARIO: "Beneficiário",
      NR_CPF: cpfFuncionario,
    });
    contexto.consultarEdicao.mockResolvedValue(atual);
    contexto.verificarEdicao.mockResolvedValue(true);
    contexto.opcoes.mockResolvedValue({
      cidades: [dados.cidade],
      tiposDespesa: ["ALIMENTACAO", "KMS"],
    });
    vi.mocked(reembolsoStorage.localizar).mockResolvedValue(
      "/privado/antigo.pdf",
    );
    vi.mocked(reembolsoStorage.salvar).mockResolvedValue("/privado/novo.pdf");
  });

  async function obterEnvio() {
    const edicao = await reembolsoService.carregarEdicao(15, user);
    return {
      ...atual.dados,
      cpfFuncionario,
      versao: edicao.versao,
      despesas: [{ id: 20, novoComprovante: false }],
    };
  }

  it("permite selecionar outro beneficiário na correção sem expor sua conta", async () => {
    contexto.buscarFuncionarioPorCpf.mockResolvedValue({
      ID_FUNCIONARIO: 90,
      NM_FUNCIONARIO: "OUTRO FUNCIONARIO TESTE",
      NR_CPF: "80573369437",
      NR_CONTA_CORRENTE: "1234-5",
    });
    await expect(
      reembolsoService.funcionarioEdicao(15, "80573369437", user),
    ).resolves.toEqual({
      id: 90,
      cpf: "80573369437",
      nome: "OUTRO FUNCIONARIO TESTE",
      contaCorrente: null,
    });
  });

  it("mostra o parecer e a presença do PDF sem expor o caminho e preserva a despesa histórica", async () => {
    const edicao = await reembolsoService.carregarEdicao(15, user);
    expect(edicao).toMatchObject({
      parecerFinanceiro: "Confira as despesas.",
      despesas: [{ id: 20, temComprovante: true }],
    });
    expect(edicao.despesas[0]).not.toHaveProperty("comprovante");
    const envio = await obterEnvio();
    await expect(
      reembolsoService.reenviar(15, envio, [], user),
    ).resolves.toEqual({
      id: 15,
      status: "Pendente Financeiro",
      total: 12.34,
    });
    expect(contexto.verificarEdicao).toHaveBeenCalledWith(
      15,
      expect.objectContaining({ idFuncionario: 12 }),
      true,
    );
    expect(contexto.atualizarSolicitacao).toHaveBeenCalledWith(
      15,
      envio,
      undefined,
    );
    expect(contexto.corrigirDespesas).toHaveBeenCalledWith(
      15,
      atual.despesas,
      [20],
    );
    expect(reembolsoStorage.salvar).not.toHaveBeenCalled();
  });

  it("impede uma segunda atualização quando a versão mudou", async () => {
    const envio = await obterEnvio();
    contexto.consultarEdicao.mockResolvedValue({
      ...atual,
      parecerFinanceiro: "Solicitação devolvida novamente.",
    });
    await expect(
      reembolsoService.reenviar(15, envio, [], user),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(contexto.atualizarSolicitacao).not.toHaveBeenCalled();
  });

  it("não transforma visibilidade geral em direito de reenvio", async () => {
    const envio = await obterEnvio();
    contexto.verificarEdicao.mockResolvedValue(false);
    const financeiro = { ...user, grupos: [AD_GROUPS.FINANCEIRO] };
    await expect(
      reembolsoService.reenviar(15, envio, [], financeiro),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(contexto.verificarEdicao).toHaveBeenCalledWith(
      15,
      expect.objectContaining({ tipo: "vinculado" }),
      true,
    );
    expect(contexto.atualizarSolicitacao).not.toHaveBeenCalled();
  });

  it("recusa reaproveitar despesas de outra solicitação", async () => {
    const envio = await obterEnvio();
    envio.despesas[0].id = 99;
    await expect(
      reembolsoService.reenviar(15, envio, [], user),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(reembolsoStorage.localizar).not.toHaveBeenCalled();
    expect(contexto.atualizarSolicitacao).not.toHaveBeenCalled();
  });

  it("remove apenas o arquivo novo em caso de falha da atualização", async () => {
    const envio = await obterEnvio();
    envio.despesas[0].novoComprovante = true;
    contexto.corrigirDespesas.mockRejectedValue(new Error("Falha simulada"));
    await expect(
      reembolsoService.reenviar(15, envio, [file], user),
    ).rejects.toThrow("Falha simulada");
    expect(reembolsoStorage.salvar).toHaveBeenCalledExactlyOnceWith(
      file,
      atual.nome,
      atual.dataHoraAbertura,
    );
    expect(reembolsoStorage.remover).toHaveBeenCalledWith([
      "/privado/novo.pdf",
    ]);
  });

  it("preserva o PDF novo se a confirmação do commit for incerta", async () => {
    const envio = await obterEnvio();
    envio.despesas[0].novoComprovante = true;
    vi.mocked(reembolsoRepository.transacionar).mockImplementation(
      async (action) => {
        await action(contexto as ReembolsoContexto);
        throw new Error("Não foi possível confirmar o commit");
      },
    );
    await expect(
      reembolsoService.reenviar(15, envio, [file], user),
    ).rejects.toThrow("Não foi possível confirmar o commit");
    expect(reembolsoStorage.remover).not.toHaveBeenCalled();
  });

  it("libera correção pela Secretaria no seu escopo sem permitir transferir para outro setor", async () => {
    const anteriores = env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS;
    env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS = ["AUTOR.TESTE"];
    contexto.consultarEdicao.mockResolvedValue({
      ...atual,
      proprioBeneficiario: false,
    });
    contexto.buscarFuncionarioPorCpf.mockResolvedValue({
      ID_FUNCIONARIO: 90,
      NM_LOGIN: "FUNCIONARIO.TESTE",
      NM_NIVEL: null,
    });

    try {
      const envio = await obterEnvio();
      await expect(
        reembolsoService.reenviar(
          15,
          { ...envio, cpfFuncionario: "11144477735" },
          [],
          user,
        ),
      ).rejects.toMatchObject({ statusCode: 403 });
      await expect(
        reembolsoService.reenviar(15, envio, [], user),
      ).resolves.toMatchObject({ id: 15 });
      expect(contexto.verificarEdicao).toHaveBeenLastCalledWith(
        15,
        expect.objectContaining({
          loginsSecretaria: ["AUTOR.TESTE"],
        }),
        true,
      );
    } finally {
      env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS = anteriores;
    }
  });
});

describe("Orquestração do cadastro", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(reembolsoRepository.transacionar).mockImplementation(
      async (action) => action(contexto as ReembolsoContexto),
    );
    vi.mocked(reembolsoRepository.consultar).mockImplementation(
      async (action) => action(contexto as ReembolsoContexto),
    );
    contexto.opcoes.mockResolvedValue({
      cidades: ["CIDADE TESTE"],
      tiposDespesa: ["ALIMENTACAO", "KMS"],
    });
    contexto.buscarFuncionarioPorCpf.mockResolvedValue({
      ID_FUNCIONARIO: 1,
      NM_FUNCIONARIO: "BENEFICIARIO",
      NR_CPF: dados.cpfFuncionario,
      CD_GERENCIA: null,
      NM_NIVEL: "FUNCIONARIO",
    });
    contexto.inserir.mockResolvedValue({ id: 1 });
    vi.mocked(reembolsoStorage.salvar).mockResolvedValue("/privado/teste.pdf");
  });

  it("usa o autor da sessão e persiste despesas na mesma transação", async () => {
    await reembolsoService.cadastrar(dados, [file], user);
    expect(contexto.inserir).toHaveBeenCalledWith(
      expect.objectContaining({
        autor: { login: "autor.teste", nome: "AUTOR TESTE" },
        despesas: [
          expect.objectContaining({
            valor: 20,
            comprovante: "/privado/teste.pdf",
          }),
        ],
      }),
    );
    expect(reembolsoStorage.remover).not.toHaveBeenCalled();
  });

  it("remove comprovantes novos quando a inserção falha antes do commit", async () => {
    contexto.inserir.mockRejectedValue(new Error("Falha simulada"));
    await expect(
      reembolsoService.cadastrar(dados, [file], user),
    ).rejects.toThrow("Falha simulada");
    expect(reembolsoStorage.remover).toHaveBeenCalledWith([
      "/privado/teste.pdf",
    ]);
  });

  it("preserva os comprovantes do cadastro quando o resultado do commit é incerto", async () => {
    vi.mocked(reembolsoRepository.transacionar).mockImplementationOnce(
      async (acao) => {
        await acao(contexto as ReembolsoContexto);
        throw new Error("Não foi possível confirmar o commit");
      },
    );

    await expect(
      reembolsoService.cadastrar(dados, [file], user),
    ).rejects.toThrow("Não foi possível confirmar o commit");
    expect(contexto.inserir).toHaveBeenCalledOnce();
    expect(reembolsoStorage.remover).not.toHaveBeenCalled();
    expect(publicarNotificacaoReembolso).not.toHaveBeenCalled();
  });

  it("remove o primeiro comprovante se o armazenamento do segundo falhar", async () => {
    vi.mocked(reembolsoStorage.salvar)
      .mockResolvedValueOnce("/privado/primeiro.pdf")
      .mockRejectedValueOnce(new Error("Disco indisponível"));
    await expect(
      reembolsoService.cadastrar(
        { ...dados, despesas: [...dados.despesas, ...dados.despesas] },
        [file, file],
        user,
      ),
    ).rejects.toThrow();
    expect(contexto.inserir).not.toHaveBeenCalled();
    expect(reembolsoStorage.remover).toHaveBeenCalledWith([
      "/privado/primeiro.pdf",
    ]);
  });

  it("exige um comprovante por despesa", async () => {
    await expect(
      reembolsoService.cadastrar(dados, [], user),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(reembolsoRepository.transacionar).not.toHaveBeenCalled();
  });

  it.each([
    { cidade: "INEXISTENTE" },
    { despesas: [{ tipo: "TIPO INEXISTENTE", descricao: "Teste", valor: 20 }] },
  ])("valida referências no servidor", async (changes) => {
    await expect(
      reembolsoService.cadastrar({ ...dados, ...changes }, [file], user),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(reembolsoStorage.salvar).not.toHaveBeenCalled();
  });

  it("recusa datas futuras antes de gravar arquivos", async () => {
    await expect(
      reembolsoService.cadastrar(
        { ...dados, dataVolta: "2099-01-01" },
        [file],
        user,
      ),
    ).rejects.toMatchObject({ statusCode: 400 });
    expect(reembolsoStorage.salvar).not.toHaveBeenCalled();
  });
});

describe("Escopo da consulta de solicitações", () => {
  const query = { page: 1, limit: 10 };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(reembolsoRepository.consultar).mockImplementation(
      async (action) => action(contexto as ReembolsoContexto),
    );
    contexto.buscarFuncionarioPorLogin.mockResolvedValue({
      ID_FUNCIONARIO: 12,
      NM_FUNCIONARIO: " Pessoa Teste ",
      NR_CPF: "000.000.000-00",
    });
  });

  it.each([AD_GROUPS.FINANCEIRO, AD_GROUPS.SUPORTE])(
    "%s possui consulta geral sem ampliar o perfil pelo cadastro do funcionário",
    async (grupo) => {
      await reembolsoService.listar(query, { ...user, grupos: [grupo] });

      expect(contexto.listar).toHaveBeenCalledWith(query, { tipo: "geral" });
      expect(contexto.buscarFuncionarioPorLogin).not.toHaveBeenCalled();
    },
  );

  it("restringe a consulta aos vínculos da identidade autenticada", async () => {
    await reembolsoService.listar(query, {
      ...user,
      nome_completo: "Nome diferente no AD",
      grupos: [AD_GROUPS.TODO_MUNDO],
    });

    expect(contexto.buscarFuncionarioPorLogin).toHaveBeenCalledWith(
      "AUTOR.TESTE",
    );
    expect(contexto.listar).toHaveBeenCalledWith(query, {
      tipo: "vinculado",
      login: "AUTOR.TESTE",
      idFuncionario: 12,
      cpfFuncionario: "00000000000",
      nomeLegado: "PESSOA TESTE",
      loginsSecretaria: [],
    });
  });

  it("autoriza a Secretaria pelo login da sessão mesmo sem vínculo no Oracle", async () => {
    const anteriores = env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS;
    env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS = ["AUTOR.TESTE", "OUTRO.TESTE"];
    try {
      await reembolsoService.listar(query, user);
      expect(contexto.listar).toHaveBeenLastCalledWith(
        query,
        expect.objectContaining({
          tipo: "vinculado",
          idFuncionario: 12,
          loginsSecretaria: ["AUTOR.TESTE", "OUTRO.TESTE"],
        }),
      );

      contexto.buscarFuncionarioPorLogin.mockResolvedValue(null);
      await reembolsoService.listar(query, user);
      expect(contexto.listar).toHaveBeenLastCalledWith(query, {
        tipo: "vinculado",
        login: "AUTOR.TESTE",
        idFuncionario: null,
        cpfFuncionario: null,
        nomeLegado: null,
        loginsSecretaria: ["AUTOR.TESTE", "OUTRO.TESTE"],
      });

      await reembolsoService.listar(query, { ...user, sub: "fora.da.lista" });
      expect(contexto.listar).toHaveBeenLastCalledWith(
        query,
        expect.objectContaining({
          login: "FORA.DA.LISTA",
          loginsSecretaria: [],
        }),
      );
    } finally {
      env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS = anteriores;
    }
  });

  it("aplica o mesmo escopo da lista ao detalhe e ao download da Secretaria", async () => {
    const anteriores = env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS;
    env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS = ["AUTOR.TESTE"];
    contexto.buscarFuncionarioPorLogin.mockResolvedValue(null);
    contexto.detalhar.mockResolvedValue({ id: 1, despesas: [] });
    contexto.buscarComprovante.mockResolvedValue("/privado/recibo.pdf");
    vi.mocked(reembolsoStorage.localizar).mockResolvedValue(
      "/privado/recibo.pdf",
    );

    try {
      await reembolsoService.listar(query, user);
      const escopo = contexto.listar.mock.calls[0][1];
      await expect(reembolsoService.detalhar(1, user)).resolves.toMatchObject({
        id: 1,
      });
      await expect(
        reembolsoService.comprovante(1, 2, user),
      ).resolves.toMatchObject({ nome: "recibo.pdf" });
      expect(escopo.loginsSecretaria).toEqual(["AUTOR.TESTE"]);
      expect(contexto.detalhar).toHaveBeenCalledWith(1, escopo, {
        financeiro: false,
        login: "AUTOR.TESTE",
      });
      expect(contexto.buscarComprovante).toHaveBeenCalledWith(1, 2, escopo);
    } finally {
      env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS = anteriores;
    }
  });

  it("responde com 404 quando não há solicitação ou comprovante no escopo", async () => {
    contexto.detalhar.mockResolvedValue(null);
    contexto.buscarComprovante.mockResolvedValue(null);

    await expect(reembolsoService.detalhar(1, user)).rejects.toMatchObject({
      statusCode: 404,
    });
    await expect(
      reembolsoService.comprovante(1, 2, user),
    ).rejects.toMatchObject({ statusCode: 404 });
    expect(reembolsoStorage.localizar).not.toHaveBeenCalled();
  });

  it.each([
    [AD_GROUPS.FINANCEIRO, true],
    [AD_GROUPS.SUPORTE, false],
  ])(
    "diferencia acesso geral de acesso financeiro para %s",
    async (grupo, financeiro) => {
      contexto.detalhar.mockResolvedValue({ id: 1 });

      await reembolsoService.detalhar(1, { ...user, grupos: [grupo] });
      expect(contexto.detalhar).toHaveBeenCalledWith(
        1,
        { tipo: "geral" },
        {
          financeiro,
          login: "AUTOR.TESTE",
        },
      );
    },
  );
});
