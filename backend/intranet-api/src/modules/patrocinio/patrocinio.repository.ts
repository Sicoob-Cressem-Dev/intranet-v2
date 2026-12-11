import oracledb from "oracledb";
import { AppError } from "../../shared/errors/app-error";
import type { AuthTokenPayload } from "../auth/auth.types";
import {
  atualizarPatrocinioNaVersao,
  type PatrocinioMovimentavel,
} from "./patrocinio.parecer.repository";
import {
  etapaPendentePatrocinio,
  type DestinoDevolucaoPatrocinio,
  type EtapaParecer,
} from "./patrocinio.parecer.rules";
import type { CadastroPatrocinio } from "./patrocinio.schema";

type AndamentoInicial =
  "Pendente Gerencia" | "Pendente Diretoria" | "Pendente Conselho";

export type ReferenciasCadastro = {
  oficio: string;
  painelSisbr: string;
  declaracao: string | null;
};

export type AutorPatrocinio = {
  nome: string;
  login: string;
  ip: string;
};

type ResponsavelCadastro = AutorPatrocinio & { andamento: AndamentoInicial };

const tabelasComIdsManuais = {
  PATROCINIO: "ID_PATROCINIO",
  DATA_HORA_PATROCINIO: "ID_DATA_HORA_PATROCINIO",
  AUDITORIO_SICOOB_SEDE: "ID_AUDITORIO_SICOOB_SEDE",
} as const;

// O legado usa MAX + 1. Os bloqueios serializam as reservas desta API.
async function reservarId(
  conexao: oracledb.Connection,
  tabela: keyof typeof tabelasComIdsManuais,
) {
  const coluna = tabelasComIdsManuais[tabela];
  const destino = "DBACRESSEM." + tabela;

  await conexao.execute("LOCK TABLE " + destino + " IN EXCLUSIVE MODE WAIT 5");

  const resultado = await conexao.execute<{ ID: number }>(
    "SELECT NVL(MAX(" + coluna + "), 0) + 1 AS ID FROM " + destino,
    {},
    { outFormat: oracledb.OUT_FORMAT_OBJECT },
  );
  const id = resultado.rows?.[0]?.ID;

  if (id === undefined || !Number.isSafeInteger(id)) {
    throw new Error(
      "Não foi possível reservar o ID do cadastro de Patrocínio.",
    );
  }

  return id;
}

export async function listarCidadesPatrocinio(): Promise<string[]> {
  const conexao = await oracledb.getPool().getConnection();

  try {
    const resultado = await conexao.execute<{ nome: string }>(
      `SELECT DISTINCT TRIM(a.NM_CIDADE) AS "nome"
         FROM DBACRESSEM.ASSOCIADO_ANALITICO a
        WHERE TRIM(a.NM_CIDADE) IS NOT NULL
        ORDER BY "nome"`,
      {},
      { outFormat: oracledb.OUT_FORMAT_OBJECT },
    );

    return (resultado.rows ?? []).map(({ nome }) => nome);
  } finally {
    await conexao.close();
  }
}

export async function identificarCadastroPatrocinio(
  usuario: AuthTokenPayload,
  cidade: string,
  ip: string,
): Promise<ResponsavelCadastro> {
  const nome = usuario.nome_completo.trim();
  const login = usuario.sub.trim();

  if (
    !nome ||
    Buffer.byteLength(nome, "utf8") > 100 ||
    !login ||
    Buffer.byteLength(login, "utf8") > 64
  ) {
    throw new AppError(
      403,
      "Não foi possível identificar o funcionário da sessão.",
    );
  }

  const conexao = await oracledb.getPool().getConnection();

  try {
    const cidades = await conexao.execute(
      "SELECT 1 FROM DBACRESSEM.ASSOCIADO_ANALITICO WHERE UPPER(TRIM(NM_CIDADE)) = :cidade FETCH FIRST 1 ROW ONLY",
      { cidade },
    );

    if (!cidades.rows?.length) {
      throw new AppError(400, "Selecione uma cidade da lista.");
    }

    const gestores = await conexao.execute<{ NIVEL: string | null }>(
      `SELECT c.NM_NIVEL AS NIVEL
         FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM f
         LEFT JOIN DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM g ON g.ID_FUNCIONARIO = f.CD_GERENCIA
         LEFT JOIN DBACRESSEM.CARGO_GERENTES_SICOOB_CRESSEM c ON c.ID_CARGO = g.ID_CARGO
        WHERE UPPER(TRIM(f.NM_FUNCIONARIO)) = UPPER(:nome)
          AND f.SN_ATIVO = 1
        FETCH FIRST 2 ROWS ONLY`,
      { nome },
      { outFormat: oracledb.OUT_FORMAT_OBJECT },
    );

    if ((gestores.rows?.length ?? 0) > 1) {
      throw new AppError(
        409,
        "Há mais de um funcionário ativo com o nome da sessão. Solicite a conferência do cadastro.",
      );
    }

    return {
      nome,
      login,
      ip,
      andamento:
        gestores.rows?.[0]?.NIVEL?.trim().toUpperCase() === "DIRETORIA"
          ? "Pendente Diretoria"
          : "Pendente Gerencia",
    };
  } finally {
    await conexao.close();
  }
}

