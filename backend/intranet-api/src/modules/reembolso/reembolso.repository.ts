import oracledb from "oracledb";
import { AppError } from "../../shared/errors/app-error";
import {
  buscarComprovanteAutorizado,
  detalharSolicitacao,
  listarSolicitacoes,
} from "./reembolso.consulta.repository";
import {
  aprovadorEmFerias,
  atualizarEtapaPorFerias,
  consultarSolicitacaoParaDecisao,
  gravarDecisaoSolicitacao,
  listarPendentesEmFerias,
} from "./reembolso.decisao.repository";
import { REEMBOLSO_RULES } from "./reembolso.rules";
import {
  atualizarSolicitacaoDevolvida,
  consultarEdicao,
  corrigirDespesasExistentes,
  verificarEdicao,
} from "./reembolso.edicao.repository";
import { nomeComprovante } from "./reembolso.storage";
import type {
  ConsultaReembolso,
  DespesaPreparada,
  DespesaReenvioPreparada,
  EscopoConsultaReembolso,
  FuncionarioReembolso,
  OpcoesReembolso,
  PedidoReembolso,
  ReembolsoCriado,
  VinculoReembolso,
} from "./reembolso.types";

const funcionarioSelect = `
  SELECT f.ID_FUNCIONARIO, f.NM_FUNCIONARIO, f.NM_LOGIN, f.NR_CPF, f.NR_CONTA_CORRENTE, TRIM(f.EMAIL) EMAIL,
         f.CD_GERENCIA, c.NM_NIVEL
  FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM f
  LEFT JOIN DBACRESSEM.CARGO_GERENTES_SICOOB_CRESSEM c ON c.ID_CARGO = f.ID_CARGO
  WHERE f.SN_ATIVO = 1`;

async function bloquearReservaReembolso(
  connection: oracledb.Connection,
  tabela: "DESPESA_SOLICITADA" | "SOLICITACAO_REEMBOLSO_DESPESA",
) {
  try {
    await connection.execute(
      `LOCK TABLE DBACRESSEM.${tabela} IN EXCLUSIVE MODE WAIT 5`,
    );
  } catch (erro) {
    if (
      erro instanceof Error &&
      "errorNum" in erro &&
      [54, 30006].includes(Number(erro.errorNum))
    )
      throw new AppError(
        503,
        "Há outra gravação de reembolso em andamento. Tente novamente.",
      );

    throw erro;
  }
}

async function reservarIdDespesa(connection: oracledb.Connection) {
  await bloquearReservaReembolso(connection, "DESPESA_SOLICITADA");
  const next = await connection.execute<{ ID: number }>(
    "SELECT NVL(MAX(ID_DESPESA_SOLICITADA), 0) + 1 ID FROM DBACRESSEM.DESPESA_SOLICITADA",
    {},
    { outFormat: oracledb.OUT_FORMAT_OBJECT },
  );
  const id = next.rows?.[0]?.ID;
  if (id === undefined || !Number.isSafeInteger(id))
    throw new Error(
      "Não foi possível reservar os identificadores das despesas.",
    );
  return id;
}

async function inserirDespesas(
  connection: oracledb.Connection,
  solicitacao: number,
  primeiroId: number,
  itens: DespesaPreparada[],
) {
  const despesas = itens.map(
    ({ tipo, descricao, valor, comprovante }, index) => ({
      id: primeiroId + index,
      solicitacao,
      tipo,
      descricao,
      valor,
      comprovante,
    }),
  );
  await connection.executeMany(
    `INSERT INTO DBACRESSEM.DESPESA_SOLICITADA
      (ID_DESPESA_SOLICITADA, ID_SOLICITACAO, TP_DESPESA, DESC_DESPESA, VALOR, COMPROVANTE)
    VALUES (:id, :solicitacao, :tipo, :descricao, :valor, :comprovante)`,
    despesas,
    { autoCommit: false },
  );
  return despesas;
}

