import oracledb from "oracledb";
import { AD_GROUPS } from "../../config/ad-groups";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";
import type { AuthTokenPayload } from "../auth/auth.types";
import { contextoHomologacaoPatrocinio } from "./patrocinio.homologacao";
import {
  acoesParecerPatrocinio,
  podeAtuarConselhoPatrocinio,
} from "./patrocinio.parecer.rules";
import {
  colunasMovimentacao,
  semDevolucaoPatrocinio,
  type PatrocinioMovimentavel,
} from "./patrocinio.parecer.repository";
import type {
  ConsultaPatrocinio,
  StatusPatrocinio,
  TipoAnexoPatrocinio,
} from "./patrocinio.consulta.schema";

type Conexao = oracledb.Connection;

type Escopo = {
  login: string;
  nome: string | null;
  funcionarioId: string | null;
  gerenteId: string | null;
  visaoGeral: number;
  suporte: number;
  loginsHomologacao?: string;
};

type Linha = {
  id: number;
  nomeFantasia: string | null;
  documentoFinal: string | null;
  documentoCompleto: string | null;
  funcionario: string | null;
  cidade: string | null;
  abertura: string | null;
  inicioEvento: string | null;
  fimEvento: string | null;
  andamento: string | null;
  status: StatusPatrocinio;
};

type Detalhe = Linha & {
  versao: number;
  responsavelEvento: string | null;
  sugestoesParticipantes: string | null;
  contaCooperativa: number | null;
  descricao: string | null;
  resumo: string | null;
  vinculo: string | null;
  servicos: string | null;
  saldoMedio: number | null;
  rentabilidade: number | null;
  retornoAnterior: string | null;
  apoioFinanceiro: number | null;
  valor: number | null;
  insumos: number | null;
  estimativaInsumos: number | null;
  motorista: number | null;
  funcionarios: number | null;
  semFins: number | null;
  auditorioCentro: number | null;
  auditorioSede: number | null;
  visaoNegocio: number;
  oficio: string | null;
  painelSisbr: string | null;
  declaracao: string | null;
  autorGerencia: string | null;
  parecerGerencia: string | null;
  dataGerencia: string | null;
  autorMarketing: string | null;
  parecerMarketing: string | null;
  dataMarketing: string | null;
  autorDiretoria: string | null;
  parecerDiretoria: string | null;
  dataDiretoria: string | null;
  autorConselho: string | null;
  parecerConselho: string | null;
  dataConselho: string | null;
};

type Dia = { data: string | null; inicio: string | null; fim: string | null };

type Pagamento = {
  favorecido: string;
  documentoFinal: string | null;
  documentoCompleto: string | null;
  banco: string;
  agencia: string | null;
  conta: string;
  tipo: string;
};

type Auditorio = {
  convidados: number | null;
  usaMicrofone: number | null;
  microfones: number | null;
  projetor: number | null;
  apresentacao: string | null;
  audioExterno: number | null;
  operador: number | null;
  aoVivo: number | null;
  plataformas: string | null;
  internet: number | null;
  justificativa: string | null;
  observacoes: string | null;
};

type Evento = {
  versao: number;
  acao: string;
  etapa: string;
  destino: string | null;
  responsavel: string | null;
  anterior: string | null;
  situacao: string;
  motivo: string | null;
  observacao: string | null;
  autor: string;
  data: string;
  anteriorGerencia: string | null;
  anteriorMarketing: string | null;
  anteriorDiretoria: string | null;
  anteriorConselho: string | null;
  autorAnteriorGerencia: string | null;
  autorAnteriorMarketing: string | null;
  autorAnteriorDiretoria: string | null;
  autorAnteriorConselho: string | null;
  dataAnteriorGerencia: string | null;
  dataAnteriorMarketing: string | null;
  dataAnteriorDiretoria: string | null;
  dataAnteriorConselho: string | null;
};

const options = { outFormat: oracledb.OUT_FORMAT_OBJECT };

const idDiretorPresidente = 94;

async function usarConexao<T>(operacao: (conexao: Conexao) => Promise<T>) {
  const conexao = await oracledb.getPool().getConnection();

  try {
    await conexao.execute("SET TRANSACTION READ ONLY");
    return await operacao(conexao);
  } finally {
    await conexao.close();
  }
}

