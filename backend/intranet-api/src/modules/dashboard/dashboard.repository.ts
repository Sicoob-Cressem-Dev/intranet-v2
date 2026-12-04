import oracledb from "oracledb";
export type AcessoDia = { DIA: string; ACESSOS: number };
export type PaginaAcesso = { DS_PAGINA: string; QUANTIDADE_ACESSOS: number };
export type Identidade = { usuario: string; nomeCompleto: string | null };

export const dashboardRepository = {
  async listarSemana() {
    const connection = await oracledb.getConnection();
    try {
      const result = await connection.execute<AcessoDia>(
        `
        WITH DIAS AS (
          SELECT TRUNC(SYSDATE) - 7 + LEVEL AS DIA
          FROM DUAL CONNECT BY LEVEL <= 7
        ), TOTAIS AS (
          SELECT TRUNC(DT_ACESSO) AS DIA,
                 COUNT(DISTINCT UPPER(TRIM(NM_USUARIO))) AS ACESSOS
          FROM DBACRESSEM.ACESSOS_INTRANET
          WHERE DT_ACESSO >= TRUNC(SYSDATE) - 6
            AND DT_ACESSO < TRUNC(SYSDATE) + 1
            AND DS_TELA IN ('/v1/me', '/v1/auth/me')
            AND UPPER(TRIM(NM_USUARIO)) <> 'ANONIMO'
          GROUP BY TRUNC(DT_ACESSO)
        )
        SELECT TO_CHAR(D.DIA, 'DY', 'NLS_DATE_LANGUAGE=PORTUGUESE') AS DIA,
               NVL(T.ACESSOS, 0) AS ACESSOS
        FROM DIAS D LEFT JOIN TOTAIS T ON T.DIA = D.DIA
        ORDER BY D.DIA`,
        {},
        { outFormat: oracledb.OUT_FORMAT_OBJECT },
      );
      return result.rows ?? [];
    } finally {
      await connection.close();
    }
  },

  async listarPaginas(usuario: string, paginas: string[], limit: number) {
    if (!paginas.length) return [];
    const binds: Record<string, string | number> = { usuario, limit };
    const placeholders = paginas
      .map((pagina, i) => {
        binds[`p${i}`] = pagina;
        return `:p${i}`;
      })
      .join(", ");
    const connection = await oracledb.getConnection();
    try {
      const result = await connection.execute<PaginaAcesso>(
        `
        SELECT DS_PAGINA, QUANTIDADE_ACESSOS FROM (
          SELECT DS_PAGINA, COUNT(*) AS QUANTIDADE_ACESSOS
          FROM DBACRESSEM.ACESSOS_PAGINAS_INTRANET
          WHERE UPPER(TRIM(NM_USUARIO)) = UPPER(:usuario)
            AND DT_ACESSO >= SYSDATE - 90
            AND DS_PAGINA IN (${placeholders})
          GROUP BY DS_PAGINA
          ORDER BY COUNT(*) DESC, MAX(DT_ACESSO) DESC, DS_PAGINA
        ) WHERE ROWNUM <= :limit`,
        binds,
        { outFormat: oracledb.OUT_FORMAT_OBJECT },
      );
      return result.rows ?? [];
    } finally {
      await connection.close();
    }
  },

  async registrarPagina(identidade: Identidade, pagina: string) {
    const connection = await oracledb.getConnection();
    try {
      const result = await connection.execute(
        `
        INSERT INTO DBACRESSEM.ACESSOS_PAGINAS_INTRANET
          (NM_USUARIO, NM_COMPLETO, DS_PAGINA, DT_ACESSO)
        SELECT :usuario, :nomeCompleto, :pagina, SYSDATE FROM DUAL
        WHERE NOT EXISTS (
          SELECT 1 FROM DBACRESSEM.ACESSOS_PAGINAS_INTRANET
          WHERE UPPER(TRIM(NM_USUARIO)) = UPPER(:usuario)
            AND DS_PAGINA = :pagina AND DT_ACESSO >= SYSDATE - 5/1440
        )`,
        { ...identidade, pagina },
        { autoCommit: true },
      );
      return (result.rowsAffected ?? 0) > 0;
    } finally {
      await connection.close();
    }
  },

  async registrarSessao(
    identidade: Identidade,
    ip: string | null,
    agente: string | null,
  ) {
    const connection = await oracledb.getConnection();
    try {
      await connection.execute(
        `
        INSERT INTO DBACRESSEM.ACESSOS_INTRANET
          (NM_USUARIO, NM_COMPLETO, DS_TELA, DS_METODO, DS_IP, DS_USER_AGENT, DT_ACESSO)
        SELECT :usuario, :nomeCompleto, '/v1/auth/me', 'GET', :ip, :agente, CURRENT_TIMESTAMP
        FROM DUAL WHERE NOT EXISTS (
          SELECT 1 FROM DBACRESSEM.ACESSOS_INTRANET
          WHERE UPPER(TRIM(NM_USUARIO)) = UPPER(:usuario)
            AND DS_TELA = '/v1/auth/me'
            AND DT_ACESSO >= TRUNC(SYSDATE)
            AND DT_ACESSO < TRUNC(SYSDATE) + 1
        )`,
        { ...identidade, ip, agente },
        { autoCommit: true },
      );
    } finally {
      await connection.close();
    }
  },
};