function contexto(connection: oracledb.Connection) {
  async function funcionario(
    where: string,
    value: string | number,
  ): Promise<FuncionarioReembolso | null> {
    const result = await connection.execute<FuncionarioReembolso>(
      `${funcionarioSelect} AND ${where} FETCH FIRST 2 ROWS ONLY`,
      { valor: value },
      { outFormat: oracledb.OUT_FORMAT_OBJECT },
    );
    if ((result.rows?.length ?? 0) > 1)
      throw new AppError(
        409,
        "O cadastro do funcionário possui mais de uma correspondência. Consulte o responsável pelo cadastro.",
      );
    return result.rows?.[0] ?? null;
  }

  return {
    buscarFuncionarioPorCpf: (cpf: string) =>
      funcionario("REGEXP_REPLACE(f.NR_CPF, '[^0-9]', '') = :valor", cpf),

    buscarFuncionarioPorId: (id: number) =>
      funcionario("f.ID_FUNCIONARIO = :valor", id),

    buscarFuncionarioPorLogin: (login: string) =>
      funcionario("UPPER(TRIM(f.NM_LOGIN)) = UPPER(TRIM(:valor))", login),

    buscarFuncionarioPorEmail: (email: string) =>
      funcionario("UPPER(TRIM(f.EMAIL)) = UPPER(TRIM(:valor))", email),

    listar: (consulta: ConsultaReembolso, escopo: EscopoConsultaReembolso) =>
      listarSolicitacoes(connection, consulta, escopo),

    detalhar: (
      id: number,
      escopo: EscopoConsultaReembolso,
      leitor: Parameters<typeof detalharSolicitacao>[3],
    ) => detalharSolicitacao(connection, id, escopo, leitor),

    buscarComprovante: (
      id: number,
      despesaId: number,
      escopo: EscopoConsultaReembolso,
    ) => buscarComprovanteAutorizado(connection, id, despesaId, escopo),

    consultarDecisao: (
      id: number,
      escopo: EscopoConsultaReembolso,
      bloquear = false,
    ) => consultarSolicitacaoParaDecisao(connection, id, escopo, bloquear),

    aprovadorEmFerias: (id: number) => aprovadorEmFerias(connection, id),

    listarPendentesEmFerias: (aposId: number) =>
      listarPendentesEmFerias(connection, aposId),

    atualizarEtapaPorFerias: (
      id: number,
      statusAnterior: string,
      status: string,
    ) => atualizarEtapaPorFerias(connection, id, statusAnterior, status),

    gravarDecisao: (dados: Parameters<typeof gravarDecisaoSolicitacao>[1]) =>
      gravarDecisaoSolicitacao(connection, dados),

    async registrarConclusao(id: number) {
      const result = await connection.execute(
        `UPDATE DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA s
            SET SN_FINALIZADO = 1, DT_FINALIZADO = TRUNC(SYSDATE)
          WHERE s.ID_SOLICITACAO_REEMBOLSO_DESPESA = :id
            AND UPPER(TRIM(s.DESC_ANDAMENTO)) = 'APROVADO'
            AND NVL(s.SN_FINALIZADO, 0) <> 1`,
        { id },
        { autoCommit: false },
      );
      if (result.rowsAffected !== 1) {
        throw new AppError(
          409,
          "A solicitação mudou. Atualize os detalhes antes de concluir.",
        );
      }
    },

    verificarEdicao: (
      id: number,
      vinculo: VinculoReembolso,
      bloquear = false,
    ) => verificarEdicao(connection, id, vinculo, bloquear),

    consultarEdicao: (id: number, vinculo: VinculoReembolso) =>
      consultarEdicao(connection, id, vinculo),

    atualizarSolicitacao: (
      id: number,
      dados: Parameters<typeof atualizarSolicitacaoDevolvida>[2],
      beneficiario: Parameters<typeof atualizarSolicitacaoDevolvida>[3],
    ) => atualizarSolicitacaoDevolvida(connection, id, dados, beneficiario),

    async corrigirDespesas(
      id: number,
      despesas: DespesaReenvioPreparada[],
      idsAnteriores: number[],
    ) {
      const novas = despesas.filter((despesa) => despesa.id === undefined);
      const novoId = novas.length ? await reservarIdDespesa(connection) : null;
      await corrigirDespesasExistentes(connection, id, despesas, idsAnteriores);
      if (novoId !== null) await inserirDespesas(connection, id, novoId, novas);
    },

    async opcoes(): Promise<OpcoesReembolso> {
      const cidades = await connection.execute<{ NM_CIDADE: string }>(
        "SELECT DISTINCT NM_CIDADE FROM DBACRESSEM.CIDADES ORDER BY NM_CIDADE",
        {},
        { outFormat: oracledb.OUT_FORMAT_OBJECT },
      );
      const tipos = await connection.execute<{ NM_TIPO_DESPESA: string }>(
        "SELECT NM_TIPO_DESPESA FROM DBACRESSEM.TIPO_DESPESA ORDER BY NM_TIPO_DESPESA",
        {},
        { outFormat: oracledb.OUT_FORMAT_OBJECT },
      );
      return {
        cidades: [
          ...new Set(
            (cidades.rows ?? [])
              .map((r) => r.NM_CIDADE?.trim())
              .filter(Boolean),
          ),
        ],
        tiposDespesa: [
          ...new Set(
            (tipos.rows ?? [])
              .map((r) => r.NM_TIPO_DESPESA?.trim())
              .filter(Boolean),
          ),
        ],
      };
    },

    async inserir(pedido: PedidoReembolso): Promise<ReembolsoCriado> {
      // O legado informa IDs explícitos e as identidades estão atrás dos IDs gravados.
      await bloquearReservaReembolso(
        connection,
        "SOLICITACAO_REEMBOLSO_DESPESA",
      );
      const firstExpenseId = await reservarIdDespesa(connection);
      const next = await connection.execute<{ ID: number }>(
        "SELECT NVL(MAX(ID_SOLICITACAO_REEMBOLSO_DESPESA), 0) + 1 ID FROM DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA",
        {},
        { outFormat: oracledb.OUT_FORMAT_OBJECT },
      );
      const id = next.rows?.[0]?.ID;
      if (id === undefined || !Number.isSafeInteger(id))
        throw new Error("Não foi possível reservar os identificadores.");
      const {
        dados,
        dataHoraAbertura,
        funcionario: beneficiario,
        aprovadores,
        autor,
      } = pedido;
      await connection.execute(
        `
        INSERT INTO DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA (
          ID_SOLICITACAO_REEMBOLSO_DESPESA, NM_FUNCIONARIO, NR_CPF_FUNCIONARIO,
          DT_ABERTURA, DT_IDA, DT_VOLTA, DESC_JTF_EVENTO, NM_CIDADE, NR_BANCO,
          CD_AGENCIA, NR_CONTA, DESC_ANDAMENTO, NM_USUARIO_ABERTURA, NM_LOGIN_ABERTURA,
          ID_SOLICITANTE, ID_APROV_GERENCIA, ID_APROV_GERENCIA_SUP, ID_APROV_DIRETORIA
        ) VALUES (
          :id, :nome, :cpf, TO_DATE(:abertura, 'YYYY-MM-DD HH24:MI:SS'),
          TO_DATE(:ida, 'YYYY-MM-DD'), TO_DATE(:volta, 'YYYY-MM-DD'),
          :justificativa, :cidade, :banco, :agencia, :conta, 'Pendente Financeiro',
          :autorNome, :autorLogin, :solicitante, :gerencia, :gerenciaSuperior, :diretoria
        )`,
        {
          id,
          nome: beneficiario.NM_FUNCIONARIO.toUpperCase(),
          cpf: dados.cpfFuncionario,
          abertura: dataHoraAbertura,
          ida: dados.dataIda,
          volta: dados.dataVolta,
          justificativa: dados.justificativa,
          cidade: dados.cidade,
          banco: REEMBOLSO_RULES.banco,
          agencia: REEMBOLSO_RULES.agencia,
          conta: dados.contaCorrente,
          autorNome: autor.nome.toUpperCase(),
          autorLogin: autor.login.toUpperCase(),
          solicitante: aprovadores.idSolicitante,
          gerencia: aprovadores.idGerencia,
          gerenciaSuperior: aprovadores.idGerenciaSuperior,
          diretoria: aprovadores.idDiretoria,
        },
        { autoCommit: false },
      );
      const despesas = await inserirDespesas(
        connection,
        id,
        firstExpenseId,
        pedido.despesas,
      );
      return {
        id,
        status: "Pendente Financeiro",
        total:
          pedido.despesas.reduce(
            (sum, d) => sum + Math.round(d.valor * 100),
            0,
          ) / 100,
        despesas: despesas.map((d) => ({
          id: d.id,
          nomeComprovante: nomeComprovante(d.comprovante),
        })),
      };
    },
  };
}

