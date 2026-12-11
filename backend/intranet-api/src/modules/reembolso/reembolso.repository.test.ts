import { beforeEach, describe, expect, it, vi } from "vitest";
import oracledb from "oracledb";
import {
  restringirContextoHomologacao,
  validarBancoHomologacao,
} from "../../../scripts/reembolso-teste/homologacao";
import { reembolsoRepository } from "./reembolso.repository";
import type {
  EscopoConsultaReembolso,
  PedidoReembolso,
} from "./reembolso.types";

vi.mock("oracledb", () => ({
  default: { getConnection: vi.fn(), OUT_FORMAT_OBJECT: 4002 },
}));
const connection = {
  execute: vi.fn(),
  executeMany: vi.fn(),
  commit: vi.fn(),
  rollback: vi.fn(),
  close: vi.fn(),
};

const getConnection = vi.mocked<() => Promise<oracledb.Connection>>(
  oracledb.getConnection,
);

const pedido: PedidoReembolso = {
  dataHoraAbertura: "2026-09-28 09:16:00",
  dados: {
    cpfFuncionario: "52998224725",
    dataIda: "2026-01-02",
    dataVolta: "2026-01-03",
    justificativa: "Teste",
    cidade: "CIDADE TESTE",
    contaCorrente: "123-4",
    despesas: [{ tipo: "ALIMENTACAO", descricao: "Teste", valor: 20 }],
  },
  funcionario: {
    ID_FUNCIONARIO: 1,
    NM_FUNCIONARIO: "BENEFICIARIO",
    NR_CPF: "52998224725",
    NR_CONTA_CORRENTE: "123-4",
    CD_GERENCIA: null,
    NM_NIVEL: "FUNCIONARIO",
  },
  autor: { login: "autor.teste", nome: "AUTOR TESTE" },
  aprovadores: {
    idSolicitante: 1,
    idGerencia: null,
    idGerenciaSuperior: null,
    idDiretoria: null,
  },
  despesas: [
    {
      tipo: "ALIMENTACAO",
      descricao: "Teste",
      valor: 20,
      comprovante: "/privado/00000000-0000-4000-a000-000000000000_teste.pdf",
    },
  ],
};

