import { readFile, stat } from "node:fs/promises";
import { PDFDocument, PDFName } from "pdf-lib";
import { AppError } from "../../shared/errors/app-error";
import { formatarCpfOuCnpj } from "../../shared/formatar-documento";
import type { AuthTokenPayload } from "../auth/auth.types";
import { gerarCadernoConselho } from "./patrocinio.caderno.pdf";
import {
  consultarDetalhePatrocinio,
  consultarLinhasCsvPatrocinio,
  consultarPropostasCadernoPatrocinio,
} from "./patrocinio.consulta.repository";
import { apresentarDetalhePatrocinio } from "./patrocinio.consulta.service";
import type { ConsultaPatrocinio } from "./patrocinio.consulta.schema";
import { gerarAnalisePatrocinio } from "./patrocinio.pdf";
import {
  localizarAnexoPatrocinio,
  limitePdfPatrocinio,
} from "./patrocinio.storage";

const cabecalhoCsv = "Nome Fantasia;CPF/CNPJ;Cidade;Funcionário;Dia;Status";

const limiteAnexosCaderno = 200 * 1024 * 1024;

type ReferenciasPdf = Pick<
  Awaited<ReturnType<typeof consultarDetalhePatrocinio>>["detalhe"],
  "oficio" | "painelSisbr" | "declaracao"
>;

let pdfCompletoAtivo = false;

function campoCsv(valor: string | null) {
  const texto = valor ?? "";
  const seguro = /^[\s\u0000-\u001f]*[=+@-]/u.test(texto) ? "'" + texto : texto;

  return '"' + seguro.replace(/"/g, '""') + '"';
}

export async function exportarCsvPatrocinio(
  usuario: AuthTokenPayload,
  filtros: Pick<ConsultaPatrocinio, "pesquisa" | "status">,
) {
  const linhas = await consultarLinhasCsvPatrocinio(usuario, filtros);
  const registros = linhas.map((linha) =>
    [
      linha.nomeFantasia,
      formatarCpfOuCnpj(linha.documentoCompleto),
      linha.cidade,
      linha.funcionario,
      linha.abertura,
      linha.andamento,
    ]
      .map(campoCsv)
      .join(";"),
  );

  return "\uFEFF" + [cabecalhoCsv, ...registros].join("\r\n");
}

async function gerarPdfComAnexos(gerar: () => Promise<Buffer>) {
  if (pdfCompletoAtivo)
    throw new AppError(
      429,
      "Há outro PDF com anexos sendo gerado. Tente novamente em instantes.",
    );

  pdfCompletoAtivo = true;
  try {
    return await gerar();
  } finally {
    pdfCompletoAtivo = false;
  }
}

async function anexarPdfsPatrocinio(
  documento: PDFDocument,
  { oficio, painelSisbr, declaracao }: ReferenciasPdf,
  registrarTamanho?: (bytes: number) => void,
) {
  const vistos = new Set<string>();
  for (const [valor, rotulo] of [
    [oficio, "Ofício"],
    [painelSisbr, "Painel SISBR"],
    [declaracao, "Declaração de utilidade pública"],
  ] as const) {
    const referencia = valor?.trim().replace(/\//gu, "\\");
    if (!referencia || vistos.has(referencia)) continue;
    vistos.add(referencia);

    const arquivo = await localizarAnexoPatrocinio(referencia);
    if (registrarTamanho) {
      registrarTamanho(
        Buffer.isBuffer(arquivo) ? arquivo.length : (await stat(arquivo)).size,
      );
    }
    const bytes = Buffer.isBuffer(arquivo) ? arquivo : await readFile(arquivo);
    if (bytes.length > limitePdfPatrocinio)
      throw new AppError(413, "Anexo excede o limite de leitura.");

    try {
      const anexo = await PDFDocument.load(bytes, {
        throwOnInvalidObject: true,
        updateMetadata: false,
      });
      if (!anexo.getPageCount()) throw new Error();
      const formulario = anexo.getForm();
      if (formulario.getFields().length)
        formulario.flatten({ updateFieldAppearances: false });
      for (const pagina of anexo.getPages()) {
        pagina.node.delete(PDFName.of("AA"));
        pagina.node.delete(PDFName.of("Annots"));
      }
      const paginas = await documento.copyPages(anexo, anexo.getPageIndices());
      paginas.forEach((pagina) => documento.addPage(pagina));
    } catch {
      throw new AppError(
        422,
        `O PDF de ${rotulo} está vazio, danificado ou protegido.`,
      );
    }
  }
}

export function exportarPdfPatrocinio(
  usuario: AuthTokenPayload,
  id: number,
  completo: boolean,
) {
  async function gerar() {
    const registro = await consultarDetalhePatrocinio(usuario, id);
    const documento = await gerarAnalisePatrocinio(
      apresentarDetalhePatrocinio(registro),
      registro.detalhe.contaCooperativa,
    );
    if (completo) await anexarPdfsPatrocinio(documento, registro.detalhe);

    return Buffer.from(await documento.save());
  }

  return completo ? gerarPdfComAnexos(gerar) : gerar();
}

export function exportarCadernoPatrocinio(
  usuario: AuthTokenPayload,
  emitidoEm: Date,
) {
  return gerarPdfComAnexos(async () => {
    const registros = await consultarPropostasCadernoPatrocinio(usuario);
    if (!registros.length)
      throw new AppError(
        404,
        "Nenhuma proposta pendente do Conselho foi encontrada.",
      );

    let bytesAnexos = 0;
    return gerarCadernoConselho(
      registros,
      async (caderno, registro) => {
        const analise = await gerarAnalisePatrocinio(
          apresentarDetalhePatrocinio(registro),
          registro.detalhe.contaCooperativa,
          false,
        );
        const paginas = await caderno.copyPages(
          analise,
          analise.getPageIndices(),
        );
        paginas.forEach((pagina) => caderno.addPage(pagina));
        await anexarPdfsPatrocinio(caderno, registro.detalhe, (bytes) => {
          bytesAnexos += bytes;
          if (bytesAnexos > limiteAnexosCaderno)
            throw new AppError(
              413,
              "Os anexos do Caderno do Conselho excedem 200 MiB.",
            );
        });
      },
      emitidoEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }),
    );
  });
}
