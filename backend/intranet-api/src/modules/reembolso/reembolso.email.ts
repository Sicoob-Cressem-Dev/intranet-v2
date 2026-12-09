import type { ReembolsoContexto } from "./reembolso.repository";
import type { AcaoDecisaoReembolso } from "./reembolso.types";

type ResumoEmail = Pick<
  NonNullable<Awaited<ReturnType<ReembolsoContexto["detalhar"]>>>,
  | "id"
  | "nome"
  | "cpfFinal"
  | "cidade"
  | "dataIda"
  | "dataVolta"
  | "justificativa"
  | "despesas"
  | "total"
>;

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const acoes = {
  aprovar: "Aprovado",
  reprovar: "Reprovado",
  devolver: "Devolvido",
} satisfies Record<AcaoDecisaoReembolso, string>;

function escaparHtml(valor: string | number) {
  return String(valor)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function dataBrasileira(data: string | null) {
  return data?.split("-").reverse().join("/") ?? "";
}

function montarLinhaInfoEmail(label: string, value: string | number | null) {
  return `
    <tr>
      <td style="width:34%;padding:11px 14px;background:#f8faf9;border-bottom:1px solid #e8eeeb;font-weight:700;color:#2f3a35;">
        ${escaparHtml(label)}
      </td>
      <td style="padding:11px 14px;border-bottom:1px solid #e8eeeb;color:#1f2933;">
        ${escaparHtml(value || "-")}
      </td>
    </tr>
  `;
}

function montarWrapperEmail(conteudo: string) {
  return `
    <div style="margin:0;padding:0;background:#f3f6f4;font-family:Arial,Helvetica,sans-serif;color:#1f2933;">
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;background:#f3f6f4;">
        <tr>
          <td align="center" style="padding:24px 12px;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="760" style="width:100%;max-width:760px;border-collapse:separate;background:#ffffff;border:1px solid #dfe7e2;border-radius:14px;overflow:hidden;">
              ${conteudo}
            </table>
          </td>
        </tr>
      </table>
    </div>
  `;
}

function montarEmail(
  titulo: string,
  introducao: string,
  linhas: string,
  complemento: string,
  link: URL,
  cor: string,
) {
  return montarWrapperEmail(`
    <tr>
      <td style="background:${cor};padding:22px 26px;color:#ffffff;">
        <div style="font-size:12px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;opacity:.9;">
          Reembolso de despesa
        </div>
        <h2 style="margin:6px 0 0;font-size:22px;line-height:1.3;font-weight:700;">
          ${escaparHtml(titulo)}
        </h2>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 26px;">
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#4b5563;">
          ${escaparHtml(introducao)}
        </p>
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:separate;border-spacing:0;border:1px solid #e1e8e4;border-radius:10px;overflow:hidden;margin-bottom:22px;">
          ${linhas}
        </table>
        ${complemento}
        <p style="margin:20px 0 0;font-size:14px;">
          <a style="color:#006b3f;font-weight:700;" href="${escaparHtml(link.href)}">Ver no Gerenciamento</a>
        </p>
        <p style="margin:20px 0 0;font-size:12px;line-height:1.5;color:#6b7280;">
          Este e-mail foi enviado automaticamente pelo sistema.
        </p>
      </td>
    </tr>
  `);
}

export function emailSolicitacao(
  detalhe: ResumoEmail,
  link: URL,
  titulo = "Nova solicitação de reembolso de despesa",
  introducao = "Uma nova solicitação foi cadastrada no sistema e está aguardando análise do financeiro.",
) {
  const cpf =
    detalhe.cpfFinal && /^\d{4}$/.test(detalhe.cpfFinal)
      ? `***.***.*${detalhe.cpfFinal.slice(0, 2)}-${detalhe.cpfFinal.slice(2)}`
      : null;
  const linhas = [
    montarLinhaInfoEmail("ID da solicitação", detalhe.id),
    montarLinhaInfoEmail("Funcionário", detalhe.nome),
    montarLinhaInfoEmail("CPF", cpf),
    montarLinhaInfoEmail("Cidade", detalhe.cidade),
    montarLinhaInfoEmail("Data de ida", dataBrasileira(detalhe.dataIda)),
    montarLinhaInfoEmail("Data de volta", dataBrasileira(detalhe.dataVolta)),
    montarLinhaInfoEmail("Justificativa", detalhe.justificativa),
  ].join("");
  const despesasHtml = detalhe.despesas
    .map((despesa, index) => {
      return `
        <tr>
          <td style="padding:12px 14px;border-bottom:1px solid #edf1ef;color:#374151;text-align:center;">
            ${index + 1}
          </td>
          <td style="padding:12px 14px;border-bottom:1px solid #edf1ef;color:#374151;font-weight:600;">
            ${escaparHtml(despesa.tipo || "-")}
          </td>
          <td style="padding:12px 14px;border-bottom:1px solid #edf1ef;color:#374151;">
            ${escaparHtml(despesa.descricao || "-")}
          </td>
          <td style="padding:12px 14px;border-bottom:1px solid #edf1ef;color:#111827;text-align:right;font-weight:600;white-space:nowrap;">
            ${moeda.format(despesa.valor)}
          </td>
        </tr>
      `;
    })
    .join("");
  const tabela = `
        <h3 style="margin:0 0 10px;font-size:16px;line-height:1.4;color:#1f2933;">
          Despesas informadas
        </h3>

        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:separate;border-spacing:0;border:1px solid #e1e8e4;border-radius:10px;overflow:hidden;">
          <thead>
            <tr>
              <th style="padding:11px 14px;background:#eef5f1;border-bottom:1px solid #dce7e1;color:#2f3a35;font-size:13px;text-align:center;width:50px;">
                #
              </th>
              <th style="padding:11px 14px;background:#eef5f1;border-bottom:1px solid #dce7e1;color:#2f3a35;font-size:13px;text-align:left;width:170px;">
                Tipo
              </th>
              <th style="padding:11px 14px;background:#eef5f1;border-bottom:1px solid #dce7e1;color:#2f3a35;font-size:13px;text-align:left;">
                Descrição
              </th>
              <th style="padding:11px 14px;background:#eef5f1;border-bottom:1px solid #dce7e1;color:#2f3a35;font-size:13px;text-align:right;width:140px;">
                Valor
              </th>
            </tr>
          </thead>

          <tbody>
            ${despesasHtml}

            <tr>
              <td colspan="3" style="padding:14px;background:#fafafa;text-align:right;color:#1f2933;font-weight:700;">
                Total
              </td>
              <td style="padding:14px;background:#fafafa;text-align:right;color:#00AE9D;font-weight:800;white-space:nowrap;">
                ${moeda.format(detalhe.total)}
              </td>
            </tr>
          </tbody>
        </table>

`;
  return montarEmail(titulo, introducao, linhas, tabela, link, "#00AE9D");
}

export function emailDecisao(
  detalhe: Pick<ResumoEmail, "id" | "nome">,
  decisao: {
    statusAnterior: string;
    status: string;
    acao: AcaoDecisaoReembolso;
    responsavel: string;
  },
  link: URL,
) {
  const linhas = [
    montarLinhaInfoEmail("ID da solicitação", detalhe.id),
    montarLinhaInfoEmail("Funcionário", detalhe.nome),
    montarLinhaInfoEmail("Etapa anterior", decisao.statusAnterior),
    montarLinhaInfoEmail("Etapa atual", decisao.status),
    montarLinhaInfoEmail("Ação", acoes[decisao.acao]),
    montarLinhaInfoEmail("Responsável", decisao.responsavel),
    montarLinhaInfoEmail("Parecer", "Consulte o parecer no Gerenciamento."),
  ].join("");
  const orientacao =
    decisao.status === "Aprovado"
      ? `<div style="margin-top:18px;padding:14px 16px;background:#edf7f1;border-left:4px solid #008542;border-radius:8px;color:#244434;">
          <strong>Orientação:</strong> Solicitação aprovada. O pagamento deve ocorrer em até 48 horas.
       </div>`
      : "";
  return montarEmail(
    "Atualização de solicitação",
    "Uma solicitação foi atualizada no fluxo de aprovação.",
    linhas,
    orientacao,
    link,
    "#006b3f",
  );
}