async function consultarEscopo(conexao: Conexao, usuario: AuthTokenPayload) {
  const login = usuario.sub.trim().toUpperCase();
  const nome = usuario.nome_completo.trim().toUpperCase();
  const suporte = usuario.grupos.includes(AD_GROUPS.SUPORTE);
  const conselho = podeAtuarConselhoPatrocinio(login);
  const exclusoes = env.PATROCINIO_MARKETING_CHEFIA_EXCLUIR_IDS;

  if (!login)
    throw new AppError(403, "Funcionário da sessão não identificado.");

  const consulta = await conexao.execute<{
    ID: string;
    NOME: string;
    NIVEL: string | null;
    SETOR: string | null;
    MARKETING_HERDADO: number;
  }>(
    `SELECT TO_CHAR(f.ID_FUNCIONARIO) AS ID, UPPER(TRIM(f.NM_FUNCIONARIO)) AS NOME,
            UPPER(TRIM(c.NM_NIVEL)) AS NIVEL, UPPER(TRIM(s.NM_SETOR)) AS SETOR,
            CASE WHEN :herdar = 1 AND EXISTS (
              SELECT 1 FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM equipe
              JOIN DBACRESSEM.SETOR_SICOOB_CRESSEM setor ON setor.ID_SETOR = equipe.ID_SETOR
              WHERE equipe.CD_GERENCIA = f.ID_FUNCIONARIO AND equipe.SN_ATIVO = 1
                AND UPPER(TRIM(setor.NM_SETOR)) = 'MARKETING'
                AND INSTR(:exclusoes, ',' || TO_CHAR(equipe.ID_FUNCIONARIO) || ',') = 0
            ) THEN 1 ELSE 0 END AS MARKETING_HERDADO
       FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM f
       LEFT JOIN DBACRESSEM.CARGO_GERENTES_SICOOB_CRESSEM c ON c.ID_CARGO = f.ID_CARGO
       LEFT JOIN DBACRESSEM.SETOR_SICOOB_CRESSEM s ON s.ID_SETOR = f.ID_SETOR
      WHERE f.SN_ATIVO = 1
        AND (UPPER(TRIM(f.NM_LOGIN)) = :login
             OR (TRIM(f.NM_LOGIN) IS NULL AND UPPER(TRIM(f.NM_FUNCIONARIO)) = :nome))
      FETCH FIRST 2 ROWS ONLY`,
    {
      login,
      nome,
      herdar: Number(exclusoes.length > 0),
      exclusoes: "," + exclusoes.join(",") + ",",
    },
    options,
  );
  const funcionario =
    consulta.rows?.length === 1 ? consulta.rows[0] : undefined;
  const homologacao = contextoHomologacaoPatrocinio.getStore();
  const nivel = funcionario?.NIVEL?.normalize("NFD").replace(/\p{M}/gu, "");
  const marketing =
    funcionario?.SETOR === "MARKETING" ||
    nivel === "MARKETING" ||
    funcionario?.MARKETING_HERDADO === 1 ||
    (Boolean(funcionario) && homologacao?.marketing === login);
  const diretoria = nivel === "DIRETORIA";

  const escopo: Escopo = {
    login,
    nome: funcionario?.NOME ?? null,
    funcionarioId: funcionario?.ID ?? null,
    gerenteId: funcionario?.ID ?? null,
    visaoGeral: Number(Boolean(marketing || diretoria || conselho)),
    suporte: Number(suporte),
    ...(homologacao && {
      loginsHomologacao: "," + homologacao.logins.join(",") + ",",
    }),
  };

  return {
    escopo,
    marketing,
    diretoria,
    conselho: conselho && Boolean(funcionario),
  };
}

type SessaoPatrocinio = Awaited<ReturnType<typeof consultarEscopo>>;

const ordemSolicitacoes =
  "p.DT_SOLICITACAO DESC NULLS LAST, UPPER(TRIM(p.NM_SOLICITANTE)), p.ID_PATROCINIO DESC";

const origem = `FROM DBACRESSEM.PATROCINIO p
  LEFT JOIN DBACRESSEM.PATROCINIO_HISTORICO h ON h.ID_PATROCINIO = p.ID_PATROCINIO
    AND h.NR_VERSAO = 1 AND h.TP_ACAO = 'CADASTRO'`;

const nomeFuncionario = "UPPER(TRIM(p.NM_FUNCIONARIO))";

function nomeUnico(id: string) {
  return `NOT EXISTS (
    SELECT 1 FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM homonimo
     WHERE UPPER(TRIM(homonimo.NM_FUNCIONARIO)) = ${nomeFuncionario}
       AND homonimo.ID_FUNCIONARIO <> ${id})`;
}

const solicitanteVinculado = `UPPER(TRIM(equipe.NM_FUNCIONARIO)) = ${nomeFuncionario}
  AND (UPPER(TRIM(equipe.NM_LOGIN)) = UPPER(TRIM(h.NM_LOGIN_USUARIO))
       OR ((h.ID_PATROCINIO IS NULL OR TRIM(equipe.NM_LOGIN) IS NULL)
           AND ${nomeUnico("equipe.ID_FUNCIONARIO")}))`;

const acessoGerencia = `(:gerenteId IS NOT NULL AND EXISTS (
    SELECT 1 FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM equipe
     WHERE equipe.CD_GERENCIA = TO_NUMBER(:gerenteId)
       AND ${solicitanteVinculado}
  ))`;

const solicitacaoPropria = `(UPPER(TRIM(h.NM_LOGIN_USUARIO)) = :login
  OR (h.ID_PATROCINIO IS NULL AND ${nomeFuncionario} = :nome
      AND ${nomeUnico("TO_NUMBER(:funcionarioId)")}))`;

