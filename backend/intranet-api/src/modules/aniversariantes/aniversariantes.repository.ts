import oracledb from "oracledb";

export type AniversarianteRow = {
  NOME: string;
  SETOR: string;
  RAMAL: string | number | null;
};

export type AniversarianteMesRow = AniversarianteRow & {
  DIA: number;
  MES: number;
};

const SQL_BASE = `
  FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM FS
  INNER JOIN DBACRESSEM.SETOR_SICOOB_CRESSEM SC
    ON FS.ID_SETOR = SC.ID_SETOR
  WHERE FS.SN_ATIVO = 1
    AND UPPER(TRIM(NVL(FS.NM_FUNCIONARIO, ' ')))
      NOT IN ('SALA TI', 'EXTERNO', 'MONICA TESTE')
`;

export const aniversariantesRepository = {
  async listarHoje(): Promise<AniversarianteRow[]> {
    const sql = `
      SELECT FS.NM_FUNCIONARIO AS NOME,
        SC.NM_SETOR AS SETOR, FS.NR_RAMAL AS RAMAL
      ${SQL_BASE}
        AND TO_CHAR(FS.DT_NASCIMENTO, 'DDMM') = TO_CHAR(SYSDATE, 'DDMM')
      ORDER BY FS.NM_FUNCIONARIO
    `;

    const connection = await oracledb.getConnection();

    try {
      const result = await connection.execute<AniversarianteRow>(
        sql,
        {},
        {
          outFormat: oracledb.OUT_FORMAT_OBJECT,
        },
      );
      return result.rows ?? [];
    } finally {
      await connection.close();
    }
  },

  async listarPorMes(mes: number): Promise<AniversarianteMesRow[]> {
    const sql = `
      SELECT FS.NM_FUNCIONARIO AS NOME,
        SC.NM_SETOR AS SETOR, FS.NR_RAMAL AS RAMAL,
        TO_NUMBER(TO_CHAR(FS.DT_NASCIMENTO, 'DD')) AS DIA,
        TO_NUMBER(TO_CHAR(FS.DT_NASCIMENTO, 'MM')) AS MES
      ${SQL_BASE}
        AND TO_NUMBER(TO_CHAR(FS.DT_NASCIMENTO, 'MM')) = :mes
      ORDER BY DIA, NOME
    `;

    const connection = await oracledb.getConnection();

    try {
      const result = await connection.execute<AniversarianteMesRow>(
        sql,
        { mes },
        {
          outFormat: oracledb.OUT_FORMAT_OBJECT,
        },
      );
      return result.rows ?? [];
    } finally {
      await connection.close();
    }
  },
};