describe("Transação Oracle do reembolso", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getConnection.mockResolvedValue(
      connection as unknown as oracledb.Connection,
    );
    connection.execute.mockResolvedValue({ rows: [{ ID: 10 }] });
  });

  it("reserva IDs e grava solicitação/despesas antes de confirmar a mesma conexão", async () => {
    const result = await reembolsoRepository.transacionar((ctx) =>
      ctx.inserir(pedido),
    );
    expect(result).toMatchObject({
      id: 10,
      total: 20,
      status: "Pendente Financeiro",
    });
    expect(connection.execute.mock.calls[0][0]).toContain("LOCK TABLE");
    expect(connection.execute.mock.calls[1][0]).toContain(
      "DESPESA_SOLICITADA IN EXCLUSIVE MODE",
    );
    expect(connection.execute).toHaveBeenCalledWith(
      expect.stringContaining("TO_DATE(:abertura, 'YYYY-MM-DD HH24:MI:SS')"),
      expect.objectContaining({ abertura: pedido.dataHoraAbertura }),
      { autoCommit: false },
    );
    expect(connection.executeMany).toHaveBeenCalledWith(
      expect.any(String),
      [expect.objectContaining({ id: 10, solicitacao: 10, valor: 20 })],
      { autoCommit: false },
    );
    expect(connection.commit).toHaveBeenCalledTimes(1);
    expect(connection.rollback).not.toHaveBeenCalled();
    expect(connection.close).toHaveBeenCalledTimes(1);
  });

  it("sinaliza concorrência quando a reserva expira e encerra a transação", async () => {
    connection.execute.mockRejectedValueOnce(
      Object.assign(new Error("ORA-00054"), { errorNum: 54 }),
    );

    await expect(
      reembolsoRepository.transacionar((ctx) => ctx.inserir(pedido)),
    ).rejects.toMatchObject({ statusCode: 503 });
    expect(connection.executeMany).not.toHaveBeenCalled();
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.rollback).toHaveBeenCalledOnce();
  });

  it("grava a conclusão com data do Oracle e limpa o contexto após o commit", async () => {
    const auditoria = {
      login: "FIN.TESTE",
      acao: "CONCLUIR_REEMBOLSO",
      ip: "127.0.0.1",
    };
    connection.execute
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [[15]] })
      .mockResolvedValueOnce({ rows: [{ status: "Aprovado", versao: "4001" }] })
      .mockResolvedValueOnce({ rowsAffected: 1 })
      .mockResolvedValueOnce({});

    await reembolsoRepository.transacionar(async (ctx) => {
      await ctx.consultarDecisao(15, { tipo: "geral" }, true);
      await ctx.registrarConclusao(15);
    }, auditoria);

    const [
      [iniciar, identidade],
      [bloqueio],
      [leitura],
      [gravacao, binds],
      [limpeza],
    ] = connection.execute.mock.calls;
    expect(iniciar).toContain("DBMS_SESSION.SET_IDENTIFIER(:login)");
    expect(identidade).toEqual(auditoria);
    expect(bloqueio).toContain("FOR UPDATE OF s.DESC_ANDAMENTO WAIT 5");
    expect(leitura).toContain("ORA_ROWSCN");
    expect(gravacao).toContain(
      "SET SN_FINALIZADO = 1, DT_FINALIZADO = TRUNC(SYSDATE)",
    );
    expect(gravacao).toContain("UPPER(TRIM(s.DESC_ANDAMENTO)) = 'APROVADO'");
    expect(gravacao).toContain("NVL(s.SN_FINALIZADO, 0) <> 1");
    expect(binds).toEqual({ id: 15 });
    expect(limpeza).toContain("DBMS_SESSION.CLEAR_IDENTIFIER");
    expect(connection.commit.mock.invocationCallOrder[0]).toBeLessThan(
      connection.execute.mock.invocationCallOrder[4],
    );
    expect(connection.close).toHaveBeenCalledWith();
  });

  it("faz rollback e descarta a conexão quando a limpeza do contexto falha", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    connection.execute
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rowsAffected: 0 })
      .mockRejectedValueOnce(new Error("Falha simulada na limpeza"));
    try {
      await expect(
        reembolsoRepository.transacionar((ctx) => ctx.registrarConclusao(15), {
          login: "FIN.TESTE",
          acao: "CONCLUIR_REEMBOLSO",
          ip: null,
        }),
      ).rejects.toMatchObject({ statusCode: 409 });
      expect(connection.rollback).toHaveBeenCalledOnce();
      expect(connection.commit).not.toHaveBeenCalled();
      expect(connection.close).toHaveBeenCalledWith({ drop: true });
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it("trava a solicitação visível, lê a versão e grava somente o parecer da etapa", async () => {
    const registro = { status: "Pendente Diretoria", versao: "1234" };
    connection.execute
      .mockResolvedValueOnce({ rows: [[10]] })
      .mockResolvedValueOnce({ rows: [registro] })
      .mockResolvedValueOnce({ rowsAffected: 1 });
    const escopo: EscopoConsultaReembolso = {
      tipo: "vinculado",
      login: "DIRETOR.TESTE",
      idFuncionario: 40,
      cpfFuncionario: null,
      nomeLegado: null,
      loginsSecretaria: [],
    };

    await reembolsoRepository.transacionar(async (ctx) => {
      expect(await ctx.consultarDecisao(10, escopo, true)).toEqual(registro);
      await ctx.gravarDecisao({
        id: 10,
        etapa: "diretoria",
        statusAnterior: registro.status,
        status: "Aprovado",
        parecer: "Aprovado.",
        responsavel: "Diretor teste",
        vinculos: {
          idSolicitante: 12,
          idGerencia: 20,
          idGerenciaSuperior: 30,
          idDiretoria: 40,
        },
      });
    });

    const [[bloqueio, binds], [leitura], [gravacao, parametros]] =
      connection.execute.mock.calls;
    expect(bloqueio).toContain("FOR UPDATE OF s.DESC_ANDAMENTO WAIT 5");
    expect(bloqueio).toContain(
      "s.ID_APROV_DIRETORIA = NULLIF(:idFuncionario, 0)",
    );
    expect(binds).toMatchObject({
      id: 10,
      idFuncionario: 40,
      login: "DIRETOR.TESTE",
    });
    expect(leitura).toContain('TO_CHAR(s.ORA_ROWSCN) AS "versao"');
    expect(gravacao).toContain(
      "SET DESC_PRC_DIRETORIA = :parecer, NM_FNC_DIRETORIA = :responsavel",
    );
    expect(gravacao).toContain("AND TRIM(s.DESC_ANDAMENTO) = :statusAnterior");
    expect(gravacao).not.toContain("DESC_PRC_FINANCEIRO");
    expect(gravacao).not.toMatch(/SET[\s\S]+?SN_FINALIZADO\s*=/);
    expect(parametros).toMatchObject({
      responsavel: "Diretor teste",
      status: "Aprovado",
    });
    expect(connection.commit).toHaveBeenCalledOnce();
  });

  it("faz rollback de toda a operação se uma despesa falhar", async () => {
    connection.executeMany.mockRejectedValue(new Error("Falha simulada"));
    await expect(
      reembolsoRepository.transacionar((ctx) => ctx.inserir(pedido)),
    ).rejects.toThrow("Falha simulada");
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.rollback).toHaveBeenCalledTimes(1);
    expect(connection.close).toHaveBeenCalledTimes(1);
  });

  it("não transforma falha ao fechar em falha do cadastro já confirmado", async () => {
    connection.close.mockRejectedValue(new Error("Falha ao fechar"));
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(
        reembolsoRepository.transacionar((ctx) => ctx.inserir(pedido)),
      ).resolves.toMatchObject({ id: 10 });
    } finally {
      consoleSpy.mockRestore();
    }
    expect(connection.rollback).not.toHaveBeenCalled();
  });
});

