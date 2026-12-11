import { jsPDF } from "jspdf";
import type { RelatorioReembolso } from "@/src/types/reembolso.types";
import { formatarCpf } from "@/src/utils/cpf.utils";
import {
  formatarDataReembolso,
  formatarReais,
  hojeLocal,
} from "./reembolso.utils";

const COLORS = {
  green: { r: 121, g: 183, b: 41 },
  dark: { r: 0, g: 54, b: 65 },
  light: { r: 242, g: 248, b: 235 },
  border: { r: 210, g: 220, b: 210 },
};

const etapas = {
  financeiro: "Financeiro",
  gerencia: "Gerencia",
  gerenciaSuperior: "Gerencia Superior",
  diretoria: "Diretoria",
} as const;

// Mantém o modelo A4 de gerarPdfSolicitacaoReembolso do projeto legado.
export function gerarPdfReembolso(
  dados: RelatorioReembolso,
  logo?: Uint8Array,
) {
  const doc = new jsPDF({
    unit: "pt",
    format: "a4",
    compress: true,
    putOnlyUsedFonts: true,
  });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 28;
  const contentW = pageW - margin * 2;
  let y = 22;

  function reservarEspaco(needed: number) {
    y = ensureSpace(doc, { currentY: y, needed, margin, pageH });
  }

  function adicionarCampos(fields: FieldBox[], altura = 22) {
    reservarEspaco(altura);
    y = drawFieldsRow(doc, y, margin, contentW, fields, altura);
  }

  function adicionarSecao(titulo: string, alturaMinima: number) {
    reservarEspaco(alturaMinima);
    drawSectionHeader(doc, titulo, margin, y, contentW);
    y += 18;
  }

  if (logo) {
    const { width, height } = doc.getImageProperties(logo);
    const scale = Math.min(135 / width, 42 / height);
    doc.addImage(
      logo,
      "PNG",
      margin,
      y,
      width * scale,
      height * scale,
      undefined,
      "MEDIUM",
    );
    y += height * scale + 8;
  } else {
    y += 20;
  }

  const titulo = `Reembolso de Despesas - N° ${dados.id}`;
  doc.setProperties({ title: titulo });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(titulo, pageW / 2, y, { align: "center" });
  y += 24;

  adicionarSecao("Dados da solicitacao", 40);
  adicionarCampos([
    {
      label: "ID Solicitacao",
      value: String(dados.id),
      width: contentW * 0.34,
    },
    { label: "Status", value: safeText(dados.status), width: contentW * 0.33 },
    {
      label: "Data Emissao",
      value: formatarDataReembolso(hojeLocal()),
      width: contentW * 0.33,
    },
  ]);

  const cpf = formatarCpf(dados.cpfCompleto ?? "");
  adicionarCampos([
    {
      label: "Funcionario",
      value: safeText(dados.nome),
      width: contentW * 0.7,
    },
    { label: "CPF", value: safeText(cpf), width: contentW * 0.3 },
  ]);
  adicionarCampos([
    {
      label: "Ida",
      value: formatarDataReembolso(dados.dataIda),
      width: contentW * 0.2,
    },
    {
      label: "Volta",
      value: formatarDataReembolso(dados.dataVolta),
      width: contentW * 0.2,
    },
    { label: "Cidade", value: safeText(dados.cidade), width: contentW * 0.4 },
    {
      label: "Data Solicitação",
      value: formatarDataReembolso(dados.dataAbertura),
      width: contentW * 0.2,
    },
  ]);
  adicionarCampos([
    {
      label: "Nr. Banco",
      value: safeText(dados.dadosBancarios?.banco),
      width: contentW / 3,
    },
    {
      label: "Agencia",
      value: safeText(dados.dadosBancarios?.agencia),
      width: contentW / 3,
    },
    {
      label: "Nr. Conta",
      value: safeText(dados.dadosBancarios?.conta),
      width: contentW / 3,
    },
  ]);
  adicionarCampos(
    [
      {
        label: "Justificativa",
        value: safeText(dados.justificativa),
        width: contentW,
        maxLines: 6,
      },
    ],
    64,
  );

  y += 4;
  adicionarSecao("Despesas informadas", 62);
  const colunas = [contentW * 0.22, contentW * 0.58, contentW * 0.2];
  y = drawExpenseHeaderRow(doc, y, margin, colunas);
  const despesas: [string, string, string][] = dados.despesas.length
    ? dados.despesas.map(({ tipo, descricao, valor }) => [
        safeText(tipo),
        safeText(descricao),
        formatarReais(valor),
      ])
    : [["-", "Sem despesas informadas", "-"]];

  for (const despesa of despesas) {
    reservarEspaco(getExpenseDataRowHeight(doc, colunas, despesa) + 2);
    y = drawExpenseDataRow(doc, y, margin, colunas, despesa);
  }

  reservarEspaco(22);
  y = drawExpenseTotalRow(doc, y, margin, colunas, formatarReais(dados.total));
  y += 4;

  adicionarSecao("Pareceres e aprovacoes", 160);
  for (const etapa of Object.keys(etapas) as (keyof typeof etapas)[]) {
    const responsavel = dados.responsaveisParecer[etapa];
    const parecer = dados.pareceres[etapa];
    if (etapa === "financeiro" || hasText(responsavel) || hasText(parecer)) {
      adicionarCampos(
        [
          {
            label: etapas[etapa],
            value: safeText(responsavel),
            width: contentW * 0.4,
          },
          {
            label: `Parecer ${etapas[etapa]}`,
            value: safeText(parecer),
            width: contentW * 0.6,
            maxLines: 2,
          },
        ],
        28,
      );
    }
  }

  adicionarCampos([
    {
      label: "Parecer Final",
      value: safeText(dados.status),
      width: dados.concluido ? contentW * 0.6 : contentW,
    },
    ...(dados.concluido
      ? [
          {
            label: "Conclusão financeira",
            value: formatarDataReembolso(dados.dataConclusao),
            width: contentW * 0.4,
          },
        ]
      : []),
  ]);

  return doc;
}