const moedaOracle = (campo: string) =>
  "TO_NUMBER(:" +
  campo +
  ", '999999999999999999D99', 'NLS_NUMERIC_CHARACTERS=''.,''')";

function camposCadastroPatrocinio(
  dados: CadastroPatrocinio,
  anexos: ReferenciasCadastro,
) {
  return {
    NM_SOLICITANTE: dados.nomeFantasia,
    NR_CPF_CNPJ: dados.documento,
    VL_PATROCINIO: dados.apoioFinanceiro
      ? (dados.valorSolicitado ?? "0.00")
      : "0.00",
    DIR_OFICIO: anexos.oficio,
    DIR_PAINEL_SISBR: anexos.painelSisbr,
    NM_CIDADE: dados.cidade,
    CD_CONTA_COOPERATIVA: Number(dados.contaCooperativa),
    VL_SALDO_MEDCIOCC: dados.contaCooperativa
      ? (dados.saldoMedio ?? "0.00")
      : "0.00",
    DESC_SERVICOS: dados.contaCooperativa ? (dados.servicos ?? null) : null,
    DESC_VINCULO: dados.vinculo,
    DESC_RETORNO_ULTIMO_EVENTO: dados.eventoAnterior
      ? (dados.retornoUltimoEvento ?? null)
      : null,
    VL_RENTABILIDADE_MAQUININHA: dados.contaCooperativa
      ? (dados.rentabilidadeMaquininha ?? "0.00")
      : "0.00",
    CD_MOTORISTA: Number(dados.precisaMotorista),
    CD_FUNCIONARIOS: Number(dados.precisaFuncionarios),
    DESC_RESUMO_EVENTO: dados.resumoEvento,
    DESC_SOLICITACAO: dados.descricaoSolicitacao,
    VL_MONETARIO: Number(dados.apoioFinanceiro),
    QTD_INSUMO: Number(dados.precisaInsumos),
    VL_ESTIMATIVA: dados.precisaInsumos
      ? (dados.estimativaInsumos ?? "0.00")
      : "0.00",
    SN_SEM_FINS_LUCATRIVOS: Number(dados.semFinsLucrativos),
    DIR_DOC_SEM_FINS_LUCRATIVO: anexos.declaracao,
    CD_AUDITORIO_CENTRO: Number(
      dados.precisaAuditorio && dados.auditorioCentro,
    ),
    CD_AUDITORIO_SEDE: Number(dados.precisaAuditorio && dados.auditorioSede),
  };
}