describe("Consulta Oracle de reembolso", () => {
  const escopo: EscopoConsultaReembolso = {
    tipo: "vinculado",
    login: "AUTOR.TESTE",
    idFuncionario: 12,
    cpfFuncionario: "00000000000",
    nomeLegado: "PESSOA TESTE",
    loginsSecretaria: ["AUTOR.TESTE", "OUTRO.TESTE"],
  };

  beforeEach(() => {
    vi.resetAllMocks();
    getConnection.mockResolvedValue(
      connection as unknown as oracledb.Connection,
    );
  });

  it("limita o painel Oracle ao beneficiário e ao autor fictícios inclusive no perfil Financeiro", async () => {
    connection.execute.mockResolvedValue({ rows: [] });

    await reembolsoRepository.consultar(async (ctx) => {
      const teste = restringirContextoHomologacao(ctx, "52998224725", 12);
      expect(await teste.buscarFuncionarioPorCpf("11144477735")).toBeNull();
      expect(
        await teste.buscarFuncionarioPorEmail("teste@empresa.example"),
      ).toBeNull();
      await expect(teste.inserir(pedido)).rejects.toMatchObject({
        statusCode: 403,
      });
      await teste.listar({ page: 1, limit: 10 }, { tipo: "geral" });
      await teste.detalhar(
        20,
        { tipo: "geral" },
        { financeiro: true, login: escopo.login },
      );
      await teste.buscarComprovante(20, 33, { tipo: "geral" });
      await teste.consultarDecisao(20, { tipo: "geral" }, true);
      await teste.verificarEdicao(20, escopo, true);
      await teste.consultarEdicao(20, escopo);
    });

    expect(connection.execute).toHaveBeenCalledTimes(6);
    for (const [sql, binds] of connection.execute.mock.calls) {
      expect(sql).toContain("s.ID_SOLICITANTE = :idBeneficiarioRestrito");
      expect(sql).toContain(
        "UPPER(TRIM(s.NM_LOGIN_ABERTURA)) = :loginAberturaRestrito",
      );
      expect(binds).toMatchObject({
        idBeneficiarioRestrito: 12,
        loginAberturaRestrito: "SOLICITANTE.TESTE",
      });
    }
  });

  it("rejeita outro endereço que aponte para o mesmo Oracle da API normal", async () => {
    const oracle = {
      ORACLE_USER: "teste",
      ORACLE_PASSWORD: "teste",
      ORACLE_CONNECT_STRING: "homolog",
    };
    const principal = { ...oracle, ORACLE_CONNECT_STRING: "outro-alias" };
    connection.execute.mockResolvedValue({ rows: [["BANCO", "PDB"]] });

    await expect(
      validarBancoHomologacao({
        oracle,
        principal,
        identidade: "BANCO/PDB",
        configuracao: {},
        destino: "teste@empresa.example",
        mesmoBanco: false,
      }),
    ).rejects.toThrow("mesmo banco e container Oracle");
    expect(connection.close).toHaveBeenCalledTimes(2);
  });

  it("aceita a conexão da API normal somente no modo explícito de mesmo banco", async () => {
    const oracle = {
      ORACLE_USER: "teste",
      ORACLE_PASSWORD: "teste",
      ORACLE_CONNECT_STRING: "banco-compartilhado",
    };
    connection.execute.mockResolvedValue({ rows: [["BANCO", "PDB"]] });

    await expect(
      validarBancoHomologacao({
        oracle,
        principal: oracle,
        identidade: null,
        configuracao: {},
        destino: "teste@empresa.example",
        mesmoBanco: true,
      }),
    ).resolves.toBeUndefined();
    expect(connection.execute).toHaveBeenCalledTimes(1);
    expect(connection.close).toHaveBeenCalledTimes(1);
  });

  it("usa a mesma visibilidade nos indicadores e na página, com filtros e paginação por binds", async () => {
    connection.execute
      .mockResolvedValueOnce({
        rows: [
          { status: "Aprovado", quantidade: 15, filtrados: 11 },
          { status: "Pendente Financeiro", quantidade: 4, filtrados: 0 },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          {
            id: 35,
            cpfFinal: "4725",
            cpfCompleto: "52998224725",
            concluido: 1,
          },
        ],
      });

    const resultado = await reembolsoRepository.consultar((ctx) =>
      ctx.listar(
        {
          page: 2,
          limit: 10,
          pesquisa: "nome_%12",
          cidade: "Cidade Teste",
          status: "Aprovado",
        },
        escopo,
      ),
    );

    const [consultaIndicadores, bindsIndicadores] =
      connection.execute.mock.calls[0];
    const [consultaLista, bindsLista] = connection.execute.mock.calls[1];
    for (const sql of [consultaIndicadores, consultaLista]) {
      expect(sql).toContain("s.ID_SOLICITANTE = NULLIF(:idFuncionario, 0)");
      expect(sql).toContain("UPPER(TRIM(s.NM_LOGIN_ABERTURA)) = :login");
      expect(sql).toContain("UPPER(TRIM(c.NM_NIVEL)) = 'DIRETORIA'");
      expect(sql).toContain("IN (:loginSecretaria0, :loginSecretaria1)");
      expect(sql).not.toContain("AUTOR.TESTE");
    }
    expect(consultaLista).not.toContain("NR_CONTA");
    expect(consultaLista).not.toContain("COMPROVANTE");
    expect(consultaLista).toContain('AS "cpfCompleto"');
    expect(bindsIndicadores).toMatchObject({
      login: escopo.login,
      idFuncionario: 12,
      pesquisa: "%NOME!_!%12%",
      cpfPesquisa: "%12%",
      cidade: "%CIDADE TESTE%",
      status: "APROVADO",
      loginSecretaria0: "AUTOR.TESTE",
      loginSecretaria1: "OUTRO.TESTE",
    });
    expect(bindsLista).toEqual({ ...bindsIndicadores, offset: 10, limit: 10 });
    expect(resultado).toEqual({
      page: 2,
      limit: 10,
      total: 11,
      totalPages: 2,
      items: [
        {
          id: 35,
          cpfFinal: "4725",
          cpfCompleto: "52998224725",
          concluido: true,
        },
      ],
      indicadores: {
        total: 19,
        porStatus: [
          { status: "Aprovado", quantidade: 15 },
          { status: "Pendente Financeiro", quantidade: 4 },
        ],
      },
    });
    expect(connection.commit).not.toHaveBeenCalled();
    expect(connection.close).toHaveBeenCalledOnce();
  });

  it("mantém os indicadores quando nenhum registro corresponde aos filtros", async () => {
    connection.execute.mockResolvedValueOnce({
      rows: [{ status: "Aprovado", quantidade: 15, filtrados: 0 }],
    });

    const resultado = await reembolsoRepository.consultar((ctx) =>
      ctx.listar(
        { page: 1, limit: 10, cidade: "Sem resultado" },
        { tipo: "geral" },
      ),
    );

    expect(resultado).toMatchObject({
      items: [],
      total: 0,
      totalPages: 1,
      indicadores: {
        total: 15,
        porStatus: [{ status: "Aprovado", quantidade: 15 }],
      },
    });
    expect(connection.execute).toHaveBeenCalledOnce();
    expect(connection.execute).toHaveBeenCalledWith(
      expect.stringContaining("WHERE 1 = 1"),
      expect.not.objectContaining({ login: expect.anything() }),
      expect.any(Object),
    );
  });

  it("projeta apenas os dados destinados ao detalhe e aplica o mesmo escopo ao comprovante", async () => {
    const solicitacao = {
      id: 10,
      cpfFinal: "1234",
      concluido: 1,
      banco: null,
      agencia: null,
      conta: null,
      parecerDiretoria: "Aprovado.",
    };
    connection.execute
      .mockResolvedValueOnce({
        rows: [
          {
            ...solicitacao,
            despesaId: 20,
            tipo: "KMS",
            descricao: "Ida",
            valor: 20.11,
            temComprovante: 1,
          },
          {
            ...solicitacao,
            despesaId: 21,
            tipo: "KMS",
            descricao: "Volta",
            valor: 20.22,
            temComprovante: 0,
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ COMPROVANTE: "/privado/recibo.pdf" }],
      });

    const detalhe = await reembolsoRepository.consultar((ctx) =>
      ctx.detalhar(10, escopo, { financeiro: false, login: escopo.login }),
    );
    const arquivo = await reembolsoRepository.consultar((ctx) =>
      ctx.buscarComprovante(10, 20, escopo),
    );

    expect(detalhe).toMatchObject({
      cpfFinal: "1234",
      dadosBancarios: null,
      pareceres: { diretoria: "Aprovado." },
      total: 40.33,
      despesas: [
        { id: 20, valor: 20.11, temComprovante: true },
        { id: 21, valor: 20.22, temComprovante: false },
      ],
    });
    expect(detalhe?.despesas[0]).not.toHaveProperty("comprovante");
    expect(arquivo).toBe("/privado/recibo.pdf");
    const [sqlDetalhe, bindsDetalhe] = connection.execute.mock.calls[0];
    const [sqlArquivo, bindsArquivo] = connection.execute.mock.calls[1];
    expect(sqlDetalhe).toContain(
      "CASE WHEN (:financeiro = 1 OR UPPER(TRIM(s.NM_LOGIN_ABERTURA)) = :loginLeitor OR s.ID_SOLICITANTE = NULLIF(:idLeitor, 0)) THEN TRIM(s.NR_CONTA) END",
    );
    expect(sqlArquivo).toContain("d.ID_DESPESA_SOLICITADA = :despesaId");
    for (const sql of [sqlDetalhe, sqlArquivo]) {
      expect(sql).toContain("s.ID_SOLICITACAO_REEMBOLSO_DESPESA = :id");
      expect(sql).toContain("IN (:loginSecretaria0, :loginSecretaria1)");
      expect(sql).not.toContain("AUTOR.TESTE");
    }
    expect(bindsDetalhe).toMatchObject({
      id: 10,
      financeiro: 0,
      loginLeitor: "AUTOR.TESTE",
      idLeitor: 12,
      loginSecretaria0: "AUTOR.TESTE",
    });
    expect(bindsArquivo).toMatchObject({
      id: 10,
      despesaId: 20,
      loginSecretaria0: "AUTOR.TESTE",
    });
    expect(connection.commit).not.toHaveBeenCalled();
  });

  it("consulta o CPF completo e restringe o andamento no relatório protegido", async () => {
    connection.execute.mockResolvedValue({ rows: [] });
    await reembolsoRepository.consultar((ctx) =>
      ctx.detalhar(
        15,
        { tipo: "geral" },
        { financeiro: true, login: "FIN.TESTE" },
      ),
    );
    await reembolsoRepository.consultar((ctx) =>
      ctx.detalhar(
        15,
        { tipo: "geral" },
        { financeiro: true, login: "FIN.TESTE", imprimir: true },
      ),
    );

    const [[sql, binds], [, bindsImpressao]] = connection.execute.mock.calls;
    expect(sql).toContain('AS "cpfCompleto"');
    expect(sql).toContain(
      "AND (:imprimir = 0 OR UPPER(TRIM(s.DESC_ANDAMENTO)) = 'APROVADO')",
    );
    expect(binds).toMatchObject({ id: 15, imprimir: 0 });
    expect(bindsImpressao).toMatchObject({ id: 15, imprimir: 1 });
  });

  it("bloqueia a solicitação devolvida e grava correções junto com a transição financeira", async () => {
    connection.execute
      .mockResolvedValueOnce({ rows: [[15]] })
      .mockResolvedValueOnce({ rowsAffected: 1 })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ rows: [{ ID: 40 }] });

    await reembolsoRepository.transacionar(async (ctx) => {
      expect(await ctx.verificarEdicao(15, escopo, true)).toBe(true);
      await ctx.atualizarSolicitacao(
        15,
        {
          ...pedido.dados,
          versao: "a".repeat(64),
          despesas: [{ id: 20, novoComprovante: false }],
        },
        undefined,
      );
      await ctx.corrigirDespesas(
        15,
        [
          { id: 20, ...pedido.despesas[0] },
          { ...pedido.despesas[0], comprovante: "/privado/novo.pdf" },
        ],
        [20, 21],
      );
    });

    const [bloqueio, transicao, reserva, leituraId] =
      connection.execute.mock.calls;
    expect(bloqueio[0]).toContain("FOR UPDATE OF s.DESC_ANDAMENTO WAIT 5");
    expect(bloqueio[0]).toContain("IN (:loginSecretaria0, :loginSecretaria1)");
    expect(bloqueio[0]).not.toContain("s.ID_APROV_DIRETORIA = NULLIF");
    expect(transicao[0]).toContain("DESC_PRC_FINANCEIRO = NULL");
    expect(transicao[0]).toContain("DESC_ANDAMENTO = 'Pendente Financeiro'");
    expect(reserva[0]).toContain("LOCK TABLE");
    expect(leituraId[0]).toContain("MAX(ID_DESPESA_SOLICITADA)");
    expect(
      connection.executeMany.mock.calls.map(([, binds]) =>
        binds.map(({ id }: { id: number }) => id),
      ),
    ).toEqual([[21], [20], [40]]);
    expect(connection.commit).toHaveBeenCalledOnce();
    expect(connection.close).toHaveBeenCalledOnce();
  });
});