type FieldBox = {
  label: string;
  value: string;
  width: number;
  alignRight?: boolean;
  maxLines?: number;
};

function ensureSpace(
  doc: jsPDF,
  opts: { currentY: number; needed: number; margin: number; pageH: number },
) {
  if (opts.currentY + opts.needed <= opts.pageH - opts.margin)
    return opts.currentY;
  doc.addPage();
  return opts.margin;
}

function drawSectionHeader(
  doc: jsPDF,
  title: string,
  x: number,
  y: number,
  w: number,
) {
  doc.setFillColor(COLORS.light.r, COLORS.light.g, COLORS.light.b);
  doc.setDrawColor(COLORS.green.r, COLORS.green.g, COLORS.green.b);
  doc.setLineWidth(0.55);
  doc.rect(x, y, w, 16, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.8);
  doc.setTextColor(COLORS.dark.r, COLORS.dark.g, COLORS.dark.b);
  doc.text(title.toUpperCase(), x + 6, y + 11);
  doc.setTextColor(0, 0, 0);
}

function drawFieldsRow(
  doc: jsPDF,
  y: number,
  x: number,
  totalW: number,
  fields: FieldBox[],
  h = 22,
) {
  let cursorX = x;

  fields.forEach((field, idx) => {
    const w = idx === fields.length - 1 ? x + totalW - cursorX : field.width;

    drawFieldBox(doc, {
      x: cursorX,
      y,
      w,
      h,
      label: field.label,
      value: field.value,
      alignRight: field.alignRight,
      maxLines: field.maxLines ?? 1,
    });

    cursorX += w;
  });

  return y + h;
}

function drawFieldBox(
  doc: jsPDF,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    label: string;
    value: string;
    alignRight?: boolean;
    maxLines?: number;
  },
) {
  doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
  doc.setFillColor(255, 255, 255);
  doc.setLineWidth(0.45);
  doc.rect(opts.x, opts.y, opts.w, opts.h, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.1);
  doc.setTextColor(90, 110, 95);
  if (opts.label.trim())
    doc.text(opts.label.toUpperCase(), opts.x + 4, opts.y + 7.2);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(15, 23, 42);

  const lines = splitWithEllipsis(
    doc,
    safeText(opts.value),
    opts.w - 8,
    opts.maxLines || 1,
  );
  if (opts.alignRight && lines.length === 1) {
    doc.text(lines[0], opts.x + opts.w - 4, opts.y + 17, { align: "right" });
  } else {
    doc.text(lines, opts.x + 4, opts.y + 17);
  }
  doc.setTextColor(0, 0, 0);
}