async function inserirPatrocinio(
  conexao: oracledb.Connection,
  id: number,
  dados: CadastroPatrocinio,
  responsavel: ResponsavelCadastro,
  anexos: ReferenciasCadastro,
) {
  const valores = {
    ...camposCadastroPatrocinio(dados, anexos),
    ID_PATROCINIO: id,
    NM_FUNCIONARIO: responsavel.nome,
    DT_SOLICITACAO: new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
    }).format(new Date()),
    NM_ANDAMENTO: responsavel.andamento,
    DESC_PARECER_ESCRITO_CONSELHO: dados.registroInformal
      ? [
          "Registro de aprovação informal: solicitação já realizada informalmente.",
          dados.relatoInformal,
        ]
          .filter(Boolean)
          .join("\n")
      : null,
    NR_VERSAO: 1,
  };

  await conexao.execute(
    `INSERT INTO DBACRESSEM.PATROCINIO (
       ID_PATROCINIO, NM_SOLICITANTE, NR_CPF_CNPJ, VL_PATROCINIO, NM_FUNCIONARIO,
       DIR_OFICIO, DIR_PAINEL_SISBR, NM_CIDADE, DT_SOLICITACAO, NM_ANDAMENTO,
       CD_CONTA_COOPERATIVA, VL_SALDO_MEDCIOCC, DESC_SERVICOS, DESC_VINCULO,
       DESC_RETORNO_ULTIMO_EVENTO, VL_RENTABILIDADE_MAQUININHA, CD_MOTORISTA,
       CD_FUNCIONARIOS, DESC_RESUMO_EVENTO, DESC_SOLICITACAO, VL_MONETARIO, QTD_INSUMO,
       VL_ESTIMATIVA, SN_SEM_FINS_LUCATRIVOS, DIR_DOC_SEM_FINS_LUCRATIVO,
       CD_AUDITORIO_CENTRO, CD_AUDITORIO_SEDE, DESC_PARECER_ESCRITO_CONSELHO, NR_VERSAO
     ) VALUES (
       :ID_PATROCINIO, :NM_SOLICITANTE, :NR_CPF_CNPJ, ${moedaOracle("VL_PATROCINIO")}, :NM_FUNCIONARIO,
       :DIR_OFICIO, :DIR_PAINEL_SISBR, :NM_CIDADE, TO_DATE(:DT_SOLICITACAO, 'YYYY-MM-DD'), :NM_ANDAMENTO,
       :CD_CONTA_COOPERATIVA, ${moedaOracle("VL_SALDO_MEDCIOCC")}, :DESC_SERVICOS, :DESC_VINCULO,
       :DESC_RETORNO_ULTIMO_EVENTO, ${moedaOracle("VL_RENTABILIDADE_MAQUININHA")}, :CD_MOTORISTA,
       :CD_FUNCIONARIOS, :DESC_RESUMO_EVENTO, :DESC_SOLICITACAO, :VL_MONETARIO, :QTD_INSUMO,
       ${moedaOracle("VL_ESTIMATIVA")}, :SN_SEM_FINS_LUCATRIVOS, :DIR_DOC_SEM_FINS_LUCRATIVO,
       :CD_AUDITORIO_CENTRO, :CD_AUDITORIO_SEDE, :DESC_PARECER_ESCRITO_CONSELHO, :NR_VERSAO
     )`,
    valores,
    { autoCommit: false },
  );

  return valores;
}

async function inserirAgenda(
  conexao: oracledb.Connection,
  id: number,
  dias: CadastroPatrocinio["dias"],
  substituir = false,
) {
  const primeiro = await reservarId(conexao, "DATA_HORA_PATROCINIO");
  if (substituir) {
    await conexao.execute(
      "DELETE FROM DBACRESSEM.DATA_HORA_PATROCINIO WHERE ID_PATROCINIO = :id",
      { id },
      { autoCommit: false },
    );
  }
  const agenda = dias.map(({ data, inicio, fim }, indice) => ({
    ID_DATA_HORA_PATROCINIO: primeiro + indice,
    DT_DIA: data,
    HR_INICIO: inicio,
    HR_FIM: fim,
    ID_PATROCINIO: id,
  }));

  await conexao.executeMany(
    `INSERT INTO DBACRESSEM.DATA_HORA_PATROCINIO
       (ID_DATA_HORA_PATROCINIO, DT_DIA, HR_INICIO, HR_FIM, ID_PATROCINIO)
     VALUES (:ID_DATA_HORA_PATROCINIO, TO_DATE(:DT_DIA, 'YYYY-MM-DD'), :HR_INICIO, :HR_FIM, :ID_PATROCINIO)`,
    agenda,
    { autoCommit: false },
  );

  return agenda;
}

