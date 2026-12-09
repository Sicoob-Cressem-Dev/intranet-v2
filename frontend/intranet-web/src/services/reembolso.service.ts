import { api } from "./api.service";
import { etapasParecerReembolso } from "@/src/types/reembolso.types";
import type {
  AcaoDecisaoReembolso,
  ConsultaReembolso,
  DadosDetalheReembolso,
  DadosReembolso,
  DespesaReembolso,
  FuncionarioReembolso,
  OpcoesCadastroReembolso,
  PaginaReembolso,
  ReembolsoCriado,
  ReembolsoDetalhe,
  ReembolsoEdicao,
  ReembolsoReenviado,
  ReembolsoResumo,
  RelatorioReembolso,
} from "@/src/types/reembolso.types";

const etapasParecer = Object.keys(etapasParecerReembolso);

const acoesParecer = ["aprovar", "devolver", "reprovar"];

function objeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

function inteiro(valor: unknown, minimo = 0): valor is number {
  return (
    typeof valor === "number" && Number.isSafeInteger(valor) && valor >= minimo
  );
}

function textoOuNulo(valor: unknown): valor is string | null {
  return typeof valor === "string" || valor === null;
}

function dataOuNulo(valor: unknown): valor is string | null {
  return (
    valor === null ||
    (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor))
  );
}

function resumoValido(valor: unknown): valor is ReembolsoResumo {
  return (
    objeto(valor) &&
    inteiro(valor.id, 1) &&
    textoOuNulo(valor.nome) &&
    (valor.cpfFinal === null ||
      (typeof valor.cpfFinal === "string" && /^\d{4}$/.test(valor.cpfFinal))) &&
    textoOuNulo(valor.cidade) &&
    dataOuNulo(valor.dataAbertura) &&
    dataOuNulo(valor.dataIda) &&
    dataOuNulo(valor.dataVolta) &&
    textoOuNulo(valor.status) &&
    typeof valor.concluido === "boolean"
  );
}

function paginaValida(valor: unknown): valor is PaginaReembolso {
  return (
    objeto(valor) &&
    Array.isArray(valor.items) &&
    valor.items.every(resumoValido) &&
    inteiro(valor.page, 1) &&
    inteiro(valor.limit, 1) &&
    inteiro(valor.total) &&
    inteiro(valor.totalPages, 1) &&
    objeto(valor.indicadores) &&
    inteiro(valor.indicadores.total) &&
    Array.isArray(valor.indicadores.porStatus) &&
    valor.indicadores.porStatus.every(
      (item: unknown) =>
        objeto(item) && textoOuNulo(item.status) && inteiro(item.quantidade),
    )
  );
}

function dadosDetalheValidos(valor: unknown): valor is DadosDetalheReembolso {
  if (!objeto(valor)) return false;

  const {
    autor,
    justificativa,
    total,
    dadosBancarios,
    pareceres,
    despesas,
    responsaveisParecer,
    dataConclusao,
  } = valor;
  return (
    resumoValido(valor) &&
    dataOuNulo(dataConclusao) &&
    textoOuNulo(autor) &&
    textoOuNulo(justificativa) &&
    typeof total === "number" &&
    Number.isFinite(total) &&
    (dadosBancarios === null ||
      (objeto(dadosBancarios) &&
        textoOuNulo(dadosBancarios.banco) &&
        textoOuNulo(dadosBancarios.agencia) &&
        textoOuNulo(dadosBancarios.conta))) &&
    objeto(pareceres) &&
    objeto(responsaveisParecer) &&
    etapasParecer.every(
      (etapa) =>
        textoOuNulo(pareceres[etapa]) &&
        textoOuNulo(responsaveisParecer[etapa]),
    ) &&
    Array.isArray(despesas) &&
    despesas.every(
      (d: unknown) =>
        objeto(d) &&
        inteiro(d.id, 1) &&
        textoOuNulo(d.tipo) &&
        textoOuNulo(d.descricao) &&
        typeof d.valor === "number" &&
        Number.isFinite(d.valor) &&
        typeof d.temComprovante === "boolean",
    )
  );
}