function drawExpenseHeaderRow(
  doc: jsPDF,
  y: number,
  x: number,
  colWidths: number[],
) {
  const h = 20;
  const headers = ["TIPO", "DESCRICAO", "VALOR"];
  let cursor = x;
  for (let i = 0; i < headers.length; i++) {
    const w = colWidths[i];
    doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
    doc.setFillColor(COLORS.light.r, COLORS.light.g, COLORS.light.b);
    doc.setLineWidth(0.45);
    doc.rect(cursor, y, w, h, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.setTextColor(COLORS.dark.r, COLORS.dark.g, COLORS.dark.b);
    if (i === 2) {
      doc.text(headers[i], cursor + w - 6, y + 13, { align: "right" });
    } else {
      doc.text(headers[i], cursor + 6, y + 13);
    }
    cursor += w;
  }
  doc.setTextColor(0, 0, 0);
  return y + h;
}

function drawExpenseDataRow(
  doc: jsPDF,
  y: number,
  x: number,
  colWidths: number[],
  values: [string, string, string],
) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);

  const typeLines = splitWithEllipsis(
    doc,
    safeText(values[0]),
    colWidths[0] - 10,
    2,
  );
  const descLines = splitWithEllipsis(
    doc,
    safeText(values[1]),
    colWidths[1] - 10,
    4,
  );
  const valueText = fitText(doc, safeText(values[2]), colWidths[2] - 10, false);
  const lineHeight = 9.4;
  const textTop = y + 14;
  const rowLines = Math.max(typeLines.length, descLines.length, 1);
  const h = Math.max(24, 14 + (rowLines - 1) * lineHeight + 6);

  let cursor = x;
  for (let i = 0; i < colWidths.length; i++) {
    const w = colWidths[i];
    doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
    doc.setFillColor(255, 255, 255);
    doc.setLineWidth(0.45);
    doc.rect(cursor, y, w, h, "FD");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.2);
    doc.setTextColor(15, 23, 42);

    if (i === 0) {
      doc.text(typeLines, cursor + 5, textTop);
    } else if (i === 1) {
      doc.text(descLines, cursor + 5, textTop);
    } else {
      doc.text(valueText, cursor + w - 6, textTop, { align: "right" });
    }

    cursor += w;
  }
  doc.setTextColor(0, 0, 0);
  return y + h;
}

function getExpenseDataRowHeight(
  doc: jsPDF,
  colWidths: number[],
  values: [string, string, string],
) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);

  const typeLines = splitWithEllipsis(
    doc,
    safeText(values[0]),
    colWidths[0] - 10,
    2,
  );
  const descLines = splitWithEllipsis(
    doc,
    safeText(values[1]),
    colWidths[1] - 10,
    4,
  );
  const lineHeight = 9.4;
  const rowLines = Math.max(typeLines.length, descLines.length, 1);
  return Math.max(24, 14 + (rowLines - 1) * lineHeight + 6);
}

function drawExpenseTotalRow(
  doc: jsPDF,
  y: number,
  x: number,
  colWidths: number[],
  totalFmt: string,
) {
  const h = 22;
  const labelW = colWidths[0] + colWidths[1];
  const valueW = colWidths[2];

  doc.setDrawColor(COLORS.border.r, COLORS.border.g, COLORS.border.b);
  doc.setFillColor(COLORS.light.r, COLORS.light.g, COLORS.light.b);
  doc.setLineWidth(0.45);
  doc.rect(x, y, labelW, h, "FD");
  doc.rect(x + labelW, y, valueW, h, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(COLORS.dark.r, COLORS.dark.g, COLORS.dark.b);
  doc.text("TOTAL DESPESAS", x + 6, y + 14);
  doc.text(totalFmt, x + labelW + valueW - 6, y + 14, { align: "right" });
  doc.setTextColor(0, 0, 0);
  return y + h;
}

function splitWithEllipsis(
  doc: jsPDF,
  value: string,
  width: number,
  maxLines: number,
) {
  const raw = doc.splitTextToSize(value || "", Math.max(width, 20)) as string[];
  if (raw.length <= maxLines) return raw.length ? raw : [""];
  const clipped = raw.slice(0, maxLines);
  clipped[maxLines - 1] = fitText(doc, clipped[maxLines - 1], width, true);
  return clipped;
}

function fitText(
  doc: jsPDF,
  text: string,
  maxWidth: number,
  withEllipsis = false,
) {
  const suffix = withEllipsis ? "..." : "";
  let t = String(text || "").trim();
  while (t.length > 0 && doc.getTextWidth(t + suffix) > maxWidth)
    t = t.slice(0, -1);
  return t + suffix;
}

function safeText(v?: string | null) {
  return String(v || "-").trim() || "-";
}

function hasText(v?: string | null) {
  return String(v || "").trim().length > 0;
}

export async function salvarPdfReembolso(
  dados: RelatorioReembolso,
  signal: AbortSignal,
) {
  const imagem = await fetch("/sicoob-cressem-logo.png", { signal }).catch(
    () => null,
  );
  const logo = imagem?.ok
    ? new Uint8Array(await imagem.arrayBuffer())
    : undefined;
  if (!signal.aborted)
    gerarPdfReembolso(dados, logo).save(`reembolso_${dados.id}.pdf`);
}