async function inserirPagamento(
  conexao: oracledb.Connection,
  id: number,
  dados: CadastroPatrocinio,
  atualizar = false,
) {
  if (!dados.apoioFinanceiro) {
    if (atualizar)
      await removerComplementoCadastro(conexao, "PAGAMENTO_PATROCINIO", id);
    return null;
  }

  const contaInterna = dados.contaCooperativa;
  const pagamento = {
    ID_PATROCINIO: id,
    SN_CONTA_COOPERATIVA: Number(contaInterna),
    NM_FAVORECIDO: contaInterna
      ? dados.nomeFantasia
      : (dados.nomeFavorecido ?? null),
    NR_CPF_CNPJ: contaInterna
      ? dados.documento
      : (dados.documentoFavorecido ?? null),
    DS_BANCO: contaInterna ? "756" : (dados.banco ?? null),
    NR_AGENCIA: contaInterna ? "4317" : (dados.agencia ?? null),
    NR_CONTA:
      (contaInterna ? dados.contaCorrenteRecebimento : dados.conta) ?? null,
    TP_CONTA: contaInterna ? "CORRENTE" : (dados.tipoConta ?? null),
  };

  if (
    atualizar &&
    (await atualizarComplementoCadastro(
      conexao,
      "PAGAMENTO_PATROCINIO",
      pagamento,
    ))
  )
    return pagamento;

  await conexao.execute(
    `INSERT INTO DBACRESSEM.PAGAMENTO_PATROCINIO
       (ID_PATROCINIO, SN_CONTA_COOPERATIVA, NM_FAVORECIDO, NR_CPF_CNPJ, DS_BANCO, NR_AGENCIA, NR_CONTA, TP_CONTA)
     VALUES (:ID_PATROCINIO, :SN_CONTA_COOPERATIVA, :NM_FAVORECIDO, :NR_CPF_CNPJ, :DS_BANCO, :NR_AGENCIA, :NR_CONTA, :TP_CONTA)`,
    pagamento,
    { autoCommit: false },
  );

  return pagamento;
}

async function inserirAuditorio(
  conexao: oracledb.Connection,
  id: number,
  dados: CadastroPatrocinio,
  atualizar = false,
) {
  if (!dados.precisaAuditorio || !dados.auditorioSede) {
    if (atualizar)
      await removerComplementoCadastro(conexao, "AUDITORIO_SICOOB_SEDE", id);
    return null;
  }

  const valores = {
    ID_PATROCINIO: id,
    QTD_ESTIMATIVA_CONVIDADOS: dados.estimativaConvidados ?? null,
    SN_USO_MICROFONE: Number(Boolean(dados.usaMicrofone)),
    QNTD_MICROFONE: dados.usaMicrofone ? (dados.quantidadeMicrofones ?? 0) : 0,
    SN_USO_PROJETOR: Number(Boolean(dados.usaProjetor)),
    NM_APRESENTACAO: dados.usaProjetor
      ? (dados.tipoApresentacao ?? null)
      : null,
    SN_AUDIO_EXTERNO: Number(Boolean(dados.usaAudioExterno)),
    SN_OPERADOR: Number(Boolean(dados.temOperador)),
    SN_AO_VIVO: Number(Boolean(dados.transmiteAoVivo)),
    NM_PLATAFORMA: dados.transmiteAoVivo
      ? [...new Set(dados.plataformas)].join(" ")
      : null,
    SN_INTERNET: Number(Boolean(dados.usaInternetDedicada)),
    DESC_JUSTIFICATIVA: dados.usaInternetDedicada
      ? (dados.justificativaInternet ?? null)
      : null,
    OBS_AUDITORIO_SICOOB_SEDE: dados.observacoesAuditorio ?? null,
  };

  if (atualizar) {
    const existente = await conexao.execute<{ ID: number }>(
      `SELECT ID_AUDITORIO_SICOOB_SEDE AS ID FROM DBACRESSEM.AUDITORIO_SICOOB_SEDE WHERE ID_PATROCINIO = :id
        ORDER BY ID_AUDITORIO_SICOOB_SEDE DESC FETCH FIRST 1 ROW ONLY`,
      { id },
      { outFormat: oracledb.OUT_FORMAT_OBJECT },
    );
    if (
      existente.rows?.length &&
      (await atualizarComplementoCadastro(
        conexao,
        "AUDITORIO_SICOOB_SEDE",
        valores,
      ))
    )
      return valores;
  }

  const auditorio = {
    ...valores,
    ID_AUDITORIO_SICOOB_SEDE: await reservarId(
      conexao,
      "AUDITORIO_SICOOB_SEDE",
    ),
  };

  await conexao.execute(
    `INSERT INTO DBACRESSEM.AUDITORIO_SICOOB_SEDE
       (ID_AUDITORIO_SICOOB_SEDE, ID_PATROCINIO, QTD_ESTIMATIVA_CONVIDADOS, SN_USO_MICROFONE, QNTD_MICROFONE,
        SN_USO_PROJETOR, NM_APRESENTACAO, SN_AUDIO_EXTERNO, SN_OPERADOR, SN_AO_VIVO, NM_PLATAFORMA,
        SN_INTERNET, DESC_JUSTIFICATIVA, OBS_AUDITORIO_SICOOB_SEDE)
     VALUES (:ID_AUDITORIO_SICOOB_SEDE, :ID_PATROCINIO, :QTD_ESTIMATIVA_CONVIDADOS, :SN_USO_MICROFONE, :QNTD_MICROFONE,
             :SN_USO_PROJETOR, :NM_APRESENTACAO, :SN_AUDIO_EXTERNO, :SN_OPERADOR, :SN_AO_VIVO, :NM_PLATAFORMA,
             :SN_INTERNET, :DESC_JUSTIFICATIVA, :OBS_AUDITORIO_SICOOB_SEDE)`,
    auditorio,
    { autoCommit: false },
  );

  return auditorio;
}