function detalheValido(valor: unknown): valor is ReembolsoDetalhe {
  if (!objeto(valor)) return false;

  const { podeEditar, podeImprimir, decisao, conclusao } = valor;
  return (
    dadosDetalheValidos(valor) &&
    typeof podeEditar === "boolean" &&
    typeof podeImprimir === "boolean" &&
    (conclusao === null ||
      (objeto(conclusao) &&
        typeof conclusao.versao === "string" &&
        /^\d{1,20}$/.test(conclusao.versao))) &&
    (decisao === null ||
      (objeto(decisao) &&
        typeof decisao.etapa === "string" &&
        etapasParecer.includes(decisao.etapa) &&
        Array.isArray(decisao.acoes) &&
        decisao.acoes.length > 0 &&
        decisao.acoes.every(
          (acao: unknown) =>
            typeof acao === "string" && acoesParecer.includes(acao),
        ) &&
        typeof decisao.versao === "string" &&
        /^\d{1,20}$/.test(decisao.versao) &&
        inteiro(decisao.limiteParecer, 1)))
  );
}

export async function consultarReembolsos(
  { pesquisa, cpf, cidade, status, page, limit }: ConsultaReembolso,
  signal?: AbortSignal,
): Promise<PaginaReembolso> {
  const { data: resposta } = await api.get<unknown>("/v1/reembolsos", {
    params: {
      pesquisa: pesquisa || undefined,
      cpf: cpf || undefined,
      cidade: cidade || undefined,
      status: status || undefined,
      page,
      limit,
    },
    signal,
  });

  if (!objeto(resposta) || !paginaValida(resposta.data)) {
    throw new Error(
      "A API retornou uma resposta inválida para a consulta de reembolsos.",
    );
  }

  return resposta.data;
}

export async function detalharReembolso(
  id: number,
  signal?: AbortSignal,
): Promise<ReembolsoDetalhe> {
  const { data: resposta } = await api.get<unknown>(`/v1/reembolsos/${id}`, {
    signal,
  });
  if (
    !objeto(resposta) ||
    !detalheValido(resposta.data) ||
    resposta.data.id !== id
  ) {
    throw new Error("A API retornou um detalhe de reembolso inválido.");
  }
  return resposta.data;
}

export async function decidirReembolso(
  id: number,
  dados: { acao: AcaoDecisaoReembolso; parecer: string; versao: string },
) {
  const { data: resposta } = await api.post<unknown>(
    `/v1/reembolsos/${id}/decisao`,
    dados,
  );
  if (
    !objeto(resposta) ||
    !objeto(resposta.data) ||
    resposta.data.id !== id ||
    typeof resposta.data.status !== "string"
  ) {
    throw new Error("A API retornou uma decisão inválida.");
  }
  return { id, status: resposta.data.status };
}

export async function carregarRelatorioReembolso(
  id: number,
  signal?: AbortSignal,
): Promise<RelatorioReembolso> {
  const { data: resposta } = await api.get<unknown>(
    `/v1/reembolsos/${id}/impressao`,
    { signal },
  );
  if (!objeto(resposta) || !objeto(resposta.data)) {
    throw new Error("A API retornou um relatório inválido.");
  }
  const { cpfCompleto } = resposta.data;
  if (
    !dadosDetalheValidos(resposta.data) ||
    resposta.data.id !== id ||
    !(
      cpfCompleto === null ||
      (typeof cpfCompleto === "string" && /^\d{11}$/.test(cpfCompleto))
    )
  ) {
    throw new Error("A API retornou um relatório inválido.");
  }
  return { ...resposta.data, cpfCompleto };
}