export type ReembolsoContexto = ReturnType<typeof contexto>;

type AuditoriaReembolso = { login: string; acao: string; ip: string | null };

async function usarConexao<T>(
  acao: (context: ReembolsoContexto) => Promise<T>,
  transacao: boolean,
  auditoria?: AuditoriaReembolso,
): Promise<T> {
  const connection = await oracledb.getConnection();
  try {
    if (auditoria) {
      await connection.execute(
        `BEGIN
           DBMS_SESSION.SET_IDENTIFIER(:login);
           DBMS_APPLICATION_INFO.SET_MODULE('INTRANET', :acao);
           DBMS_APPLICATION_INFO.SET_CLIENT_INFO(:ip);
         END;`,
        auditoria,
      );
    }
    const result = await acao(contexto(connection));
    if (transacao) await connection.commit();
    return result;
  } catch (error) {
    if (transacao) {
      try {
        await connection.rollback();
      } catch {
        console.error(
          "Não foi possível confirmar o rollback do cadastro de reembolso.",
        );
      }
    }
    if ([54, 30006].includes((error as { errorNum?: number }).errorNum ?? 0)) {
      throw new AppError(
        503,
        "Outra operação de reembolso está em andamento. Aguarde e tente novamente.",
      );
    }
    throw error;
  } finally {
    let descartar = false;
    if (auditoria) {
      try {
        await connection.execute(
          `BEGIN
             DBMS_SESSION.CLEAR_IDENTIFIER;
             DBMS_APPLICATION_INFO.SET_MODULE(NULL, NULL);
             DBMS_APPLICATION_INFO.SET_CLIENT_INFO(NULL);
           END;`,
        );
      } catch {
        descartar = true;
        console.error(
          "Não foi possível limpar a auditoria da conexão de reembolso.",
        );
      }
    }
    try {
      if (descartar) await connection.close({ drop: true });
      else await connection.close();
    } catch {
      console.error(
        "Não foi possível liberar a conexão do cadastro de reembolso.",
      );
    }
  }
}

export const reembolsoRepository = {
  consultar: <T>(acao: (ctx: ReembolsoContexto) => Promise<T>) =>
    usarConexao(acao, false),

  transacionar: <T>(
    acao: (ctx: ReembolsoContexto) => Promise<T>,
    auditoria?: AuditoriaReembolso,
  ) => usarConexao(acao, true, auditoria),
};