type TabelaComplemento = "AUDITORIO_SICOOB_SEDE" | "PAGAMENTO_PATROCINIO";

function removerComplementoCadastro(
  conexao: oracledb.Connection,
  tabela: TabelaComplemento,
  id: number,
) {
  return conexao.execute(
    `DELETE FROM DBACRESSEM.${tabela} WHERE ID_PATROCINIO = :id`,
    { id },
    { autoCommit: false },
  );
}

async function atualizarComplementoCadastro(
  conexao: oracledb.Connection,
  tabela: TabelaComplemento,
  dados: Record<string, string | number | null>,
) {
  const atribuicoes = Object.keys(dados)
    .filter((coluna) => coluna !== "ID_PATROCINIO")
    .map((coluna) => `${coluna} = :${coluna}`);
  const resultado = await conexao.execute(
    `UPDATE DBACRESSEM.${tabela} SET ${atribuicoes.join(", ")} WHERE ID_PATROCINIO = :ID_PATROCINIO`,
    dados,
    { autoCommit: false },
  );

  return Boolean(resultado.rowsAffected);
}

export async function atualizarCadastroPatrocinio(
  conexao: oracledb.Connection,
  atual: PatrocinioMovimentavel,
  dados: CadastroPatrocinio,
  anexos: ReferenciasCadastro,
) {
  const id = atual.ID_PATROCINIO;
  const valores = camposCadastroPatrocinio(dados, anexos);
  const decimais = new Set([
    "VL_PATROCINIO",
    "VL_SALDO_MEDCIOCC",
    "VL_RENTABILIDADE_MAQUININHA",
    "VL_ESTIMATIVA",
  ]);
  const atribuicoes = Object.keys(valores).map(
    (campo) =>
      `${campo} = ${decimais.has(campo) ? moedaOracle(campo) : ":" + campo}`,
  );
  const andamento = "Pendente Gerencia";

  await atualizarPatrocinioNaVersao(
    conexao,
    atual,
    andamento,
    atribuicoes,
    valores,
  );
  const agenda = await inserirAgenda(conexao, id, dados.dias, true);
  const pagamento = await inserirPagamento(conexao, id, dados, true);
  const auditorio = await inserirAuditorio(conexao, id, dados, true);
  const versao = atual.NR_VERSAO + 1;

  return {
    id,
    versao,
    andamento,
    dadosNovos: {
      ...valores,
      ID_PATROCINIO: id,
      NR_VERSAO: versao,
      NM_ANDAMENTO: andamento,
      DIAS: agenda,
      PAGAMENTO: pagamento,
      AUDITORIO: auditorio,
    },
  };
}

export class CommitPatrocinioIncerto extends AppError {
  constructor(id: number) {
    super(
      503,
      "O Oracle não confirmou o cadastro nº " +
        id +
        ". Confirme se a solicitação foi registrada antes de reenviar.",
    );
  }
}

export async function transacionarPatrocinio<T>(
  autor: AutorPatrocinio,
  tela: string,
  operar: (conexao: oracledb.Connection) => Promise<T>,
  erroCommit = (_resultado: T): AppError =>
    new AppError(
      503,
      "O Oracle não confirmou a movimentação. Atualize a solicitação antes de tentar novamente.",
    ),
): Promise<T> {
  const conexao = await oracledb.getPool().getConnection();
  let tentouCommit = false;

  try {
    await conexao.execute(
      `BEGIN
         DBMS_APPLICATION_INFO.SET_MODULE('INTRANET', :tela);
         DBMS_SESSION.SET_IDENTIFIER(:login);
         DBMS_APPLICATION_INFO.SET_CLIENT_INFO(:ip);
       END;`,
      { login: autor.login, ip: autor.ip, tela },
    );
    const resultado = await operar(conexao);
    tentouCommit = true;

    try {
      await conexao.commit();
    } catch {
      throw erroCommit(resultado);
    }

    return resultado;
  } catch (erro) {
    if (!tentouCommit) {
      await conexao.rollback().catch(() => {});
    }
    if (
      (erro as { errorNum?: number })?.errorNum === 54 ||
      (erro as { errorNum?: number })?.errorNum === 30006
    ) {
      throw new AppError(
        409,
        "Há outra operação em andamento. Tente novamente em instantes.",
      );
    }
    throw erro;
  } finally {
    try {
      await conexao.execute(
        `BEGIN
           DBMS_SESSION.CLEAR_IDENTIFIER;
           DBMS_APPLICATION_INFO.SET_MODULE(NULL, NULL);
           DBMS_APPLICATION_INFO.SET_CLIENT_INFO(NULL);
         END;`,
      );
      await conexao.close();
    } catch {
      await conexao.close({ drop: true }).catch(() => {});
    }
  }
}

