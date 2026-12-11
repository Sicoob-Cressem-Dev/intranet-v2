import oracledb from "oracledb";
import type { ImageInput, ImageQuery } from "./banco-imagens.schema";
import type { ImageFile } from "./banco-imagens.rules";
import { AppError } from "../../shared/errors/app-error";

const T = "DBACRESSEM.INTRANET_BANCO_IMAGENS";
const C = "DBACRESSEM.INTRANET_BANCO_IMAGENS_CATEG";
const D = "DBACRESSEM.INTRANET_BANCO_IMAGENS_DOWNLOAD";
const columns = `I.ID_IMAGEM,I.ID_CATEGORIA,C.NM_CATEGORIA,I.NM_TITULO,I.DS_DESCRICAO,I.DS_PALAVRAS_CHAVE,I.DS_INSTRUCOES_USO,I.NM_ARQUIVO,I.TP_MIME,I.DS_EXTENSAO,I.NR_TAMANHO_BYTES,I.NR_LARGURA,I.NR_ALTURA,I.TP_ORIENTACAO,I.ST_ATIVO,I.ST_DESTAQUE,TO_CHAR(I.DT_INICIO,'YYYY-MM-DD') DT_INICIO,TO_CHAR(I.DT_FIM,'YYYY-MM-DD') DT_FIM,I.CRIADO_POR,I.ATUALIZADO_POR,TO_CHAR(I.DT_CRIACAO,'DD/MM/YYYY HH24:MI:SS') DT_CRIACAO,TO_CHAR(I.DT_ATUALIZACAO,'DD/MM/YYYY HH24:MI:SS') DT_ATUALIZACAO,(SELECT COUNT(*) FROM ${D} D WHERE D.ID_IMAGEM=I.ID_IMAGEM) QTD_DOWNLOADS`;
const from = `FROM ${T} I LEFT JOIN ${C} C ON C.ID_CATEGORIA=I.ID_CATEGORIA`;
const visible =
  "I.ST_ATIVO='S' AND (I.DT_INICIO IS NULL OR TRUNC(I.DT_INICIO)<=TRUNC(SYSDATE)) AND (I.DT_FIM IS NULL OR TRUNC(I.DT_FIM)>=TRUNC(SYSDATE))";

export type Audit = {
  login: string;
  name: string;
  ip: string;
};

