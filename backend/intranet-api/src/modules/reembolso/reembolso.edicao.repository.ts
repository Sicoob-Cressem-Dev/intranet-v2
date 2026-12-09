import oracledb from "oracledb";
import { AppError } from "../../shared/errors/app-error";
import {
  cpfSolicitacao,
  filtroEdicaoReembolso,
} from "./reembolso.consulta.repository";
import { REEMBOLSO_RULES } from "./reembolso.rules";
import type {
  AprovadoresReembolso,
  DespesaReenvioPreparada,
  FuncionarioReembolso,
  ReenvioReembolsoInput,
  VinculoReembolso,
} from "./reembolso.types";

type LinhaEdicao = {
  idBeneficiario: number | null;
  nome: string | null;
  cpf: string | null;
  dataHoraAbertura: string | null;
  dataIda: string | null;
  dataVolta: string | null;
  cidade: string | null;
  justificativa: string | null;
  contaCorrente: string | null;
  banco: string | null;
  agencia: string | null;
  parecerFinanceiro: string | null;
  proprioBeneficiario: 0 | 1;
  despesaId: number | null;
  tipo: string | null;
  descricao: string | null;
  valor: number | null;
  comprovante: string | null;
};

const pendenteFuncionario = `
  UPPER(TRIM(s.DESC_ANDAMENTO)) = 'PENDENTE FUNCIONARIO'
  AND NVL(s.SN_FINALIZADO, 0) = 0`;

export async function verificarEdicao(
  connection: oracledb.Connection,
  id: number,
  vinculo: VinculoReembolso,
  bloquear = false,
) {
  const permissao = filtroEdicaoReembolso(vinculo);
  const result = await connection.execute(
    `SELECT s.ID_SOLICITACAO_REEMBOLSO_DESPESA
       FROM DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA s
      WHERE s.ID_SOLICITACAO_REEMBOLSO_DESPESA = :id AND ${pendenteFuncionario}
        AND ${permissao.sql}
        ${bloquear ? "FOR UPDATE OF s.DESC_ANDAMENTO WAIT 5" : ""}`,
    { id, ...permissao.binds },
  );
  return Boolean(result.rows?.length);
}

export async function consultarEdicao(
  connection: oracledb.Connection,
  id: number,
  vinculo: VinculoReembolso,
) {
  const permissao = filtroEdicaoReembolso(vinculo);
  const result = await connection.execute<LinhaEdicao>(
    `SELECT s.ID_SOLICITANTE AS "idBeneficiario", s.NM_FUNCIONARIO AS "nome",
            ${cpfSolicitacao} AS "cpf",
            TO_CHAR(s.DT_ABERTURA, 'YYYY-MM-DD HH24:MI:SS') AS "dataHoraAbertura",
            TO_CHAR(s.DT_IDA, 'YYYY-MM-DD') AS "dataIda",
            TO_CHAR(s.DT_VOLTA, 'YYYY-MM-DD') AS "dataVolta",
            s.NM_CIDADE AS "cidade", s.DESC_JTF_EVENTO AS "justificativa",
            TRIM(s.NR_CONTA) AS "contaCorrente", TRIM(s.NR_BANCO) AS "banco",
            TRIM(s.CD_AGENCIA) AS "agencia", s.DESC_PRC_FINANCEIRO AS "parecerFinanceiro",
            CASE WHEN ${permissao.beneficiario} THEN 1 ELSE 0 END AS "proprioBeneficiario",
            d.ID_DESPESA_SOLICITADA AS "despesaId", d.TP_DESPESA AS "tipo",
            d.DESC_DESPESA AS "descricao", d.VALOR AS "valor", d.COMPROVANTE AS "comprovante"
       FROM DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA s
       LEFT JOIN DBACRESSEM.DESPESA_SOLICITADA d
         ON d.ID_SOLICITACAO = s.ID_SOLICITACAO_REEMBOLSO_DESPESA
      WHERE s.ID_SOLICITACAO_REEMBOLSO_DESPESA = :id AND ${pendenteFuncionario}
        AND ${permissao.sql}
      ORDER BY d.ID_DESPESA_SOLICITADA`,
    { id, ...permissao.binds },
    { outFormat: oracledb.OUT_FORMAT_OBJECT },
  );
  const linhas = result.rows ?? [];
  const linha = linhas[0];
  if (!linha) return null;

  return {
    id,
    idBeneficiario: linha.idBeneficiario,
    nome: linha.nome ?? "",
    cpf: linha.cpf ?? "",
    dataHoraAbertura: linha.dataHoraAbertura,
    proprioBeneficiario: linha.proprioBeneficiario === 1,
    banco: linha.banco,
    agencia: linha.agencia,
    parecerFinanceiro: linha.parecerFinanceiro,
    dados: {
      dataIda: linha.dataIda ?? "",
      dataVolta: linha.dataVolta ?? "",
      cidade: linha.cidade?.trim() ?? "",
      justificativa: linha.justificativa ?? "",
      contaCorrente: linha.contaCorrente ?? "",
    },
    despesas: linhas.flatMap(
      ({ despesaId, tipo, descricao, valor, comprovante }) =>
        despesaId === null
          ? []
          : [
              {
                id: despesaId,
                tipo: tipo?.trim() ?? "",
                descricao: descricao ?? "",
                valor: valor ?? 0,
                comprovante: comprovante?.trim() || null,
              },
            ],
    ),
  };
}

