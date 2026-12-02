import oracledb from "oracledb";
import type { RamalRow } from "./ramais.rules";

export type RamaisFiltros = {
  q: string | null;
  nome: string | null;
  ramal: string | null;
  departamento: string | null;
  login: string | null;
  email: string | null;
  cidade: string | null;
  sortBy: "nome" | "ramal" | "departamento";
  sortOrder: "ASC" | "DESC";
};

export const ramaisRepository = {
  async listar(filtros: RamaisFiltros) {
    const orderByMap = {
      nome: "BASE.NOME",
      ramal: "BASE.RAMAL",
      departamento: "BASE.DEPARTAMENTO",
    };

    const orderBy =
      `${orderByMap[filtros.sortBy]} ${filtros.sortOrder}`;

    const sql = `
      WITH FILTROS AS (
        SELECT
          :q AS Q,
          :nome AS NOME,
          :ramal AS RAMAL,
          :departamento AS DEPARTAMENTO,
          :login AS LOGIN,
          :email AS EMAIL,
          :cidade AS CIDADE
        FROM DUAL
      ),
      BASE AS (
        SELECT
          FS.ID_FUNCIONARIO AS ID,
          FS.NR_RAMAL AS RAMAL,
          FS.NM_FUNCIONARIO AS NOME,
          SSC.NM_SETOR AS DEPARTAMENTO,
          FS.EMAIL AS EMAIL,
          FS.NM_LOGIN AS LOGIN
        FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM FS
        INNER JOIN DBACRESSEM.SETOR_SICOOB_CRESSEM SSC
          ON SSC.ID_SETOR = FS.ID_SETOR
        WHERE FS.SN_ATIVO = 1
          AND UPPER(TRIM(NVL(FS.NM_FUNCIONARIO, ' ')))
            NOT IN ('SALA TI', 'EXTERNO', 'MONICA TESTE')
      )
      SELECT
        BASE.ID,
        BASE.RAMAL,
        BASE.NOME,
        BASE.DEPARTAMENTO,
        BASE.EMAIL,
        BASE.LOGIN
      FROM BASE
      CROSS JOIN FILTROS
      WHERE 1 = 1
        AND (
          FILTROS.NOME IS NULL
          OR UPPER(BASE.NOME) LIKE FILTROS.NOME
        )
        AND (
          FILTROS.RAMAL IS NULL
          OR TO_CHAR(BASE.RAMAL) LIKE '%' || FILTROS.RAMAL || '%'
        )
        AND (
          FILTROS.DEPARTAMENTO IS NULL
          OR UPPER(BASE.DEPARTAMENTO) LIKE FILTROS.DEPARTAMENTO
        )
        AND (
          FILTROS.LOGIN IS NULL
          OR UPPER(BASE.LOGIN) LIKE FILTROS.LOGIN
        )
        AND (
          FILTROS.EMAIL IS NULL
          OR UPPER(BASE.EMAIL) LIKE FILTROS.EMAIL
        )
        AND (
          FILTROS.Q IS NULL
          OR UPPER(BASE.NOME) LIKE FILTROS.Q
          OR UPPER(BASE.DEPARTAMENTO) LIKE FILTROS.Q
          OR UPPER(BASE.EMAIL) LIKE FILTROS.Q
          OR UPPER(BASE.LOGIN) LIKE FILTROS.Q
          OR TO_CHAR(BASE.RAMAL) LIKE
            '%' || REPLACE(FILTROS.Q, '%', '') || '%'
        )
      ORDER BY ${orderBy}
    `;

    const connection = await oracledb.getConnection();

    try {
      const result = await connection.execute<RamalRow>(
        sql,
        {
          q: filtros.q,
          nome: filtros.nome,
          ramal: filtros.ramal,
          departamento: filtros.departamento,
          login: filtros.login,
          email: filtros.email,
          cidade: filtros.cidade,
        },
        {
          outFormat: oracledb.OUT_FORMAT_OBJECT,
        }
      );

      return result.rows || [];
    } finally {
      await connection.close();
    }
  },
};