export async function concluirReembolso(id: number, versao: string) {
  const { data: resposta } = await api.put<unknown>(
    `/v1/reembolsos/${id}/concluir`,
    { versao },
  );
  if (
    !objeto(resposta) ||
    !objeto(resposta.data) ||
    resposta.data.id !== id ||
    resposta.data.concluido !== true
  ) {
    throw new Error("A API retornou uma conclusão inválida.");
  }
}

export async function carregarOpcoesReembolso(signal?: AbortSignal) {
  const { data } = await api.get<{ data: OpcoesCadastroReembolso }>(
    "/v1/reembolsos/opcoes",
    { signal },
  );
  return data.data;
}

export async function buscarFuncionarioReembolso(
  cpf: string,
  signal?: AbortSignal,
  idEdicao?: number,
) {
  const base =
    idEdicao === undefined
      ? "/v1/reembolsos"
      : `/v1/reembolsos/${idEdicao}/edicao`;
  const { data } = await api.get<{ data: FuncionarioReembolso }>(
    `${base}/funcionarios/cpf/${encodeURIComponent(cpf)}`,
    { signal },
  );
  return data.data;
}

export async function carregarEdicaoReembolso(
  id: number,
  signal?: AbortSignal,
) {
  const { data } = await api.get<{ data: ReembolsoEdicao }>(
    `/v1/reembolsos/${id}/edicao`,
    { signal },
  );
  return data.data;
}

function dadosDespesa(despesa: DespesaReembolso) {
  return {
    tipo: despesa.tipo,
    descricao: despesa.descricao,
    ...(despesa.tipo === "KMS"
      ? { quilometros: despesa.quilometros }
      : { valor: despesa.valor }),
  };
}

export async function cadastrarReembolso(
  cpf: string,
  dados: DadosReembolso,
  despesas: DespesaReembolso[],
) {
  const body = new FormData();
  body.append(
    "solicitacao",
    JSON.stringify({
      ...dados,
      cpfFuncionario: cpf,
      despesas: despesas.map(dadosDespesa),
    }),
  );
  for (const despesa of despesas) {
    if (!despesa.comprovante) throw new Error("Comprovante obrigatório.");
    body.append("comprovantes", despesa.comprovante);
  }
  const { data } = await api.post<{ data: ReembolsoCriado }>(
    "/v1/reembolsos",
    body,
    { timeout: 120_000 },
  );
  return data.data;
}

export async function reenviarReembolso(
  edicao: Pick<ReembolsoEdicao, "id" | "versao">,
  cpfFuncionario: string,
  dados: DadosReembolso,
  despesas: DespesaReembolso[],
) {
  const body = new FormData();
  body.append(
    "solicitacao",
    JSON.stringify({
      ...dados,
      cpfFuncionario,
      versao: edicao.versao,
      despesas: despesas.map((despesa) => ({
        id: despesa.idPersistido,
        dados: despesa.dadosGravados ? undefined : dadosDespesa(despesa),
        novoComprovante: Boolean(despesa.comprovante),
      })),
    }),
  );
  for (const { comprovante } of despesas) {
    if (comprovante) body.append("comprovantes", comprovante);
  }
  const { data } = await api.put<{ data: ReembolsoReenviado }>(
    `/v1/reembolsos/${edicao.id}/edicao`,
    body,
    { timeout: 120_000 },
  );
  return data.data;
}

export async function baixarComprovanteReembolso(
  id: number,
  despesa: ReembolsoCriado["despesas"][number],
  signal?: AbortSignal,
) {
  const { data } = await api.get<Blob>(
    `/v1/reembolsos/${id}/comprovantes/${despesa.id}`,
    { responseType: "blob", signal },
  );
  if (signal?.aborted) return;

  if (data.type !== "application/pdf") {
    throw new Error("A API não retornou um comprovante em PDF.");
  }

  const url = URL.createObjectURL(data);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = despesa.nomeComprovante;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
