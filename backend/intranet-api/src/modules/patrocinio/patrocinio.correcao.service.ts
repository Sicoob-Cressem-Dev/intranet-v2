import { readFile } from "node:fs/promises";
import { AppError } from "../../shared/errors/app-error";
import type { AuthTokenPayload } from "../auth/auth.types";
import {
  consultarDetalhePatrocinio,
  consultarParecerPatrocinio,
} from "./patrocinio.consulta.repository";
import { publicarNotificacaoPatrocinio } from "./patrocinio.notificacoes.service";
import { acoesParecerPatrocinio } from "./patrocinio.parecer.rules";
import {
  autorMovimentacaoPatrocinio,
  conferirVersaoPatrocinio,
} from "./patrocinio.parecer.service";
import {
  atualizarCadastroPatrocinio,
  listarCidadesPatrocinio,
  registrarHistoricoPatrocinio,
  transacionarPatrocinio,
  type ReferenciasCadastro,
} from "./patrocinio.repository";
import type { CorrecaoPatrocinio } from "./patrocinio.schema";
import {
  salvarPdfPatrocinio,
  validarConteudoPdfPatrocinio,
  type ArquivosRecebidos,
} from "./patrocinio.service";
import {
  localizarAnexoPatrocinio,
  nomeAnexoPatrocinio,
  patrocinioStorage,
} from "./patrocinio.storage";

const reais = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const anexos = [
  { tipo: "oficio", campo: "oficio", rotulo: "Ofício" },
  { tipo: "painelSisbr", campo: "painelSisbr", rotulo: "Painel SISBR" },
  {
    tipo: "declaracao",
    campo: "declaracaoUtilidadePublica",
    rotulo: "Declaração de utilidade pública",
  },
] as const;

class CommitCorrecaoIncerto extends AppError {
  constructor() {
    super(
      503,
      "O Oracle não confirmou a correção. Atualize os detalhes antes de tentar novamente.",
    );
  }
}

function valorEmReais(valor: number | null) {
  return valor === null ? "" : reais.format(valor);
}

function simNao(valor: number | null | undefined) {
  return valor === 1 ? "1" : "0";
}

export async function consultarCorrecaoPatrocinio(
  usuario: AuthTokenPayload,
  id: number,
) {
  const { detalhe, agenda, pagamento, auditorio, historico } =
    await consultarDetalhePatrocinio(usuario, id, "correcao");
  const valores = {
    nomeFantasia: detalhe.nomeFantasia ?? "",
    documento: detalhe.documentoCompleto ?? "",
    semFinsLucrativos: simNao(detalhe.semFins),
    cidade: detalhe.cidade ?? "",
    eventoAnterior: detalhe.retornoAnterior ? "1" : "0",
    descricaoSolicitacao: detalhe.descricao ?? "",
    resumoEvento: detalhe.resumo ?? "",
    retornoUltimoEvento: detalhe.retornoAnterior ?? "",
    apoioFinanceiro: simNao(detalhe.apoioFinanceiro),
    valorSolicitado: valorEmReais(detalhe.valor),
    precisaInsumos: simNao(detalhe.insumos),
    estimativaInsumos: valorEmReais(detalhe.estimativaInsumos),
    precisaMotorista: simNao(detalhe.motorista),
    precisaFuncionarios: simNao(detalhe.funcionarios),
    precisaAuditorio: simNao(
      Number(detalhe.auditorioCentro === 1 || detalhe.auditorioSede === 1),
    ),
    auditorioCentro: simNao(detalhe.auditorioCentro),
    auditorioSede: simNao(detalhe.auditorioSede),
    estimativaConvidados: String(auditorio?.convidados ?? ""),
    usaMicrofone: simNao(auditorio?.usaMicrofone),
    quantidadeMicrofones: String(auditorio?.microfones ?? ""),
    usaProjetor: simNao(auditorio?.projetor),
    tipoApresentacao: auditorio?.apresentacao ?? "",
    usaAudioExterno: simNao(auditorio?.audioExterno),
    temOperador: simNao(auditorio?.operador),
    transmiteAoVivo: simNao(auditorio?.aoVivo),
    usaInternetDedicada: simNao(auditorio?.internet),
    justificativaInternet: auditorio?.justificativa ?? "",
    observacoesAuditorio: auditorio?.observacoes ?? "",
    contaCooperativa: simNao(detalhe.contaCooperativa),
    vinculo: detalhe.vinculo ?? "",
    servicos: detalhe.servicos ?? "",
    saldoMedio: valorEmReais(detalhe.saldoMedio),
    rentabilidadeMaquininha: valorEmReais(detalhe.rentabilidade),
    contaCorrenteRecebimento: pagamento?.conta ?? "",
    nomeFavorecido: pagamento?.favorecido ?? "",
    documentoFavorecido: pagamento?.documentoCompleto ?? "",
    banco: pagamento?.banco ?? "",
    agencia: pagamento?.agencia ?? "",
    conta: pagamento?.conta ?? "",
    tipoConta: pagamento?.tipo ?? "",
  };

  return {
    id,
    versao: detalhe.versao,
    funcionario: detalhe.funcionario,
    motivo: historico.find(({ acao }) => acao === "DEVOLUCAO")?.motivo ?? null,
    valores,
    dias: agenda.map(({ data, inicio, fim }) => ({
      data: data ?? "",
      inicio: inicio?.slice(0, 5) ?? "",
      fim: fim?.slice(0, 5) ?? "",
    })),
    plataformas: ["YouTube", "Zoom", "Teams"].filter((plataforma) =>
      auditorio?.plataformas?.toLowerCase().includes(plataforma.toLowerCase()),
    ),
    anexos: anexos.flatMap(({ tipo, campo }) => {
      const referencia = detalhe[tipo];
      return referencia
        ? [{ campo, nome: nomeAnexoPatrocinio(referencia) }]
        : [];
    }),
  };
}

