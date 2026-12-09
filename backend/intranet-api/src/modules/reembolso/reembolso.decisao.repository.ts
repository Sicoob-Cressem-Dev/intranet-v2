import oracledb from "oracledb";
import { AppError } from "../../shared/errors/app-error";
import {
  cpfSolicitacao,
  filtroVisibilidade,
} from "./reembolso.consulta.repository";
import type {
  EscopoConsultaReembolso,
  EtapaDecisaoReembolso,
  SolicitacaoParaDecisao,
  VinculosAprovacaoReembolso,
} from "./reembolso.types";

const colunasParecer = {
  financeiro: ["DESC_PRC_FINANCEIRO", "NM_FNC_FINANCEIRO"],
  gerencia: ["DESC_PRC_GERENCIA", "NM_FNC_GERENCIA"],
  gerenciaSuperior: ["DESC_PRC_GERENCIA_SUP", "NM_FNC_GERENCIA_SUP"],
  diretoria: ["DESC_PRC_DIRETORIA", "NM_FNC_DIRETORIA"],
} as const;

const periodoFerias = `f.DT_DIA_INICIO < TRUNC(SYSDATE) + 1
  AND f.DT_DIA_FIM >= TRUNC(SYSDATE)
  AND NVL(f.SN_EFETUADO, 0) <> 1`;

export async function consultarSolicitacaoParaDecisao(
  connection: oracledb.Connection,
  id: number,
  escopo: EscopoConsultaReembolso,
  bloquear: boolean,
): Promise<SolicitacaoParaDecisao | null> {
  const visibilidade = filtroVisibilidade(escopo);
  const solicitacao = `FROM DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA s
    WHERE s.ID_SOLICITACAO_REEMBOLSO_DESPESA = :id AND ${visibilidade.sql}`;
  const binds = { ...visibilidade.binds, id };

  if (bloquear) {
    const lock = await connection.execute(
      `SELECT s.ID_SOLICITACAO_REEMBOLSO_DESPESA ${solicitacao}
         FOR UPDATE OF s.DESC_ANDAMENTO WAIT 5`,
      binds,
    );
    if (!lock.rows?.length) return null;
  }

  const result = await connection.execute<SolicitacaoParaDecisao>(
    `SELECT TRIM(s.DESC_ANDAMENTO) AS "status",
            CASE WHEN s.SN_FINALIZADO = 1 THEN 1 ELSE 0 END AS "concluido",
            TO_CHAR(s.ORA_ROWSCN) AS "versao",
            ${cpfSolicitacao} AS "cpf",
            TRIM(s.NM_LOGIN_ABERTURA) AS "loginAbertura",
            TRIM(s.NM_USUARIO_ABERTURA) AS "nomeAbertura",
            NULLIF(s.ID_SOLICITANTE, 0) AS "idSolicitante",
            NULLIF(s.ID_APROV_GERENCIA, 0) AS "idGerencia",
            NULLIF(s.ID_APROV_GERENCIA_SUP, 0) AS "idGerenciaSuperior",
            NULLIF(s.ID_APROV_DIRETORIA, 0) AS "idDiretoria"
      ${solicitacao}`,
    binds,
    { outFormat: oracledb.OUT_FORMAT_OBJECT },
  );
  return result.rows?.[0] ?? null;
}

export async function aprovadorEmFerias(
  connection: oracledb.Connection,
  id: number,
) {
  const result = await connection.execute(
    `SELECT 1
       FROM DBACRESSEM.FERIAS_FUNCIONARIOS f
      WHERE f.ID_FUNCIONARIO = :id
        AND ${periodoFerias}
      FETCH FIRST 1 ROWS ONLY`,
    { id },
  );
  return Boolean(result.rows?.length);
}

export async function listarPendentesEmFerias(
  connection: oracledb.Connection,
  aposId: number,
) {
  const result = await connection.execute<{ id: number }>(
    `SELECT s.ID_SOLICITACAO_REEMBOLSO_DESPESA AS "id"
       FROM DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA s
      WHERE s.ID_SOLICITACAO_REEMBOLSO_DESPESA > :aposId
        AND NVL(s.SN_FINALIZADO, 0) <> 1
        AND UPPER(TRIM(s.DESC_ANDAMENTO)) IN ('PENDENTE GERENCIA', 'PENDENTE GERENCIA SUPERIOR')
        AND EXISTS (
          SELECT 1 FROM DBACRESSEM.FERIAS_FUNCIONARIOS f
           WHERE f.ID_FUNCIONARIO = CASE UPPER(TRIM(s.DESC_ANDAMENTO))
             WHEN 'PENDENTE GERENCIA' THEN s.ID_APROV_GERENCIA
             WHEN 'PENDENTE GERENCIA SUPERIOR' THEN s.ID_APROV_GERENCIA_SUP
           END AND ${periodoFerias}
        )
      ORDER BY s.ID_SOLICITACAO_REEMBOLSO_DESPESA
      FETCH FIRST 100 ROWS ONLY`,
    { aposId },
    { outFormat: oracledb.OUT_FORMAT_OBJECT },
  );
  return (result.rows ?? []).map(({ id }) => id);
}

export async function atualizarEtapaPorFerias(
  connection: oracledb.Connection,
  id: number,
  statusAnterior: string,
  status: string,
) {
  const result = await connection.execute(
    `UPDATE DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA s
        SET DESC_ANDAMENTO = :status
      WHERE s.ID_SOLICITACAO_REEMBOLSO_DESPESA = :id
        AND TRIM(s.DESC_ANDAMENTO) = :statusAnterior
        AND NVL(s.SN_FINALIZADO, 0) <> 1`,
    { id, statusAnterior, status },
    { autoCommit: false },
  );
  return result.rowsAffected === 1;
}

export async function gravarDecisaoSolicitacao(
  connection: oracledb.Connection,
  dados: {
    id: number;
    etapa: EtapaDecisaoReembolso;
    statusAnterior: string;
    status: string;
    parecer: string;
    responsavel: string;
    vinculos: VinculosAprovacaoReembolso;
  },
) {
  const { id, etapa, statusAnterior, status, parecer, responsavel, vinculos } =
    dados;
  const [colunaParecer, colunaResponsavel] = colunasParecer[etapa];
  try {
    const result = await connection.execute(
      `UPDATE DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA s
          SET ${colunaParecer} = :parecer, ${colunaResponsavel} = :responsavel,
              DESC_ANDAMENTO = :status,
              ID_SOLICITANTE = :idSolicitante, ID_APROV_GERENCIA = :idGerencia,
              ID_APROV_GERENCIA_SUP = :idGerenciaSuperior, ID_APROV_DIRETORIA = :idDiretoria
        WHERE s.ID_SOLICITACAO_REEMBOLSO_DESPESA = :id
          AND TRIM(s.DESC_ANDAMENTO) = :statusAnterior
          AND NVL(s.SN_FINALIZADO, 0) <> 1`,
      { id, statusAnterior, status, parecer, responsavel, ...vinculos },
      { autoCommit: false },
    );
    if (result.rowsAffected !== 1)
      throw new AppError(
        409,
        "A solicitação mudou. Atualize os detalhes antes de registrar o parecer.",
      );
  } catch (error) {
    if ((error as { errorNum?: number }).errorNum === 12899)
      throw new AppError(
        400,
        "O parecer ou o nome do responsável excede o tamanho aceito no cadastro.",
      );
    throw error;
  }
}
