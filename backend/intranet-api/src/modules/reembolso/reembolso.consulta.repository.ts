import oracledb from "oracledb";
import type {
  ConsultaReembolso,
  EscopoConsultaReembolso,
  VinculoReembolso,
} from "./reembolso.types";

type LinhaSolicitacao = {
  id: number;
  nome: string | null;
  cpfFinal: string | null;
  cidade: string | null;
  dataAbertura: string | null;
  dataIda: string | null;
  dataVolta: string | null;
  status: string | null;
  concluido: 0 | 1;
};

type LinhaIndicador = {
  status: string | null;
  quantidade: number;
  filtrados: number;
};

type LinhaDetalhe = LinhaSolicitacao & {
  versao: string;
  cpfCompleto: string | null;
  dataConclusao: string | null;
  autor: string | null;
  justificativa: string | null;
  banco: string | null;
  agencia: string | null;
  conta: string | null;
  parecerFinanceiro: string | null;
  parecerGerencia: string | null;
  parecerGerenciaSuperior: string | null;
  parecerDiretoria: string | null;
  responsavelFinanceiro: string | null;
  responsavelGerencia: string | null;
  responsavelGerenciaSuperior: string | null;
  responsavelDiretoria: string | null;
  despesaId: number | null;
  tipo: string | null;
  descricao: string | null;
  valor: number | null;
  temComprovante: 0 | 1;
};

export const cpfSolicitacao =
  "REGEXP_REPLACE(s.NR_CPF_FUNCIONARIO, '[^0-9]', '')";

const beneficiarioDaSessao = [
  "s.ID_SOLICITANTE = NULLIF(:idFuncionario, 0)",
  `(s.ID_SOLICITANTE IS NULL AND ${cpfSolicitacao} = :cpfFuncionario
      AND (SELECT COUNT(*) FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM f
           WHERE REGEXP_REPLACE(f.NR_CPF, '[^0-9]', '') = :cpfFuncionario) = 1)`,
];

const colunasSolicitacao = `
  s.ID_SOLICITACAO_REEMBOLSO_DESPESA AS "id", s.NM_FUNCIONARIO AS "nome",
  CASE WHEN LENGTH(${cpfSolicitacao}) = 11 THEN SUBSTR(${cpfSolicitacao}, -4) END AS "cpfFinal",
  s.NM_CIDADE AS "cidade", TO_CHAR(s.DT_ABERTURA, 'YYYY-MM-DD') AS "dataAbertura",
  TO_CHAR(s.DT_IDA, 'YYYY-MM-DD') AS "dataIda", TO_CHAR(s.DT_VOLTA, 'YYYY-MM-DD') AS "dataVolta",
  TRIM(s.DESC_ANDAMENTO) AS "status",
  CASE WHEN s.SN_FINALIZADO = 1 THEN 1 ELSE 0 END AS "concluido"`;

function restringirSolicitacao(
  restricao: EscopoConsultaReembolso["restricaoSolicitacao"],
  sql: string,
  binds: Record<string, string | number | null>,
) {
  if (!restricao) return sql;
  binds.idBeneficiarioRestrito = restricao.idBeneficiario;
  binds.loginAberturaRestrito = restricao.loginAbertura;
  return `(${sql}) AND s.ID_SOLICITANTE = :idBeneficiarioRestrito
    AND UPPER(TRIM(s.NM_LOGIN_ABERTURA)) = :loginAberturaRestrito`;
}

export function filtroVisibilidade(escopo: EscopoConsultaReembolso) {
  const binds: Record<string, string | number | null> = {};
  if (escopo.tipo === "geral")
    return {
      sql: restringirSolicitacao(escopo.restricaoSolicitacao, "1 = 1", binds),
      binds,
    };

  binds.login = escopo.login;
  binds.idFuncionario = escopo.idFuncionario ?? 0;
  binds.cpfFuncionario = escopo.cpfFuncionario;
  binds.nomeLegado = escopo.nomeLegado;

  // Nome é usado apenas em registros históricos sem identidade persistida.
  const condicoes = [
    beneficiarioDaSessao[0],
    "s.ID_APROV_GERENCIA = NULLIF(:idFuncionario, 0)",
    "s.ID_APROV_GERENCIA_SUP = NULLIF(:idFuncionario, 0)",
    "s.ID_APROV_DIRETORIA = NULLIF(:idFuncionario, 0)",
    "UPPER(TRIM(s.NM_LOGIN_ABERTURA)) = :login",
    beneficiarioDaSessao[1],
    `(
      (SELECT COUNT(*) FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM f
       WHERE UPPER(TRIM(f.NM_FUNCIONARIO)) = :nomeLegado) = 1
      AND (
        (TRIM(s.NM_LOGIN_ABERTURA) IS NULL AND UPPER(TRIM(s.NM_USUARIO_ABERTURA)) = :nomeLegado)
        OR (s.ID_SOLICITANTE IS NULL AND ${cpfSolicitacao} IS NULL
            AND UPPER(TRIM(s.NM_FUNCIONARIO)) = :nomeLegado)
      )
    )`,
  ];

  const secretaria = filtroSecretaria(escopo, binds);
  if (secretaria) condicoes.push(secretaria);

  return {
    sql: restringirSolicitacao(
      escopo.restricaoSolicitacao,
      `(${condicoes.join(" OR ")})`,
      binds,
    ),
    binds,
  };
}