type EventoPatrocinio = {
  id: number;
  versao: number;
  acao:
    | "CADASTRO"
    | "PARECER"
    | "APROVACAO"
    | "REPROVACAO"
    | "DEVOLUCAO"
    | "REENVIO"
    | "ENCAMINHAMENTO_AUTOMATICO";
  etapa: EtapaParecer | "SISTEMA" | "SOLICITANTE";
  destino: EtapaParecer | DestinoDevolucaoPatrocinio | null;
  anterior?: string | null;
  andamento: string;
  observacao?: string | null;
  motivo?: string;
  responsavelDestino?: string | null;
  autor: AutorPatrocinio;
  dadosAnteriores?: object;
  dadosNovos: object;
};

export async function registrarHistoricoPatrocinio(
  conexao: oracledb.Connection,
  evento: EventoPatrocinio,
) {
  await conexao.execute(
    `INSERT INTO DBACRESSEM.PATROCINIO_HISTORICO
       (ID_PATROCINIO, NR_VERSAO, TP_ACAO, TP_ETAPA, TP_DESTINO, NM_ANDAMENTO_ANTERIOR, NM_ANDAMENTO_NOVO,
        DS_MOTIVO, DS_OBSERVACAO, NM_RESPONSAVEL_DESTINO, NM_LOGIN_USUARIO, NM_USUARIO, DS_DADOS_ANTERIORES, DS_DADOS_NOVOS)
     VALUES (:id, :versao, :acao, :etapa, :destino, :anterior, :andamento, :motivo, :observacao, :responsavelDestino,
             :login, :nome, :dadosAnteriores, :dadosNovos)`,
    {
      id: evento.id,
      versao: evento.versao,
      acao: evento.acao,
      etapa: evento.etapa,
      destino: evento.destino,
      anterior: evento.anterior ?? null,
      andamento: evento.andamento,
      observacao: evento.observacao ?? null,
      motivo: evento.motivo ?? null,
      responsavelDestino: evento.responsavelDestino ?? null,
      login: evento.autor.login,
      nome: evento.autor.nome,
      dadosAnteriores: {
        type: oracledb.CLOB,
        val: evento.dadosAnteriores
          ? JSON.stringify(evento.dadosAnteriores)
          : null,
      },
      dadosNovos: {
        type: oracledb.CLOB,
        val: JSON.stringify(evento.dadosNovos),
      },
    },
    { autoCommit: false },
  );
}

export function gravarCadastroPatrocinio(
  dados: CadastroPatrocinio,
  responsavel: ResponsavelCadastro,
  anexos: ReferenciasCadastro,
) {
  return transacionarPatrocinio(
    responsavel,
    "/auth/solicitacao_patrocinio",
    async (conexao) => {
      const id = await reservarId(conexao, "PATROCINIO");
      const solicitacao = await inserirPatrocinio(
        conexao,
        id,
        dados,
        responsavel,
        anexos,
      );
      const agenda = await inserirAgenda(conexao, id, dados.dias);
      const pagamento = await inserirPagamento(conexao, id, dados);
      const auditorio = await inserirAuditorio(conexao, id, dados);

      await registrarHistoricoPatrocinio(conexao, {
        id,
        versao: 1,
        acao: "CADASTRO",
        etapa: "SOLICITANTE",
        destino: etapaPendentePatrocinio(responsavel.andamento),
        andamento: responsavel.andamento,
        autor: responsavel,
        dadosNovos: {
          ...solicitacao,
          DIAS: agenda,
          PAGAMENTO: pagamento,
          AUDITORIO: auditorio,
        },
      });

      return { id, versao: 1, andamento: responsavel.andamento };
    },
    ({ id }) => new CommitPatrocinioIncerto(id),
  );
}
