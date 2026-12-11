import axios from "axios";
import type {
  AnexoPatrocinio,
  ConsultaPatrocinio,
  DetalhePatrocinio,
  DestinoDevolucaoPatrocinio,
  EdicaoPatrocinio,
  EntradaParecerPatrocinio,
  PaginaPatrocinio,
} from "@/src/types/patrocinio.types";
import { api } from "./api.service";

interface OpcoesPatrocinioResponse {
  data: { cidades: string[]; podeRegistrarInformal?: boolean };
}

export interface PatrocinioCriado {
  id: number;
  versao: number;
  andamento: "Pendente Gerencia" | "Pendente Diretoria" | "Pendente Conselho";
}

const nomesAnexos = ["oficio", "painelSisbr", "declaracaoUtilidadePublica"];

const camposAgenda = new Set([
  "dataEvento",
  "inicioEvento",
  "fimEvento",
  "plataformas",
  "observacaoCorrecao",
]);

export async function consultarOpcoesCadastroPatrocinio(signal: AbortSignal) {
  const { data } = await api.get<OpcoesPatrocinioResponse>(
    "/v1/patrocinios/opcoes",
    { signal },
  );

  return data.data;
}

export async function registrarParecerPatrocinio(
  id: number,
  entrada: EntradaParecerPatrocinio,
) {
  await api.post(`/v1/patrocinios/${id}/parecer`, entrada);
}

export async function devolverSolicitacaoPatrocinio(
  id: number,
  entrada: {
    versao: number;
    destino: DestinoDevolucaoPatrocinio;
    motivo: string;
  },
) {
  await api.post(`/v1/patrocinios/${id}/devolucao`, entrada);
}

export async function consultarEdicaoPatrocinio(
  id: number,
  signal: AbortSignal,
) {
  const { data } = await api.get<{ data: EdicaoPatrocinio }>(
    `/v1/patrocinios/${id}/correcao`,
    { signal },
  );

  return data.data;
}

export async function enviarSolicitacaoPatrocinio(
  formulario: FormData,
  edicao?: Pick<EdicaoPatrocinio, "id" | "versao">,
) {
  const campos = Object.fromEntries(
    [...formulario].filter(
      ([nome, valor]) =>
        !camposAgenda.has(nome) &&
        typeof valor === "string" &&
        valor.length > 0,
    ),
  );
  const inicios = formulario.getAll("inicioEvento");
  const fins = formulario.getAll("fimEvento");
  const dias = formulario.getAll("dataEvento").map((data, indice) => ({
    data,
    inicio: inicios[indice],
    fim: fins[indice],
  }));

  const corpo = new FormData();
  const dados = {
    ...campos,
    dias,
    plataformas: formulario.getAll("plataformas"),
  };
  corpo.append(
    "dados",
    JSON.stringify(
      edicao
        ? {
            dados,
            versao: edicao.versao,
            observacao: formulario.get("observacaoCorrecao"),
          }
        : dados,
    ),
  );

  for (const nome of nomesAnexos) {
    const arquivo = formulario.get(nome);

    if (arquivo instanceof File && arquivo.name) {
      if (arquivo.size > 100 * 1024 * 1024) {
        throw new Error("Cada PDF pode ter até 100 MiB.");
      }

      corpo.append(nome, arquivo);
    }
  }

  try {
    const { data } = await api.post<{ data: PatrocinioCriado }>(
      edicao ? `/v1/patrocinios/${edicao.id}/correcao` : "/v1/patrocinios",
      corpo,
      {
        timeout: 240_000,
      },
    );

    return data.data;
  } catch (erro) {
    if (axios.isAxiosError(erro)) {
      const mensagem: unknown =
        erro.response?.data?.error ?? erro.response?.data?.detail;

      if (typeof mensagem === "string") throw new Error(mensagem);
    }

    throw new Error(
      "Não foi possível confirmar o envio. Confira a conexão antes de tentar novamente.",
    );
  }
}

export async function consultarPatrocinios(
  consulta: ConsultaPatrocinio,
  signal: AbortSignal,
) {
  const { data } = await api.get<{ data: PaginaPatrocinio }>(
    "/v1/patrocinios",
    {
      params: consulta,
      signal,
    },
  );

  return data.data;
}

export async function consultarDetalhePatrocinio(
  id: number,
  signal: AbortSignal,
) {
  const { data } = await api.get<{ data: DetalhePatrocinio }>(
    "/v1/patrocinios/" + id,
    { signal },
  );

  return data.data;
}

export async function baixarAnexoPatrocinio(
  id: number,
  tipo: AnexoPatrocinio["tipo"],
  signal: AbortSignal,
) {
  const { data } = await api.get<Blob>(
    "/v1/patrocinios/" + id + "/anexos/" + tipo,
    {
      responseType: "blob",
      signal,
      timeout: 120_000,
    },
  );

  return data;
}

export function mensagemConsultaPatrocinio(erro: unknown, padrao: string) {
  if (axios.isAxiosError(erro)) {
    const mensagem: unknown =
      erro.response?.data?.error ?? erro.response?.data?.detail;
    if (typeof mensagem === "string") return mensagem;
    if (erro.response?.status === 404)
      return "Solicitação ou anexo indisponível.";
  }

  return padrao;
}

export async function baixarCsvPatrocinio(
  { pesquisa, status }: Pick<ConsultaPatrocinio, "pesquisa" | "status">,
  signal: AbortSignal,
) {
  const { data } = await api.get<Blob>("/v1/patrocinios/relatorios/csv", {
    params: { pesquisa, status },
    responseType: "blob",
    signal,
  });

  return data;
}

export async function baixarCadernoPatrocinio(signal: AbortSignal) {
  const { data } = await api.get<Blob>(
    "/v1/patrocinios/relatorios/caderno-conselho",
    {
      responseType: "blob",
      signal,
      timeout: 120_000,
    },
  );

  return data;
}

export async function baixarPdfPatrocinio(
  id: number,
  tipo: "analise" | "completo",
  signal: AbortSignal,
) {
  const { data } = await api.get<Blob>(
    `/v1/patrocinios/${id}/relatorios/${tipo}`,
    {
      responseType: "blob",
      signal,
      timeout: 120_000,
    },
  );

  return data;
}

export async function mensagemDownloadPatrocinio(
  erro: unknown,
  padrao: string,
) {
  if (axios.isAxiosError(erro) && erro.response?.data instanceof Blob) {
    try {
      const corpo = JSON.parse(await erro.response.data.text()) as {
        error?: unknown;
        detail?: unknown;
      };
      const mensagem = corpo.error ?? corpo.detail;
      if (typeof mensagem === "string") return mensagem;
    } catch {
      return mensagemConsultaPatrocinio(erro, padrao);
    }
  }

  return mensagemConsultaPatrocinio(erro, padrao);
}