function filtroSecretaria(
  escopo: VinculoReembolso,
  binds: Record<string, string | number | null>,
) {
  if (escopo.loginsSecretaria.length > 0) {
    const logins = escopo.loginsSecretaria.map((login, i) => {
      const chave = `loginSecretaria${i}`;
      binds[chave] = login;
      return `:${chave}`;
    });

    return `EXISTS (
      SELECT 1
      FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM f
      LEFT JOIN DBACRESSEM.CARGO_GERENTES_SICOOB_CRESSEM c ON c.ID_CARGO = f.ID_CARGO
      WHERE (
        UPPER(TRIM(c.NM_NIVEL)) = 'DIRETORIA'
        OR (f.SN_ATIVO = 1 AND UPPER(TRIM(f.NM_LOGIN)) IN (${logins.join(", ")})
            AND (SELECT COUNT(*) FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM outro
                 WHERE outro.SN_ATIVO = 1
                   AND UPPER(TRIM(outro.NM_LOGIN)) = UPPER(TRIM(f.NM_LOGIN))) = 1)
      )
      AND (f.ID_FUNCIONARIO = s.ID_SOLICITANTE OR (
        s.ID_SOLICITANTE IS NULL AND (
          (LENGTH(${cpfSolicitacao}) = 11
            AND REGEXP_REPLACE(f.NR_CPF, '[^0-9]', '') = ${cpfSolicitacao}
            AND (SELECT COUNT(*) FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM mesmoCpf
                 WHERE REGEXP_REPLACE(mesmoCpf.NR_CPF, '[^0-9]', '') =
                       REGEXP_REPLACE(f.NR_CPF, '[^0-9]', '')) = 1)
          OR (${cpfSolicitacao} IS NULL
              AND UPPER(TRIM(f.NM_FUNCIONARIO)) = UPPER(TRIM(s.NM_FUNCIONARIO))
              AND (SELECT COUNT(*) FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM homonimo
                   WHERE UPPER(TRIM(homonimo.NM_FUNCIONARIO)) = UPPER(TRIM(f.NM_FUNCIONARIO))) = 1)
        )
      ))
    )`;
  }
  return null;
}

export function filtroEdicaoReembolso(escopo: VinculoReembolso) {
  const binds: Record<string, string | number | null> = {
    idFuncionario: escopo.idFuncionario ?? 0,
    cpfFuncionario: escopo.cpfFuncionario,
  };
  const beneficiario = `(${beneficiarioDaSessao.join(" OR ")})`;
  const secretaria = filtroSecretaria(escopo, binds);
  return {
    beneficiario,
    binds,
    sql: restringirSolicitacao(
      escopo.restricaoSolicitacao,
      secretaria ? `(${beneficiario} OR ${secretaria})` : beneficiario,
      binds,
    ),
  };
}

const filtrosSql = `
  (:pesquisa IS NULL
    OR UPPER(s.NM_FUNCIONARIO) LIKE :pesquisa ESCAPE '!'
    OR UPPER(s.NM_CIDADE) LIKE :pesquisa ESCAPE '!'
    OR UPPER(s.DESC_ANDAMENTO) LIKE :pesquisa ESCAPE '!'
    OR (:cpfPesquisa IS NOT NULL AND ${cpfSolicitacao} LIKE :cpfPesquisa))
  AND (:cpf IS NULL OR ${cpfSolicitacao} = :cpf)
  AND (:cidade IS NULL OR UPPER(s.NM_CIDADE) LIKE :cidade ESCAPE '!')
  AND (:status IS NULL OR UPPER(TRIM(s.DESC_ANDAMENTO)) = :status)
`;

