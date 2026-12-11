import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";
import {
  carregarLogoPatrocinio,
  normalizarTextoPdf,
  quebrarTextoPdf,
} from "./patrocinio.pdf";

type PropostaCaderno = {
  id: number;
  nomeFantasia: string | null;
  cidade: string | null;
  funcionario: string | null;
  valor: number | null;
  oficio: string | null;
  painelSisbr: string | null;
  declaracao: string | null;
};

const cores = {
  verde: rgb(0, 174 / 255, 157 / 255),
  titulo: rgb(0, 54 / 255, 65 / 255),
  texto: rgb(16 / 255, 24 / 255, 40 / 255),
  discreto: rgb(71 / 255, 84 / 255, 103 / 255),
  fundo: rgb(243 / 255, 249 / 255, 239 / 255),
  borda: rgb(202 / 255, 217 / 255, 194 / 255),
};

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const propostasPorSumario = 27;

export async function gerarCadernoConselho<
  T extends { detalhe: PropostaCaderno },
>(
  propostas: readonly T[],
  anexarProposta: (caderno: PDFDocument, proposta: T) => Promise<void>,
  dataEmissao: string,
) {
  const caderno = await PDFDocument.create();
  const fonte = await caderno.embedFont(StandardFonts.Helvetica);
  const negrito = await caderno.embedFont(StandardFonts.HelveticaBold);
  const logo = await carregarLogoPatrocinio(caderno);
  const seguro = normalizarTextoPdf(fonte);
  const largura = 595.28;
  const altura = 841.89;
  const margem = 42;

  function escrever(
    pagina: PDFPage,
    texto: string,
    x: number,
    topo: number,
    tamanho: number,
    forte = false,
    cor = cores.texto,
  ) {
    pagina.drawText(texto, {
      x,
      y: altura - topo,
      size: tamanho,
      font: forte ? negrito : fonte,
      color: cor,
    });
  }

  function linha(pagina: PDFPage, topo: number, espessura: number) {
    pagina.drawLine({
      start: { x: margem, y: altura - topo },
      end: { x: largura - margem, y: altura - topo },
      thickness: espessura,
      color: cores.verde,
    });
  }

  function marca(
    pagina: PDFPage,
    topo: number,
    maxLargura: number,
    maxAltura: number,
  ) {
    if (!logo) {
      escrever(
        pagina,
        "SICOOB CRESSEM",
        margem,
        topo + 18,
        13,
        true,
        cores.titulo,
      );
      return;
    }

    const tamanho = logo.scale(
      Math.min(maxLargura / logo.width, maxAltura / logo.height),
    );
    pagina.drawImage(logo, {
      x: margem,
      y: altura - topo - tamanho.height,
      ...tamanho,
    });
  }

  const capa = caderno.addPage([largura, altura]);
  marca(capa, 48, 150, 50);
  linha(capa, 135, 3);
  escrever(capa, "CADERNO DE", margem, 230, 28, true, cores.titulo);
  escrever(capa, "PROPOSTAS", margem, 266, 28, true, cores.verde);
  escrever(capa, "Conselho", margem, 305, 16, true, cores.titulo);
  escrever(
    capa,
    `Propostas pendentes em ${dataEmissao}`,
    margem,
    355,
    11,
    false,
    cores.discreto,
  );
  escrever(
    capa,
    `${propostas.length} proposta(s) para análise`,
    margem,
    378,
    11,
    false,
    cores.discreto,
  );
  escrever(
    capa,
    "Documento de apoio à análise e deliberação do Conselho",
    margem,
    420,
    8,
    false,
    cores.discreto,
  );
  linha(capa, altura - 40, 0.7);
  escrever(
    capa,
    "Sicoob Cressem · Documento gerado pela Intranet",
    margem,
    altura - 25,
    6,
    false,
    cores.discreto,
  );

  const sumarios = Array.from(
    { length: Math.ceil(propostas.length / propostasPorSumario) },
    (_, indice) => {
      const pagina = caderno.addPage([largura, altura]);
      escrever(
        pagina,
        indice ? "SUMÁRIO — CONTINUAÇÃO" : "SUMÁRIO",
        margem,
        48,
        20,
        true,
        cores.titulo,
      );
      linha(pagina, 63, 1.5);

      return pagina;
    },
  );

  for (const [indice, registro] of propostas.entries()) {
    const proposta = registro.detalhe;
    const numero = String(indice + 1).padStart(2, "0");
    const inicio = caderno.getPageCount() + 1;
    const paginaSumario = sumarios[Math.floor(indice / propostasPorSumario)];
    const topoSumario = 98 + (indice % propostasPorSumario) * 25;
    escrever(
      paginaSumario,
      `PROPOSTA ${numero}`,
      margem,
      topoSumario,
      9,
      true,
      cores.titulo,
    );
    quebrarTextoPdf(
      seguro(proposta.nomeFantasia).replace(/\s+/gu, " "),
      fonte,
      8,
      largura - 2 * margem - 178,
    )
      .slice(0, 2)
      .forEach((trecho, linha) =>
        escrever(
          paginaSumario,
          trecho,
          margem + 78,
          topoSumario + linha * 11,
          8,
        ),
      );
    const rotuloPagina = `Página ${inicio}`;
    escrever(
      paginaSumario,
      rotuloPagina,
      largura - margem - negrito.widthOfTextAtSize(rotuloPagina, 8),
      topoSumario,
      8,
      true,
    );

    const separador = caderno.addPage([largura, altura]);
    marca(separador, 36, 105, 32);
    linha(separador, 88, 2);
    escrever(
      separador,
      "CADERNO DE PROPOSTAS DO CONSELHO",
      margem,
      115,
      11,
      true,
      cores.titulo,
    );
    escrever(
      separador,
      `PROPOSTA ${numero}`,
      margem,
      180,
      30,
      true,
      cores.titulo,
    );
    escrever(
      separador,
      `Proposta ${indice + 1} de ${propostas.length} · Solicitação nº ${proposta.id}`,
      margem,
      200,
      10,
      false,
      cores.discreto,
    );
    let topo = 260;
    const campos = [
      ["Proponente", proposta.nomeFantasia],
      ["Cidade", proposta.cidade],
      [
        "Valor solicitado",
        proposta.valor == null ? null : moeda.format(proposta.valor),
      ],
      ["Solicitante interno", proposta.funcionario],
    ] as const;
    for (const [rotulo, valor] of campos) {
      escrever(
        separador,
        rotulo.toUpperCase(),
        margem,
        topo,
        8,
        true,
        cores.discreto,
      );
      const linhas = quebrarTextoPdf(
        seguro(valor).replace(/\s+/gu, " "),
        negrito,
        14,
        largura - 2 * margem,
      ).slice(0, 3);
      linhas.forEach((trecho, indiceLinha) =>
        escrever(
          separador,
          trecho,
          margem,
          topo + 16 + indiceLinha * 17,
          14,
          true,
        ),
      );
      topo += linhas.length * 17 + 24;
    }

    separador.drawRectangle({
      x: margem,
      y: altura - topo - 107,
      width: largura - 2 * margem,
      height: 107,
      color: cores.fundo,
      borderColor: cores.borda,
      borderWidth: 0.6,
    });
    escrever(
      separador,
      "DOCUMENTOS DESTA PROPOSTA",
      margem + 14,
      topo + 20,
      9,
      true,
      cores.titulo,
    );
    const documentos = [
      "Formulário de análise da participação",
      proposta.oficio ? "Ofício anexado" : "Ofício não anexado",
      proposta.painelSisbr
        ? "Painel SISBR anexado"
        : "Painel SISBR não anexado",
      proposta.declaracao
        ? "Declaração de utilidade pública anexada"
        : "Declaração de utilidade pública não anexada",
    ];
    documentos.forEach((item, indiceItem) =>
      escrever(
        separador,
        "• " + item,
        margem + 16,
        topo + 42 + indiceItem * 15,
        9,
      ),
    );
    linha(separador, altura - 34, 0.7);
    escrever(
      separador,
      "Sicoob Cressem · Conselho",
      margem,
      altura - 20,
      6,
      false,
      cores.discreto,
    );
    await anexarProposta(caderno, registro);
  }

  const paginas = caderno.getPages();
  paginas.forEach((pagina, indice) => {
    const rotulo = `Página ${indice + 1} de ${paginas.length}`;
    pagina.drawText(rotulo, {
      x: Math.max(
        5,
        pagina.getWidth() - 24 - fonte.widthOfTextAtSize(rotulo, 6),
      ),
      y: 10,
      size: 6,
      font: fonte,
      color: cores.discreto,
    });
  });
  caderno.setTitle("Caderno de Propostas do Conselho");

  return Buffer.from(await caderno.save());
}