const acessoNegocio = `(
  :visaoGeral = 1 OR ${solicitacaoPropria}
  OR ${acessoGerencia}
)`;

function acesso(escopo: Escopo) {
  const restricao = escopo.loginsHomologacao
    ? " AND INSTR(:loginsHomologacao, ',' || UPPER(TRIM(h.NM_LOGIN_USUARIO)) || ',') > 0"
    : "";

  return `(:suporte = 1 OR ${acessoNegocio})${restricao}`;
}

function semAcentosSql(campo: string) {
  return `TRANSLATE(UPPER(${campo}), 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ', 'AAAAAEEEEIIIIOOOOOUUUUC')`;
}

const statusTexto = `REGEXP_REPLACE(TRIM(${semAcentosSql("p.NM_ANDAMENTO")}), '^PENDENTE D[AO] ', 'PENDENTE ')`;

const statusChave = `CASE
  WHEN ${statusTexto} = 'PENDENTE GERENCIA' THEN 'gerencia'
  WHEN ${statusTexto} = 'PENDENTE MARKETING' THEN 'marketing'
  WHEN ${statusTexto} = 'PENDENTE DIRETORIA' THEN 'diretoria'
  WHEN ${statusTexto} = 'PENDENTE CONSELHO' THEN 'conselho'
  WHEN ${statusTexto} LIKE 'CORRECAO %' THEN 'correcao'
  WHEN ${statusTexto} = 'APROVADO' THEN 'aprovado'
  WHEN ${statusTexto} = 'REPROVADO' THEN 'reprovado'
  ELSE 'outros' END`;

const documento = "REGEXP_REPLACE(UPPER(p.NR_CPF_CNPJ), '[^A-Z0-9]', '')";

const documentoCompleto = `CASE WHEN LENGTH(${documento}) IN (11,14) THEN ${documento} END`;

const documentoFavorecido =
  "REGEXP_REPLACE(UPPER(NR_CPF_CNPJ), '[^A-Z0-9]', '')";

const colunas = `p.ID_PATROCINIO AS "id", p.NM_SOLICITANTE AS "nomeFantasia",
   CASE WHEN LENGTH(${documento}) IN (11,14) THEN SUBSTR(${documento}, -4) END AS "documentoFinal",
   ${documentoCompleto} AS "documentoCompleto",
   p.NM_FUNCIONARIO AS "funcionario", p.NM_CIDADE AS "cidade",
   TO_CHAR(p.DT_SOLICITACAO, 'YYYY-MM-DD') AS "abertura",
   (SELECT TO_CHAR(MIN(d.DT_DIA), 'YYYY-MM-DD') FROM DBACRESSEM.DATA_HORA_PATROCINIO d
     WHERE d.ID_PATROCINIO = p.ID_PATROCINIO) AS "inicioEvento",
   (SELECT TO_CHAR(MAX(d.DT_DIA), 'YYYY-MM-DD') FROM DBACRESSEM.DATA_HORA_PATROCINIO d
     WHERE d.ID_PATROCINIO = p.ID_PATROCINIO) AS "fimEvento",
   p.NM_ANDAMENTO AS "andamento", ${statusChave} AS "status"`;

const sqlAgenda = `SELECT TO_CHAR(DT_DIA, 'YYYY-MM-DD') AS "data", HR_INICIO AS "inicio", HR_FIM AS "fim"
  FROM DBACRESSEM.DATA_HORA_PATROCINIO WHERE ID_PATROCINIO = :id ORDER BY DT_DIA, HR_INICIO`;

const sqlAuditorio = `SELECT QTD_ESTIMATIVA_CONVIDADOS AS "convidados", SN_USO_MICROFONE AS "usaMicrofone",
  QNTD_MICROFONE AS "microfones", SN_USO_PROJETOR AS "projetor", NM_APRESENTACAO AS "apresentacao",
  SN_AUDIO_EXTERNO AS "audioExterno", SN_OPERADOR AS "operador", SN_AO_VIVO AS "aoVivo",
  NM_PLATAFORMA AS "plataformas", SN_INTERNET AS "internet",
  DESC_JUSTIFICATIVA AS "justificativa", OBS_AUDITORIO_SICOOB_SEDE AS "observacoes"
  FROM DBACRESSEM.AUDITORIO_SICOOB_SEDE WHERE ID_PATROCINIO = :id
  ORDER BY ID_AUDITORIO_SICOOB_SEDE DESC FETCH FIRST 1 ROW ONLY`;

type DadosNotificacao = Linha &
  Pick<
    Detalhe,
    | "descricao"
    | "resumo"
    | "valor"
    | "apoioFinanceiro"
    | "insumos"
    | "estimativaInsumos"
    | "motorista"
    | "funcionarios"
    | "auditorioCentro"
    | "auditorioSede"
    | "autorDiretoria"
  >;