function buscaParcial(valor: string | undefined) {
  return valor ? `%${valor.toUpperCase().replace(/[!%_]/g, "!$&")}%` : null;
}

export async function listarSolicitacoes(
  connection: oracledb.Connection,
  { pesquisa, cpf, cidade, status, page, limit }: ConsultaReembolso,
  escopo: EscopoConsultaReembolso,
) {
  const visibilidade = filtroVisibilidade(escopo);
  const digitos = pesquisa?.replace(/\D/g, "");
  const binds: oracledb.BindParameters = {
    ...visibilidade.binds,
    pesquisa: buscaParcial(pesquisa),
    cpfPesquisa: digitos ? `%${digitos}%` : null,
    cpf: cpf || null,
    cidade: buscaParcial(cidade),
    status: status?.toUpperCase() || null,
  };
  const options = { outFormat: oracledb.OUT_FORMAT_OBJECT };
  const resumo = await connection.execute<LinhaIndicador>(
    `SELECT MIN(TRIM(s.DESC_ANDAMENTO)) AS "status", COUNT(*) AS "quantidade",
            COUNT(CASE WHEN ${filtrosSql} THEN 1 END) AS "filtrados"
     FROM DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA s
     WHERE ${visibilidade.sql}
     GROUP BY UPPER(TRIM(s.DESC_ANDAMENTO))
     ORDER BY "status"`,
    binds,
    options,
  );
  const indicadores = resumo.rows ?? [];
  const total = indicadores.reduce((soma, linha) => soma + linha.filtrados, 0);
  let items: LinhaSolicitacao[] = [];
  const offset = (page - 1) * limit;

  if (offset < total) {
    const lista = await connection.execute<LinhaSolicitacao>(
      `SELECT ${colunasSolicitacao}
       FROM DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA s
       WHERE ${visibilidade.sql} AND ${filtrosSql}
       ORDER BY s.DT_ABERTURA DESC NULLS LAST, NVL(s.SN_FINALIZADO, 0) ASC,
                UPPER(NVL(s.NM_FUNCIONARIO, ' ')) ASC, s.ID_SOLICITACAO_REEMBOLSO_DESPESA DESC
       OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
      { ...binds, offset, limit },
      options,
    );
    items = lista.rows ?? [];
  }

  return {
    items: items.map((item) => ({ ...item, concluido: item.concluido === 1 })),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    indicadores: {
      total: indicadores.reduce((soma, linha) => soma + linha.quantidade, 0),
      porStatus: indicadores.map(({ status, quantidade }) => ({
        status,
        quantidade,
      })),
    },
  };
}

export async function detalharSolicitacao(
  connection: oracledb.Connection,
  id: number,
  escopo: EscopoConsultaReembolso,
  leitor: { financeiro: boolean; login: string; imprimir?: boolean },
) {
  const visibilidade = filtroVisibilidade(escopo);
  const podeVerConta =
    "(:financeiro = 1 OR UPPER(TRIM(s.NM_LOGIN_ABERTURA)) = :loginLeitor OR s.ID_SOLICITANTE = NULLIF(:idLeitor, 0))";
  const result = await connection.execute<LinhaDetalhe>(
    `SELECT ${colunasSolicitacao},
            TO_CHAR(s.ORA_ROWSCN) AS "versao",
            CASE WHEN :imprimir = 1 AND LENGTH(${cpfSolicitacao}) = 11 THEN ${cpfSolicitacao} END AS "cpfCompleto",
            CASE WHEN s.SN_FINALIZADO = 1 THEN TO_CHAR(s.DT_FINALIZADO, 'YYYY-MM-DD') END AS "dataConclusao",
            s.NM_USUARIO_ABERTURA AS "autor", s.DESC_JTF_EVENTO AS "justificativa",
            CASE WHEN ${podeVerConta} THEN TRIM(s.NR_BANCO) END AS "banco",
            CASE WHEN ${podeVerConta} THEN TRIM(s.CD_AGENCIA) END AS "agencia",
            CASE WHEN ${podeVerConta} THEN TRIM(s.NR_CONTA) END AS "conta",
            s.DESC_PRC_FINANCEIRO AS "parecerFinanceiro",
            s.DESC_PRC_GERENCIA AS "parecerGerencia",
            s.DESC_PRC_GERENCIA_SUP AS "parecerGerenciaSuperior",
            s.DESC_PRC_DIRETORIA AS "parecerDiretoria",
            s.NM_FNC_FINANCEIRO AS "responsavelFinanceiro",
            s.NM_FNC_GERENCIA AS "responsavelGerencia",
            s.NM_FNC_GERENCIA_SUP AS "responsavelGerenciaSuperior",
            s.NM_FNC_DIRETORIA AS "responsavelDiretoria",
            d.ID_DESPESA_SOLICITADA AS "despesaId", d.TP_DESPESA AS "tipo",
            d.DESC_DESPESA AS "descricao", d.VALOR AS "valor",
            CASE WHEN TRIM(d.COMPROVANTE) IS NOT NULL THEN 1 ELSE 0 END AS "temComprovante"
     FROM DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA s
     LEFT JOIN DBACRESSEM.DESPESA_SOLICITADA d ON d.ID_SOLICITACAO = s.ID_SOLICITACAO_REEMBOLSO_DESPESA
     WHERE s.ID_SOLICITACAO_REEMBOLSO_DESPESA = :id AND ${visibilidade.sql}
       AND (:imprimir = 0 OR UPPER(TRIM(s.DESC_ANDAMENTO)) = 'APROVADO')
     ORDER BY d.ID_DESPESA_SOLICITADA`,
    {
      ...visibilidade.binds,
      id,
      financeiro: Number(leitor.financeiro),
      imprimir: Number(Boolean(leitor.financeiro && leitor.imprimir)),
      loginLeitor: leitor.login,
      idLeitor: escopo.tipo === "vinculado" ? (escopo.idFuncionario ?? 0) : 0,
    },
    { outFormat: oracledb.OUT_FORMAT_OBJECT },
  );
  const linhas = result.rows ?? [];
  const solicitacao = linhas[0];
  if (!solicitacao) return null;

  const despesas = linhas.flatMap(
    ({ despesaId, tipo, descricao, valor, temComprovante }) =>
      despesaId === null
        ? []
        : [
            {
              id: despesaId,
              tipo,
              descricao,
              valor: valor ?? 0,
              temComprovante: temComprovante === 1,
            },
          ],
  );
  const {
    nome,
    cpfFinal,
    cidade,
    dataAbertura,
    dataIda,
    dataVolta,
    status,
    concluido,
    autor,
    justificativa,
    banco,
    agencia,
    conta,
    parecerFinanceiro,
    parecerGerencia,
    parecerGerenciaSuperior,
    parecerDiretoria,
    versao,
    cpfCompleto,
    dataConclusao,
    responsavelFinanceiro,
    responsavelGerencia,
    responsavelGerenciaSuperior,
    responsavelDiretoria,
  } = solicitacao;

  return {
    id,
    versao,
    cpfCompleto,
    dataConclusao,
    nome,
    cpfFinal,
    cidade,
    dataAbertura,
    dataIda,
    dataVolta,
    status,
    concluido: concluido === 1,
    autor,
    justificativa,
    dadosBancarios:
      banco || agencia || conta ? { banco, agencia, conta } : null,
    pareceres: {
      financeiro: parecerFinanceiro,
      gerencia: parecerGerencia,
      gerenciaSuperior: parecerGerenciaSuperior,
      diretoria: parecerDiretoria,
    },
    responsaveisParecer: {
      financeiro: responsavelFinanceiro,
      gerencia: responsavelGerencia,
      gerenciaSuperior: responsavelGerenciaSuperior,
      diretoria: responsavelDiretoria,
    },
    despesas,
    total:
      despesas.reduce(
        (soma, despesa) => soma + Math.round(despesa.valor * 100),
        0,
      ) / 100,
  };
}

export async function buscarComprovanteAutorizado(
  connection: oracledb.Connection,
  id: number,
  despesaId: number,
  escopo: EscopoConsultaReembolso,
): Promise<string | null> {
  const visibilidade = filtroVisibilidade(escopo);
  const result = await connection.execute<{ COMPROVANTE: string | null }>(
    `SELECT d.COMPROVANTE FROM DBACRESSEM.DESPESA_SOLICITADA d
     JOIN DBACRESSEM.SOLICITACAO_REEMBOLSO_DESPESA s ON s.ID_SOLICITACAO_REEMBOLSO_DESPESA = d.ID_SOLICITACAO
     WHERE s.ID_SOLICITACAO_REEMBOLSO_DESPESA = :id
       AND d.ID_DESPESA_SOLICITADA = :despesaId AND ${visibilidade.sql}`,
    { ...visibilidade.binds, id, despesaId },
    { outFormat: oracledb.OUT_FORMAT_OBJECT },
  );
  return result.rows?.[0]?.COMPROVANTE?.trim() || null;
}
