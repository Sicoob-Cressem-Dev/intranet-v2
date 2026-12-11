import oracledb from "oracledb";
import { AppError } from "../../shared/errors/app-error";
import {
  fluxoPatrocinio,
  type definirParecerPatrocinio,
  type DestinoDevolucaoPatrocinio,
} from "./patrocinio.parecer.rules";

const camposParecer = {
  GERENCIA: {
    autor: "NM_GERENCIA",
    texto: "DESC_PARECER_GERENCIA",
    data: "DT_PARECER_GERENCIA",
    limiteAutor: 70,
  },
  MARKETING: {
    autor: "NM_MARKETING",
    texto: "DESC_PARECER_MARKETING",
    data: "DT_PARECER_MARKETING",
    limiteAutor: 100,
  },
  DIRETORIA: {
    autor: "NM_DIRETORIA",
    texto: "DESC_PARECER_ESCRITO_DIRETORIA",
    data: "DT_PARECER_DIRETORIA",
    limiteAutor: 70,
  },
  CONSELHO: {
    autor: "NM_CONSELHO",
    texto: "DESC_PARECER_ESCRITO_CONSELHO",
    data: "DT_PARECER_CONSELHO",
    limiteAutor: 130,
  },
} as const;

const opcoes = { outFormat: oracledb.OUT_FORMAT_OBJECT };

export const semDevolucaoPatrocinio = `NOT EXISTS (
  SELECT 1 FROM DBACRESSEM.PATROCINIO_HISTORICO devolucao
   WHERE devolucao.ID_PATROCINIO = p.ID_PATROCINIO AND devolucao.TP_ACAO = 'DEVOLUCAO')`;

export type PatrocinioMovimentavel = {
  ID_PATROCINIO: number;
  NR_VERSAO: number;
  NM_ANDAMENTO: string;
  NM_FUNCIONARIO: string | null;
};

export const colunasMovimentacao = `p.ID_PATROCINIO, NVL(p.NR_VERSAO, 1) AS NR_VERSAO, p.NM_ANDAMENTO,
  p.NM_FUNCIONARIO, p.NM_GERENTE_EVENTO, p.NM_SUGESTAO_PARTICIPANTES, p.NM_PARECER_CONSELHO,
  TO_CHAR(p.DT_FINALIZACAO, 'YYYY-MM-DD"T"HH24:MI:SS') AS DT_FINALIZACAO,
  ${Object.values(camposParecer)
    .map(
      ({ autor, texto, data }) =>
        `p.${autor}, p.${texto}, TO_CHAR(p.${data}, 'YYYY-MM-DD"T"HH24:MI:SS') AS ${data}`,
    )
    .join(", ")}`;

export async function consultarMovimentacaoPatrocinio(
  conexao: oracledb.Connection,
  id: number,
) {
  const resultado = await conexao.execute<PatrocinioMovimentavel>(
    `SELECT ${colunasMovimentacao} FROM DBACRESSEM.PATROCINIO p WHERE p.ID_PATROCINIO = :id`,
    { id },
    opcoes,
  );
  const registro = resultado.rows?.[0];

  if (!registro)
    throw new AppError(
      409,
      "A solicitação mudou. Atualize os detalhes e tente novamente.",
    );

  return registro;
}

export async function atualizarPatrocinioNaVersao(
  conexao: oracledb.Connection,
  atual: PatrocinioMovimentavel,
  andamento: string,
  atribuicoes: readonly string[],
  dados: oracledb.BindParameters = {},
) {
  const resultado = await conexao.execute(
    `UPDATE DBACRESSEM.PATROCINIO SET NM_ANDAMENTO = :andamento, NR_VERSAO = NVL(NR_VERSAO, 1) + 1,
       ${atribuicoes.join(", ")}
      WHERE ID_PATROCINIO = :id AND NVL(NR_VERSAO, 1) = :versao AND NM_ANDAMENTO = :anterior`,
    {
      ...dados,
      id: atual.ID_PATROCINIO,
      versao: atual.NR_VERSAO,
      anterior: atual.NM_ANDAMENTO,
      andamento,
    },
    { autoCommit: false },
  );

  if (resultado.rowsAffected !== 1) {
    throw new AppError(
      409,
      "A solicitação mudou. Atualize os detalhes e tente novamente.",
    );
  }
}

export function devolverPatrocinioNaVersao(
  conexao: oracledb.Connection,
  atual: PatrocinioMovimentavel,
  destino: DestinoDevolucaoPatrocinio,
  andamento: string,
) {
  const etapas = ["GERENCIA", "MARKETING", "DIRETORIA", "CONSELHO"] as const;
  const inicio = destino === "SOLICITANTE" ? 0 : etapas.indexOf(destino);
  const limpar = etapas.slice(inicio).flatMap((etapa) => {
    const { autor, texto, data } = camposParecer[etapa];
    return [`${autor} = NULL`, `${texto} = NULL`, `${data} = NULL`];
  });
  limpar.push("NM_PARECER_CONSELHO = NULL", "DT_FINALIZACAO = NULL");

  return atualizarPatrocinioNaVersao(conexao, atual, andamento, limpar);
}

export async function gravarParecerPatrocinio(
  conexao: oracledb.Connection,
  atual: PatrocinioMovimentavel,
  parecer: ReturnType<typeof definirParecerPatrocinio>,
  autor: string,
) {
  const campos = camposParecer[parecer.etapa];
  if (!autor || Buffer.byteLength(autor, "utf8") > campos.limiteAutor) {
    throw new AppError(
      400,
      "O nome da sessão não cabe no campo de autoria do parecer.",
    );
  }

  const atribuicoes = [
    `${campos.autor} = :autor`,
    `${campos.texto} = :texto`,
    `${campos.data} = SYSTIMESTAMP`,
  ];
  const binds: oracledb.BindParameters = {
    autor,
    texto: parecer.texto,
  };

  if (parecer.editaEvento) {
    atribuicoes.push(
      "NM_GERENTE_EVENTO = :responsavel",
      "NM_SUGESTAO_PARTICIPANTES = :sugestoes",
    );
    binds.responsavel = parecer.responsavelEvento;
    binds.sugestoes = parecer.sugestoesParticipantes;
  }

  if (parecer.decisao) {
    atribuicoes.push(
      "NM_PARECER_CONSELHO = :andamento",
      "DT_FINALIZACAO = SYSDATE",
    );
  }

  await atualizarPatrocinioNaVersao(
    conexao,
    atual,
    parecer.andamento,
    atribuicoes,
    binds,
  );
}

export async function encaminharPatrocinioPorFerias(
  conexao: oracledb.Connection,
  atual: PatrocinioMovimentavel,
) {
  const resultado = await conexao.execute(
    `UPDATE DBACRESSEM.PATROCINIO p
        SET NM_ANDAMENTO = :andamento, NR_VERSAO = NVL(NR_VERSAO, 1) + 1
      WHERE p.ID_PATROCINIO = :id AND NVL(p.NR_VERSAO, 1) = :versao
        AND p.NM_ANDAMENTO = :anterior AND ${semDevolucaoPatrocinio}`,
    {
      id: atual.ID_PATROCINIO,
      versao: atual.NR_VERSAO,
      anterior: atual.NM_ANDAMENTO,
      andamento: fluxoPatrocinio.MARKETING.andamento,
    },
    { autoCommit: false },
  );

  return resultado.rowsAffected === 1;
}