export function consultarDadosNotificacaoPatrocinio(
  id: number,
  destino: string | null,
  finalizada: boolean,
  redirecionada: boolean,
) {
  return usarConexao(async (conexao) => {
    const registro = await conexao.execute<DadosNotificacao>(
      `SELECT ${colunas}, p.DESC_SOLICITACAO AS "descricao", p.DESC_RESUMO_EVENTO AS "resumo",
        p.VL_PATROCINIO AS "valor", p.VL_MONETARIO AS "apoioFinanceiro",
        p.QTD_INSUMO AS "insumos", p.VL_ESTIMATIVA AS "estimativaInsumos",
        p.CD_MOTORISTA AS "motorista", p.CD_FUNCIONARIOS AS "funcionarios",
        p.CD_AUDITORIO_CENTRO AS "auditorioCentro", p.CD_AUDITORIO_SEDE AS "auditorioSede",
        p.NM_DIRETORIA AS "autorDiretoria"
        FROM DBACRESSEM.PATROCINIO p WHERE p.ID_PATROCINIO = :id`,
      { id },
      options,
    );
    const solicitacao = registro.rows?.[0];
    if (!solicitacao)
      throw new Error("Solicitação não encontrada para a notificação.");

    const agenda = await conexao.execute<Dia>(sqlAgenda, { id }, options);
    const auditorio =
      solicitacao.auditorioSede === 1
        ? await conexao.execute<Auditorio>(sqlAuditorio, { id }, options)
        : null;
    const contatos = {
      solicitante: null as string | null,
      gerencia: null as string | null,
      diretoria: [] as string[],
      decisor: null as string | null,
    };

    if (
      !redirecionada &&
      (finalizada || destino === "GERENCIA" || destino === "SOLICITANTE")
    ) {
      const vinculados = await conexao.execute<{
        solicitante: string | null;
        gerencia: string | null;
      }>(
        `SELECT CASE WHEN COUNT(*) = 1 THEN MAX(TRIM(equipe.EMAIL)) END AS "solicitante",
                CASE WHEN COUNT(*) = 1 THEN MAX(TRIM(gestor.EMAIL)) END AS "gerencia"
         ${origem}
         JOIN DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM equipe ON ${solicitanteVinculado}
         LEFT JOIN DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM gestor ON gestor.ID_FUNCIONARIO = equipe.CD_GERENCIA AND gestor.SN_ATIVO = 1
         WHERE p.ID_PATROCINIO = :id AND equipe.SN_ATIVO = 1`,
        { id },
        options,
      );
      contatos.solicitante = vinculados.rows?.[0]?.solicitante ?? null;
      contatos.gerencia = vinculados.rows?.[0]?.gerencia ?? null;
    }

    if (!redirecionada && destino === "DIRETORIA") {
      const diretores = await conexao.execute<{
        id: number;
        email: string | null;
        ferias: number;
      }>(
        `SELECT f.ID_FUNCIONARIO AS "id", TRIM(f.EMAIL) AS "email",
                CASE WHEN EXISTS (SELECT 1 FROM DBACRESSEM.FERIAS_FUNCIONARIOS ferias
                  WHERE ferias.ID_FUNCIONARIO = f.ID_FUNCIONARIO
                    AND TRUNC(CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE))
                        BETWEEN TRUNC(ferias.DT_DIA_INICIO) AND TRUNC(ferias.DT_DIA_FIM))
                  THEN 1 ELSE 0 END AS "ferias"
           FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM f
           JOIN DBACRESSEM.CARGO_GERENTES_SICOOB_CRESSEM c ON c.ID_CARGO = f.ID_CARGO
          WHERE f.SN_ATIVO = 1 AND UPPER(TRIM(c.NM_NIVEL)) = 'DIRETORIA'
          ORDER BY f.ID_FUNCIONARIO`,
        {},
        options,
      );
      const equipeDiretoria = diretores.rows ?? [];
      const presidente = equipeDiretoria.find(
        ({ id }) => id === idDiretorPresidente,
      );
      const responsaveis =
        presidente?.ferias === 1
          ? equipeDiretoria.filter(({ ferias }) => ferias === 0)
          : presidente
            ? [presidente]
            : [];
      contatos.diretoria = responsaveis.flatMap(({ email }) =>
        email ? [email] : [],
      );
    }

    if (!redirecionada && finalizada && solicitacao.autorDiretoria) {
      const decisor = await conexao.execute<{ email: string | null }>(
        `SELECT CASE WHEN COUNT(*) = 1 THEN MAX(TRIM(EMAIL)) END AS "email"
           FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM
          WHERE SN_ATIVO = 1 AND UPPER(TRIM(NM_FUNCIONARIO)) = UPPER(TRIM(:nome))`,
        { nome: solicitacao.autorDiretoria },
        options,
      );
      contatos.decisor = decisor.rows?.[0]?.email ?? null;
    }

    return {
      solicitacao,
      contatos,
      agenda: agenda.rows ?? [],
      auditorio: auditorio?.rows?.[0] ?? null,
    };
  });
}