async function conferirPdfMantido(referencia: string | null, rotulo: string) {
  if (!referencia) throw new AppError(400, `Anexe o PDF de ${rotulo}.`);

  try {
    const arquivo = await localizarAnexoPatrocinio(referencia);
    await validarConteudoPdfPatrocinio(
      Buffer.isBuffer(arquivo) ? arquivo : await readFile(arquivo),
      rotulo,
    );
  } catch (erro) {
    if (erro instanceof AppError && [404, 422].includes(erro.statusCode)) {
      throw new AppError(
        422,
        `O PDF de ${rotulo} precisa ser substituído antes do reenvio.`,
      );
    }
    throw erro;
  }

  return referencia;
}

export async function reenviarCadastroPatrocinio(
  usuario: AuthTokenPayload,
  id: number,
  entrada: CorrecaoPatrocinio,
  arquivos: ArquivosRecebidos,
  ip: string,
) {
  const autor = autorMovimentacaoPatrocinio(usuario, ip);
  const anterior = await consultarDetalhePatrocinio(usuario, id, "correcao");
  conferirVersaoPatrocinio(anterior.detalhe.versao, entrada.versao);
  const { dados } = entrada;

  if (
    dados.cidade !== anterior.detalhe.cidade?.trim().toUpperCase() &&
    !(await listarCidadesPatrocinio()).some(
      (cidade) => cidade.toUpperCase() === dados.cidade,
    )
  ) {
    throw new AppError(400, "Selecione uma cidade cadastrada.");
  }

  if (!dados.semFinsLucrativos && arquivos.declaracaoUtilidadePublica?.length) {
    throw new AppError(
      400,
      "A declaração de utilidade pública é usada para entidade sem fins lucrativos.",
    );
  }

  const gravados: string[] = [];
  const referencias: ReferenciasCadastro = {
    oficio: "",
    painelSisbr: "",
    declaracao: null,
  };

  try {
    for (const { tipo, campo, rotulo } of anexos) {
      if (tipo === "declaracao" && !dados.semFinsLucrativos) continue;

      const arquivo = arquivos[campo]?.[0];
      referencias[tipo] = arquivo
        ? await salvarPdfPatrocinio(
            arquivo,
            rotulo,
            anterior.detalhe.nomeFantasia || dados.nomeFantasia,
            gravados,
          )
        : await conferirPdfMantido(anterior.detalhe[tipo], rotulo);
    }

    const resultado = await transacionarPatrocinio(
      autor,
      "/auth/gerenciamento_patrocinio",
      async (conexao) => {
        const { registro, acesso } = await consultarParecerPatrocinio(
          conexao,
          usuario,
          id,
        );
        conferirVersaoPatrocinio(registro.NR_VERSAO, entrada.versao);
        if (
          !acoesParecerPatrocinio(registro.NM_ANDAMENTO, acesso)
            .corrigirCadastro
        ) {
          throw new AppError(
            403,
            "A solicitação está indisponível para correção pelo solicitante.",
          );
        }

        const { dadosNovos, ...resultado } = await atualizarCadastroPatrocinio(
          conexao,
          registro,
          dados,
          referencias,
        );
        await registrarHistoricoPatrocinio(conexao, {
          ...resultado,
          acao: "REENVIO",
          etapa: "SOLICITANTE",
          destino: "GERENCIA",
          anterior: registro.NM_ANDAMENTO,
          observacao: entrada.observacao,
          autor,
          dadosNovos,
          dadosAnteriores: {
            ...registro,
            cadastro: anterior.detalhe,
            agenda: anterior.agenda,
            pagamento: anterior.pagamento,
            auditorio: anterior.auditorio,
          },
        });

        return resultado;
      },
      () => new CommitCorrecaoIncerto(),
    );
    publicarNotificacaoPatrocinio({
      ...resultado,
      tipo: "reenvio",
      destino: "GERENCIA",
      observacao: entrada.observacao,
    });

    return resultado;
  } catch (erro) {
    if (gravados.length && !(erro instanceof CommitCorrecaoIncerto))
      await patrocinioStorage.remover(gravados);
    throw erro;
  }
}