async function read<T>(sql: string, binds: oracledb.BindParameters = {}) {
  const conn = await oracledb.getConnection();
  try {
    return (
      (
        await conn.execute<T>(sql, binds, {
          outFormat: oracledb.OUT_FORMAT_OBJECT,
        })
      ).rows ?? []
    );
  } finally {
    await conn.close();
  }
}
async function write<T>(
  audit: Audit,
  action: string,
  fn: (conn: oracledb.Connection) => Promise<T>,
) {
  const conn = await oracledb.getConnection();
  try {
    conn.module = "INTRANET";
    conn.action = action;
    conn.clientId = audit.login;
    conn.clientInfo = audit.ip;
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    try {
      conn.module = "";
      conn.action = "";
      conn.clientId = "";
      conn.clientInfo = "";
    } finally {
      await conn.close();
    }
  }
}
const orders = {
  RECENTES: "I.ST_DESTAQUE DESC,I.DT_CRIACAO DESC,I.ID_IMAGEM DESC",
  ANTIGAS: "I.DT_CRIACAO,I.ID_IMAGEM",
  TITULO_ASC: "UPPER(I.NM_TITULO),I.ID_IMAGEM",
  TITULO_DESC: "UPPER(I.NM_TITULO) DESC,I.ID_IMAGEM",
  MAIS_BAIXADAS: "QTD_DOWNLOADS DESC,I.DT_CRIACAO DESC,I.ID_IMAGEM DESC",
};
export const bancoImagensRepository = {
  categorias: (somenteAtivas = true) =>
    read(
      `SELECT C.ID_CATEGORIA,C.NM_CATEGORIA,C.DS_CATEGORIA,C.ST_ATIVO,(SELECT COUNT(*) FROM ${T} I WHERE I.ID_CATEGORIA=C.ID_CATEGORIA) QTD_IMAGENS FROM ${C} C WHERE (:ativas='N' OR C.ST_ATIVO='S') ORDER BY C.NM_CATEGORIA`,
      { ativas: somenteAtivas ? "S" : "N" },
    ),
  async listar(q: ImageQuery) {
    const where = ["1=1"];
    const binds: Record<string, string | number> = {};
    if (q.status === "ATIVOS") where.push(visible);
    if (q.status === "INATIVOS") where.push("I.ST_ATIVO='N'");
    if (q.busca) {
      where.push(
        "(UPPER(I.NM_TITULO) LIKE :busca OR UPPER(I.DS_DESCRICAO) LIKE :busca OR UPPER(I.DS_PALAVRAS_CHAVE) LIKE :busca OR UPPER(C.NM_CATEGORIA) LIKE :busca)",
      );
      binds.busca = `%${q.busca.toUpperCase()}%`;
    }
    if (q.idCategoria) {
      where.push("I.ID_CATEGORIA=:categoria");
      binds.categoria = q.idCategoria;
    }
    if (q.orientacao) {
      where.push("I.TP_ORIENTACAO=:orientacao");
      binds.orientacao = q.orientacao;
    }
    if (q.destaque !== "TODOS") {
      where.push("I.ST_DESTAQUE=:destaque");
      binds.destaque = q.destaque;
    }
    const base = from + " WHERE " + where.join(" AND ");
    const count = await read<{
      TOTAL: number;
    }>(`SELECT COUNT(*) TOTAL ${base}`, binds);
    const total = count[0]?.TOTAL ?? 0;
    const totalPaginas = Math.max(1, Math.ceil(total / q.limite));
    const pagina = Math.min(q.pagina, totalPaginas);
    const items = await read(
      `SELECT ${columns} ${base} ORDER BY ${orders[q.ordenacao]} OFFSET :offset ROWS FETCH NEXT :limite ROWS ONLY`,
      { ...binds, offset: (pagina - 1) * q.limite, limite: q.limite },
    );
    return {
      items,
      pagination: {
        pagina,
        limite: q.limite,
        total,
        totalPaginas,
        temAnterior: pagina > 1,
        temProxima: pagina < totalPaginas,
      },
    };
  },
  async detalhe(id: number) {
    return (
      await read(`SELECT ${columns} ${from} WHERE I.ID_IMAGEM=:id`, { id })
    )[0];
  },
  async arquivo(id: number) {
    const conn = await oracledb.getConnection();
    try {
      return (
        await conn.execute<{
          NM_ARQUIVO: string;
          TP_MIME: string;
          BL_ARQUIVO: Buffer;
        }>(
          `SELECT NM_ARQUIVO,TP_MIME,BL_ARQUIVO FROM ${T} WHERE ID_IMAGEM=:id AND DBMS_LOB.GETLENGTH(BL_ARQUIVO)<=20971520`,
          { id },
          {
            outFormat: oracledb.OUT_FORMAT_OBJECT,
            fetchInfo: { BL_ARQUIVO: { type: oracledb.BUFFER } },
          },
        )
      ).rows?.[0];
    } finally {
      await conn.close();
    }
  },
  async salvar(
    id: number | null,
    v: ImageInput,
    file: ImageFile | undefined,
    audit: Audit,
  ) {
    return write(audit, "banco_imagens_salvar", async (conn) => {
      const cat = await conn.execute(
        `SELECT ID_CATEGORIA FROM ${C} WHERE ID_CATEGORIA=:categoria AND ST_ATIVO='S'`,
        { categoria: v.idCategoria },
      );
      if (!cat.rows?.length)
        throw new AppError(400, "Categoria inválida ou inativa.");
      const binds = {
        titulo: v.titulo,
        categoria: v.idCategoria,
        descricao: v.descricao || null,
        palavras: v.palavrasChave || null,
        instrucoes: v.instrucoesUso || null,
        ativo: v.stAtivo,
        destaque: v.stDestaque,
        inicio: v.dtInicio || null,
        fim: v.dtFim || null,
        usuario: audit.login,
      };
      const fileBinds: oracledb.BindParameters = file
        ? {
            nome: file.name,
            mime: file.mime,
            ext: file.extension,
            bytes: file.bytes,
            largura: file.width,
            altura: file.height,
            orientacao: file.orientation,
            blob: { val: file.blob, type: oracledb.BLOB },
          }
        : {};
      if (id === null) {
        if (!file) throw new AppError(400, "Arquivo obrigatório.");
        const result = await conn.execute<{
          novoId: number[];
        }>(
          `INSERT INTO ${T} (NM_TITULO,ID_CATEGORIA,DS_DESCRICAO,DS_PALAVRAS_CHAVE,DS_INSTRUCOES_USO,ST_ATIVO,ST_DESTAQUE,DT_INICIO,DT_FIM,CRIADO_POR,NM_ARQUIVO,TP_MIME,DS_EXTENSAO,NR_TAMANHO_BYTES,NR_LARGURA,NR_ALTURA,TP_ORIENTACAO,BL_ARQUIVO) VALUES (:titulo,:categoria,:descricao,:palavras,:instrucoes,:ativo,:destaque,TO_DATE(:inicio,'YYYY-MM-DD'),TO_DATE(:fim,'YYYY-MM-DD'),:usuario,:nome,:mime,:ext,:bytes,:largura,:altura,:orientacao,:blob) RETURNING ID_IMAGEM INTO :novoId`,
          {
            ...binds,
            ...fileBinds,
            novoId: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
          },
        );
        return { idImagem: result.outBinds?.novoId[0] };
      }
      const result = await conn.execute(
        `UPDATE ${T} SET NM_TITULO=:titulo,ID_CATEGORIA=:categoria,DS_DESCRICAO=:descricao,DS_PALAVRAS_CHAVE=:palavras,DS_INSTRUCOES_USO=:instrucoes,ST_ATIVO=:ativo,ST_DESTAQUE=:destaque,DT_INICIO=TO_DATE(:inicio,'YYYY-MM-DD'),DT_FIM=TO_DATE(:fim,'YYYY-MM-DD'),ATUALIZADO_POR=:usuario,DT_ATUALIZACAO=SYSDATE ${file ? ",NM_ARQUIVO=:nome,TP_MIME=:mime,DS_EXTENSAO=:ext,NR_TAMANHO_BYTES=:bytes,NR_LARGURA=:largura,NR_ALTURA=:altura,TP_ORIENTACAO=:orientacao,BL_ARQUIVO=:blob" : ""} WHERE ID_IMAGEM=:id`,
        { ...binds, ...fileBinds, id },
      );
      if (!result.rowsAffected)
        throw new AppError(404, "Imagem não encontrada.");
      return { idImagem: id };
    });
  },
  alterar(
    id: number,
    field: "ST_ATIVO" | "ST_DESTAQUE",
    value: string,
    audit: Audit,
  ) {
    return write(audit, "banco_imagens_alterar", async (conn) => {
      const result = await conn.execute(
        `UPDATE ${T} SET ${field}=:valor,ATUALIZADO_POR=:usuario,DT_ATUALIZACAO=SYSDATE WHERE ID_IMAGEM=:id`,
        { valor: value, usuario: audit.login, id },
      );
      if (!result.rowsAffected)
        throw new AppError(404, "Imagem não encontrada.");
    });
  },
  excluir(id: number, audit: Audit) {
    return write(audit, "banco_imagens_excluir", async (conn) => {
      await conn.execute(`DELETE FROM ${D} WHERE ID_IMAGEM=:id`, { id });
      const result = await conn.execute(
        `DELETE FROM ${T} WHERE ID_IMAGEM=:id`,
        { id },
      );
      if (!result.rowsAffected)
        throw new AppError(404, "Imagem não encontrada.");
    });
  },
  registrarDownload(id: number, audit: Audit) {
    return write(audit, "banco_imagens_download", async (conn) => {
      await conn.execute(
        `INSERT INTO ${D} (ID_IMAGEM,LOGIN_USUARIO,NOME_USUARIO,IP_USUARIO) VALUES (:id,:login,:nome,:ip)`,
        { id, login: audit.login, nome: audit.name, ip: audit.ip },
      );
    });
  },
};