const pesquisaSql = `(:termo IS NULL
  OR ${semAcentosSql("p.NM_SOLICITANTE")} LIKE :termo ESCAPE '!'
  OR ${semAcentosSql("p.NM_FUNCIONARIO")} LIKE :termo ESCAPE '!'
  OR ${semAcentosSql("p.NM_CIDADE")} LIKE :termo ESCAPE '!'
  OR ${statusTexto} LIKE :termoStatus ESCAPE '!'
  OR (:idPesquisa IS NOT NULL AND p.ID_PATROCINIO = :idPesquisa)
  OR (:documento IS NOT NULL AND ${documento} = :documento))`;

function filtroPesquisa(pesquisa: string) {
  const normalizado = pesquisa
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase();
  const limpo = normalizado.replace(/[!_%]/g, "!$&");
  const doc = normalizado.replace(/[.\-/\s]/g, "");
  const numero = normalizado.replace(/^#/, "");

  return {
    termo: limpo ? "%" + limpo + "%" : null,
    termoStatus: limpo
      ? "%" + limpo.replace(/^PENDENTE D[AO] /, "PENDENTE ") + "%"
      : null,
    idPesquisa:
      /^[1-9]\d{0,15}$/.test(numero) && Number.isSafeInteger(Number(numero))
        ? Number(numero)
        : null,
    documento: /^(?:\d{11}|[A-Z0-9]{14})$/.test(doc) ? doc : null,
  };
}

export function listarPatrocinios(
  usuario: AuthTokenPayload,
  consulta: ConsultaPatrocinio,
) {
  return usarConexao(async (conexao) => {
    const sessao = await consultarEscopo(conexao, usuario);
    const { escopo } = sessao;
    const binds = { ...escopo, ...filtroPesquisa(consulta.pesquisa) };
    const resumo = await conexao.execute<{
      status: StatusPatrocinio;
      quantidade: number;
    }>(
      `SELECT "status", COUNT(*) AS "quantidade"
         FROM (SELECT ${statusChave} AS "status" ${origem} WHERE ${acesso(escopo)} AND ${pesquisaSql})
        GROUP BY "status"`,
      binds,
      options,
    );
    const porStatus = resumo.rows ?? [];
    const total = porStatus.reduce((soma, grupo) => soma + grupo.quantidade, 0);
    const totalFiltrado = consulta.status
      ? (porStatus.find(({ status }) => status === consulta.status)
          ?.quantidade ?? 0)
      : total;
    const page = Math.min(
      consulta.page,
      Math.max(1, Math.ceil(totalFiltrado / consulta.limit)),
    );
    const itens = totalFiltrado
      ? await conexao.execute<Linha>(
          `SELECT ${colunas} ${origem}
        WHERE ${acesso(escopo)} AND ${pesquisaSql}
          AND (:status IS NULL OR ${statusChave} = :status)
        ORDER BY ${ordemSolicitacoes}
        OFFSET :offset ROWS FETCH NEXT :limit ROWS ONLY`,
          {
            ...binds,
            status: consulta.status || null,
            offset: (page - 1) * consulta.limit,
            limit: consulta.limit,
          },
          options,
        )
      : null;

    return {
      podeExportar: escopo.funcionarioId !== null,
      podeBaixarCaderno: sessao.conselho,
      itens: itens?.rows ?? [],
      page,
      limit: consulta.limit,
      total: totalFiltrado,
      indicadores: { total, porStatus },
    };
  });
}

export function consultarLinhasCsvPatrocinio(
  usuario: AuthTokenPayload,
  filtros: Pick<ConsultaPatrocinio, "pesquisa" | "status">,
) {
  return usarConexao(async (conexao) => {
    const { escopo } = await consultarEscopo(conexao, usuario);
    if (!escopo.funcionarioId)
      throw new AppError(
        403,
        "Seu perfil não pode exportar o relatório de patrocínio.",
      );

    const limite = 10000;
    const resultado = await conexao.execute<
      Pick<
        Linha,
        | "nomeFantasia"
        | "documentoCompleto"
        | "cidade"
        | "funcionario"
        | "abertura"
        | "andamento"
      >
    >(
      `SELECT p.NM_SOLICITANTE AS "nomeFantasia", ${documentoCompleto} AS "documentoCompleto",
              p.NM_CIDADE AS "cidade", p.NM_FUNCIONARIO AS "funcionario", TO_CHAR(p.DT_SOLICITACAO, 'DD/MM/YYYY') AS "abertura",
              p.NM_ANDAMENTO AS "andamento" ${origem}
        WHERE ${acesso(escopo)} AND ${pesquisaSql} AND (:status IS NULL OR ${statusChave} = :status)
        ORDER BY ${ordemSolicitacoes}
        FETCH FIRST :limite ROWS ONLY`,
      {
        ...escopo,
        ...filtroPesquisa(filtros.pesquisa),
        status: filtros.status || null,
        limite: limite + 1,
      },
      options,
    );
    const linhas = resultado.rows ?? [];
    if (linhas.length > limite)
      throw new AppError(
        422,
        "Refine a pesquisa para exportar até 10.000 solicitações.",
      );

    return linhas;
  });
}

async function consultarRegistro<T>(
  conexao: Conexao,
  escopo: Escopo,
  id: number,
  campos: string,
) {
  const resultado = await conexao.execute<T>(
    `SELECT ${campos} ${origem} WHERE p.ID_PATROCINIO = :id AND ${acesso(escopo)}`,
    { ...escopo, id },
    options,
  );
  const registro = resultado.rows?.[0];

  if (!registro)
    throw new AppError(404, "Solicitação de patrocínio não encontrada.");

  return registro;
}

const referencias = `p.DIR_OFICIO AS "oficio", p.DIR_PAINEL_SISBR AS "painelSisbr",
  p.DIR_DOC_SEM_FINS_LUCRATIVO AS "declaracao"`;

const colunasPermissoes = `
  CASE WHEN ${acessoGerencia} THEN 1 ELSE 0 END AS "gerenteVinculado",
  CASE WHEN :funcionarioId IS NOT NULL AND ${solicitacaoPropria} THEN 1 ELSE 0 END AS "solicitante",
  CASE WHEN EXISTS (SELECT 1 FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM equipe
    WHERE equipe.SN_ATIVO = 1 AND ${solicitanteVinculado}) THEN 1 ELSE 0 END AS "solicitanteAtivo",
  CASE WHEN EXISTS (SELECT 1 FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM equipe
    WHERE equipe.CD_GERENCIA > 0 AND ${solicitanteVinculado}) THEN 1 ELSE 0 END AS "temGerencia"`;

type IndicadoresPermissoes = {
  gerenteVinculado: number;
  solicitante: number;
  solicitanteAtivo: number;
  temGerencia: number;
};

function permissoesDoRegistro<T extends IndicadoresPermissoes>(dados: T) {
  const {
    gerenteVinculado,
    solicitante,
    solicitanteAtivo,
    temGerencia,
    ...registro
  } = dados;

  return {
    registro,
    permissoes: {
      gerenteVinculado: gerenteVinculado === 1,
      solicitante: solicitante === 1,
      solicitanteAtivo: solicitanteAtivo === 1,
      temGerencia: temGerencia === 1,
    },
  };
}

const candidatosFerias = `${origem}
  JOIN DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM equipe ON ${solicitanteVinculado}
  JOIN DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM gestor ON gestor.ID_FUNCIONARIO = equipe.CD_GERENCIA
  JOIN DBACRESSEM.FERIAS_FUNCIONARIOS ferias ON ferias.ID_FUNCIONARIO = gestor.ID_FUNCIONARIO
   AND TRUNC(CAST(SYSTIMESTAMP AT TIME ZONE 'America/Sao_Paulo' AS DATE))
       BETWEEN TRUNC(ferias.DT_DIA_INICIO) AND TRUNC(ferias.DT_DIA_FIM)
  WHERE ${statusTexto} = 'PENDENTE GERENCIA' AND ${semDevolucaoPatrocinio}`;

export function listarPendenciasFeriasPatrocinio(cursor: number) {
  return usarConexao(async (conexao) => {
    const resultado = await conexao.execute<{ ID_PATROCINIO: number }>(
      `SELECT DISTINCT p.ID_PATROCINIO ${candidatosFerias} AND p.ID_PATROCINIO > :cursor
        ORDER BY p.ID_PATROCINIO FETCH FIRST 100 ROWS ONLY`,
      { cursor },
      options,
    );

    return (resultado.rows ?? []).map(({ ID_PATROCINIO }) => ID_PATROCINIO);
  });
}

export async function consultarPendenciaFeriasPatrocinio(
  conexao: Conexao,
  id: number,
) {
  const resultado = await conexao.execute<
    PatrocinioMovimentavel & { gerente: string; inicio: string; fim: string }
  >(
    `SELECT ${colunasMovimentacao}, gestor.NM_FUNCIONARIO AS "gerente",
            TO_CHAR(ferias.DT_DIA_INICIO, 'DD/MM/YYYY') AS "inicio", TO_CHAR(ferias.DT_DIA_FIM, 'DD/MM/YYYY') AS "fim"
      ${candidatosFerias} AND p.ID_PATROCINIO = :id
      ORDER BY ferias.DT_DIA_INICIO DESC, ferias.DT_DIA_FIM DESC FETCH FIRST 1 ROW ONLY`,
    { id },
    options,
  );

  return resultado.rows?.[0];
}

export async function consultarParecerPatrocinio(
  conexao: Conexao,
  usuario: AuthTokenPayload,
  id: number,
) {
  const { escopo, ...perfis } = await consultarEscopo(conexao, usuario);
  const dados = await consultarRegistro<
    PatrocinioMovimentavel & IndicadoresPermissoes
  >(conexao, escopo, id, `${colunasMovimentacao}, ${colunasPermissoes}`);
  const { registro, permissoes } = permissoesDoRegistro(dados);

  return {
    registro,
    acesso: { ...perfis, ...permissoes },
  };
}

async function lerDetalhePatrocinio(
  conexao: Conexao,
  sessao: SessaoPatrocinio,
  id: number,
  modo: "consulta" | "correcao",
) {
  const { escopo, ...perfis } = sessao;
  const paraCorrecao = modo === "correcao";

  const dados = await consultarRegistro<Detalhe & IndicadoresPermissoes>(
    conexao,
    escopo,
    id,
    `${colunas}, ${referencias},
    NVL(p.NR_VERSAO, 1) AS "versao", ${colunasPermissoes},
    p.CD_CONTA_COOPERATIVA AS "contaCooperativa",
    p.NM_GERENTE_EVENTO AS "responsavelEvento", p.NM_SUGESTAO_PARTICIPANTES AS "sugestoesParticipantes",
    p.DESC_SOLICITACAO AS "descricao", p.DESC_RESUMO_EVENTO AS "resumo", p.DESC_VINCULO AS "vinculo",
    p.DESC_SERVICOS AS "servicos", p.VL_SALDO_MEDCIOCC AS "saldoMedio", p.VL_RENTABILIDADE_MAQUININHA AS "rentabilidade",
    p.DESC_RETORNO_ULTIMO_EVENTO AS "retornoAnterior", p.VL_MONETARIO AS "apoioFinanceiro", p.VL_PATROCINIO AS "valor",
    p.QTD_INSUMO AS "insumos", p.VL_ESTIMATIVA AS "estimativaInsumos", p.CD_MOTORISTA AS "motorista",
    p.CD_FUNCIONARIOS AS "funcionarios", p.SN_SEM_FINS_LUCATRIVOS AS "semFins",
    p.CD_AUDITORIO_CENTRO AS "auditorioCentro", p.CD_AUDITORIO_SEDE AS "auditorioSede",
    CASE WHEN ${acessoNegocio} THEN 1 ELSE 0 END AS "visaoNegocio",
    p.NM_GERENCIA AS "autorGerencia", p.DESC_PARECER_GERENCIA AS "parecerGerencia",
    TO_CHAR(p.DT_PARECER_GERENCIA, 'YYYY-MM-DD"T"HH24:MI:SS') AS "dataGerencia",
    p.NM_MARKETING AS "autorMarketing", p.DESC_PARECER_MARKETING AS "parecerMarketing",
    TO_CHAR(p.DT_PARECER_MARKETING, 'YYYY-MM-DD"T"HH24:MI:SS') AS "dataMarketing",
    p.NM_DIRETORIA AS "autorDiretoria", p.DESC_PARECER_ESCRITO_DIRETORIA AS "parecerDiretoria",
    TO_CHAR(p.DT_PARECER_DIRETORIA, 'YYYY-MM-DD"T"HH24:MI:SS') AS "dataDiretoria",
    p.NM_CONSELHO AS "autorConselho", p.DESC_PARECER_ESCRITO_CONSELHO AS "parecerConselho",
    TO_CHAR(p.DT_PARECER_CONSELHO, 'YYYY-MM-DD"T"HH24:MI:SS') AS "dataConselho"`,
  );
  const { registro: detalhe, permissoes } = permissoesDoRegistro(dados);
  const acoes = acoesParecerPatrocinio(detalhe.andamento, {
    ...perfis,
    ...permissoes,
  });
  if (paraCorrecao && !acoes.corrigirCadastro) {
    throw new AppError(
      403,
      "A solicitação está indisponível para correção pelo solicitante.",
    );
  }

  const agenda = await conexao.execute<Dia>(sqlAgenda, { id }, options);
  const pagamento = await conexao.execute<Pagamento>(
    `SELECT NM_FAVORECIDO AS "favorecido", SUBSTR(NR_CPF_CNPJ, -4) AS "documentoFinal",
            CASE WHEN LENGTH(${documentoFavorecido}) IN (11,14) THEN ${documentoFavorecido} END AS "documentoCompleto",
            DS_BANCO AS "banco", CASE WHEN :visaoNegocio = 1 THEN NR_AGENCIA END AS "agencia",
            CASE WHEN :visaoNegocio = 1 THEN NR_CONTA
              WHEN LENGTH(NR_CONTA) > 4 THEN '•••• ' || SUBSTR(NR_CONTA, -4) ELSE '••••' END AS "conta",
            TP_CONTA AS "tipo"
       FROM DBACRESSEM.PAGAMENTO_PATROCINIO WHERE ID_PATROCINIO = :id`,
    { id, visaoNegocio: detalhe.visaoNegocio },
    options,
  );
  const auditorio = await conexao.execute<Auditorio>(
    sqlAuditorio,
    { id },
    options,
  );
  const historico = await conexao.execute<Evento>(
    `SELECT NR_VERSAO AS "versao", TP_ACAO AS "acao", TP_ETAPA AS "etapa", TP_DESTINO AS "destino",
            NM_RESPONSAVEL_DESTINO AS "responsavel", NM_ANDAMENTO_ANTERIOR AS "anterior",
            NM_ANDAMENTO_NOVO AS "situacao", DS_MOTIVO AS "motivo", DS_OBSERVACAO AS "observacao",
            NM_USUARIO AS "autor", TO_CHAR(DT_EVENTO, 'YYYY-MM-DD"T"HH24:MI:SS') AS "data",
            JSON_VALUE(DS_DADOS_ANTERIORES, '$.DESC_PARECER_GERENCIA' RETURNING VARCHAR2(600) NULL ON ERROR) AS "anteriorGerencia",
            JSON_VALUE(DS_DADOS_ANTERIORES, '$.DESC_PARECER_MARKETING' RETURNING VARCHAR2(500) NULL ON ERROR) AS "anteriorMarketing",
            JSON_VALUE(DS_DADOS_ANTERIORES, '$.DESC_PARECER_ESCRITO_DIRETORIA' RETURNING VARCHAR2(300) NULL ON ERROR) AS "anteriorDiretoria",
            JSON_VALUE(DS_DADOS_ANTERIORES, '$.DESC_PARECER_ESCRITO_CONSELHO' RETURNING VARCHAR2(700) NULL ON ERROR) AS "anteriorConselho",
            JSON_VALUE(DS_DADOS_ANTERIORES, '$.NM_GERENCIA' RETURNING VARCHAR2(200) NULL ON ERROR) AS "autorAnteriorGerencia",
            JSON_VALUE(DS_DADOS_ANTERIORES, '$.NM_MARKETING' RETURNING VARCHAR2(200) NULL ON ERROR) AS "autorAnteriorMarketing",
            JSON_VALUE(DS_DADOS_ANTERIORES, '$.NM_DIRETORIA' RETURNING VARCHAR2(200) NULL ON ERROR) AS "autorAnteriorDiretoria",
            JSON_VALUE(DS_DADOS_ANTERIORES, '$.NM_CONSELHO' RETURNING VARCHAR2(200) NULL ON ERROR) AS "autorAnteriorConselho",
            JSON_VALUE(DS_DADOS_ANTERIORES, '$.DT_PARECER_GERENCIA' RETURNING VARCHAR2(40) NULL ON ERROR) AS "dataAnteriorGerencia",
            JSON_VALUE(DS_DADOS_ANTERIORES, '$.DT_PARECER_MARKETING' RETURNING VARCHAR2(40) NULL ON ERROR) AS "dataAnteriorMarketing",
            JSON_VALUE(DS_DADOS_ANTERIORES, '$.DT_PARECER_DIRETORIA' RETURNING VARCHAR2(40) NULL ON ERROR) AS "dataAnteriorDiretoria",
            JSON_VALUE(DS_DADOS_ANTERIORES, '$.DT_PARECER_CONSELHO' RETURNING VARCHAR2(40) NULL ON ERROR) AS "dataAnteriorConselho"
       FROM DBACRESSEM.PATROCINIO_HISTORICO WHERE ID_PATROCINIO = :id ORDER BY NR_VERSAO DESC`,
    { id },
    options,
  );

  return {
    detalhe: {
      ...detalhe,
      acoes,
      podeBaixarPdfCompleto: true,
    },
    agenda: agenda.rows ?? [],
    pagamento: pagamento.rows?.[0] ?? null,
    auditorio: auditorio.rows?.[0] ?? null,
    historico: historico.rows ?? [],
  };
}

export function consultarDetalhePatrocinio(
  usuario: AuthTokenPayload,
  id: number,
  modo: "consulta" | "correcao" = "consulta",
) {
  return usarConexao(async (conexao) =>
    lerDetalhePatrocinio(
      conexao,
      await consultarEscopo(conexao, usuario),
      id,
      modo,
    ),
  );
}

export function consultarPropostasCadernoPatrocinio(usuario: AuthTokenPayload) {
  return usarConexao(async (conexao) => {
    const sessao = await consultarEscopo(conexao, usuario);
    if (!sessao.conselho)
      throw new AppError(
        403,
        "Seu perfil não pode baixar o Caderno do Conselho.",
      );

    const { escopo } = sessao;
    const resultado = await conexao.execute<{ id: number }>(
      `SELECT p.ID_PATROCINIO AS "id" ${origem}
        WHERE ${acesso(escopo)} AND ${statusTexto} = 'PENDENTE CONSELHO'
        ORDER BY ${ordemSolicitacoes}`,
      escopo,
      options,
    );

    const propostas: Awaited<ReturnType<typeof lerDetalhePatrocinio>>[] = [];
    for (const { id } of resultado.rows ?? []) {
      propostas.push(
        await lerDetalhePatrocinio(conexao, sessao, id, "consulta"),
      );
    }

    return propostas;
  });
}

export function consultarReferenciaPatrocinio(
  usuario: AuthTokenPayload,
  id: number,
  tipo: TipoAnexoPatrocinio,
) {
  return usarConexao(async (conexao) => {
    const { escopo } = await consultarEscopo(conexao, usuario);
    const registro = await consultarRegistro<
      Pick<Detalhe, TipoAnexoPatrocinio>
    >(conexao, escopo, id, referencias);

    return registro[tipo];
  });
}