export async function atualizarSolicitacaoDevolvida(
  connection: oracledb.Connection,
  id: number,
  {
    dataIda,
    dataVolta,
    cidade,
    justificativa,
    contaCorrente,
  }: ReenvioReembolsoInput,
  beneficiario?: {
    funcionario: FuncionarioReembolso;
    aprovadores: AprovadoresReembolso;
  },
) {
  const alteracaoBeneficiario = beneficiario && {
    nome: beneficiario.funcionario.NM_FUNCIONARIO.trim().toUpperCase(),
    cpf: beneficiario.funcionario.NR_CPF.replace(/\D/g, ""),
    ...beneficiario.aprovadores,
  };
  const result = await connection.execute(
    `UPDATE DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA s
        SET DT_IDA = TO_DATE(:dataIda, 'YYYY-MM-DD'),
            DT_VOLTA = TO_DATE(:dataVolta, 'YYYY-MM-DD'),
            NM_CIDADE = :cidade, DESC_JTF_EVENTO = :justificativa, NR_CONTA = :contaCorrente,
            NR_BANCO = NVL(s.NR_BANCO, :banco), CD_AGENCIA = NVL(s.CD_AGENCIA, :agencia),
            DESC_ANDAMENTO = 'Pendente Financeiro',
            DESC_PRC_FINANCEIRO = NULL, NM_FNC_FINANCEIRO = NULL
            ${
              alteracaoBeneficiario
                ? `, NM_FUNCIONARIO = :nome, NR_CPF_FUNCIONARIO = :cpf,
              ID_SOLICITANTE = :idSolicitante, ID_APROV_GERENCIA = :idGerencia,
              ID_APROV_GERENCIA_SUP = :idGerenciaSuperior, ID_APROV_DIRETORIA = :idDiretoria`
                : ""
            }
      WHERE s.ID_SOLICITACAO_REEMBOLSO_DESPESA = :id AND ${pendenteFuncionario}`,
    {
      id,
      dataIda,
      dataVolta,
      cidade,
      justificativa,
      contaCorrente,
      banco: REEMBOLSO_RULES.banco,
      agencia: REEMBOLSO_RULES.agencia,
      ...alteracaoBeneficiario,
    },
    { autoCommit: false },
  );
  if (result.rowsAffected !== 1) {
    throw new AppError(
      409,
      "A solicitação mudou. Reabra o detalhe para conferir a situação.",
    );
  }
}

export async function corrigirDespesasExistentes(
  connection: oracledb.Connection,
  solicitacao: number,
  despesas: DespesaReenvioPreparada[],
  idsAnteriores: number[],
) {
  const mantidas = despesas.flatMap(({ id, ...despesa }) =>
    id === undefined ? [] : [{ id, solicitacao, ...despesa }],
  );
  const idsMantidos = new Set(mantidas.map(({ id }) => id));
  const removidas = idsAnteriores
    .filter((id) => !idsMantidos.has(id))
    .map((id) => ({ id, solicitacao }));

  if (removidas.length) {
    await connection.executeMany(
      `DELETE FROM DBACRESSEM.DESPESA_SOLICITADA
        WHERE ID_SOLICITACAO = :solicitacao AND ID_DESPESA_SOLICITADA = :id`,
      removidas,
      { autoCommit: false },
    );
  }

  if (mantidas.length) {
    await connection.executeMany(
      `UPDATE DBACRESSEM.DESPESA_SOLICITADA
          SET TP_DESPESA = :tipo, DESC_DESPESA = :descricao, VALOR = :valor, COMPROVANTE = :comprovante
        WHERE ID_SOLICITACAO = :solicitacao AND ID_DESPESA_SOLICITADA = :id`,
      mantidas,
      { autoCommit: false },
    );
  }
}
