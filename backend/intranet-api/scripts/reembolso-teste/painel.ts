import type { Perfil } from "./persistencia";

export type MensagemSimulada = {
  entrega?: string;
  message: {
    subject: string;
    body: { content: string; contentType: string };
    toRecipients: { emailAddress: { address: string } }[];
  };
};

export const rotulosPerfil: Record<Perfil, string> = {
  solicitante: "Solicitante",
  financeiro: "Financeiro",
  gerencia: "Gerência",
  gerenciaSuperior: "Gerência Superior",
  diretoria: "Diretoria",
};

function escapar(texto: string) {
  return texto
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function montarPainel({
  frontend,
  cpf,
  perfil,
  mensagens,
  destinatarioHomologacao,
  mesmoBanco,
  erroAutenticacaoEmail,
}: {
  frontend: string;
  cpf: string;
  perfil?: Perfil;
  mensagens: MensagemSimulada[];
  destinatarioHomologacao?: string;
  mesmoBanco?: boolean;
  erroAutenticacaoEmail?: string;
}) {
  const botoes = Object.entries(rotulosPerfil)
    .map(
      ([nome, rotulo]) =>
        `<button type="submit" name="perfil" value="${nome}" ${perfil === nome ? 'aria-current="true"' : ""}>${rotulo}</button>`,
    )
    .join("");
  const emails = mensagens
    .map(({ message, entrega }) => {
      const para = message.toRecipients
        .map(({ emailAddress }) => emailAddress.address)
        .join(", ");
      const conteudo = escapar(message.body.content);
      const previa =
        message.body.contentType === "HTML"
          ? `<iframe sandbox title="Prévia do e-mail" srcdoc="${conteudo}"></iframe>`
          : `<pre>${conteudo}</pre>`;
      return `<article><h3>${escapar(message.subject)}</h3><p><strong>Para</strong> ${escapar(para)} · ${escapar(message.body.contentType)}</p>${entrega ? `<p>${escapar(entrega)}</p>` : ""}${previa}</article>`;
    })
    .join("");

  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Teste manual do Reembolso</title>
  <style>
    body { margin: 0; background: #f5f7f6; color: #172826; font: 1rem/1.5 system-ui, sans-serif; }
    main { max-width: 52rem; margin: 2rem auto; padding: 0 1rem; }
    section, article { border: 1px solid #d8e3e0; border-radius: .8rem; padding: 1rem; background: white; margin-block: 1rem; }
    h2, h3 { margin-block: 0 .5rem; }
    form { display: flex; flex-wrap: wrap; gap: .5rem; }
    button, a { color: #075d53; }
    button { padding: .55rem .8rem; font: inherit; cursor: pointer; border: 1px solid #9bbab4; background: white; border-radius: .5rem; }
    button[aria-current] { color: white; background: #075d53; }
    pre { white-space: pre-wrap; overflow-wrap: anywhere; margin-bottom: 0; }
    iframe { width: 100%; height: 44rem; border: 0; }
  </style>
</head>
<body><main>
  <h1>Teste manual do Reembolso</h1>
  ${destinatarioHomologacao ? `<p><strong>Oracle ${mesmoBanco ? "da API normal" : "de homologação"}</strong> · Os avisos de teste são encaminhados para ${escapar(destinatarioHomologacao)}.</p>` : ""}
  <section aria-labelledby="perfis">
    <h2 id="perfis">Escolha um perfil fictício</h2>
    <form method="post" action="/sessao">${botoes}</form>
    <p>Perfil atual: <strong>${perfil ? rotulosPerfil[perfil] : "Nenhum"}</strong></p>
    <p>CPF para cadastrar: <code>${cpf}</code> · <a href="/comprovante-exemplo.pdf" download>Baixar PDF de exemplo</a></p>
    <p><a href="${frontend}/auth/solicitacao_reembolso">Abrir solicitação</a> · <a href="${frontend}/auth/gerenciamento_reembolso">Abrir gerenciamento</a></p>
  </section>
  <section aria-labelledby="emails">
    <h2 id="emails">Mensagens capturadas</h2>
    <p><a href="/">Atualizar mensagens</a></p>
    ${erroAutenticacaoEmail ? `<p role="alert">${escapar(erroAutenticacaoEmail)}</p>` : ""}
    ${emails || "<p>Cadastre ou movimente uma solicitação para ver a mensagem aqui.</p>"}
  </section>
</main></body></html>`;
}

export function gerarComprovanteTeste() {
  const texto =
    "BT /F1 16 Tf 30 140 Td (Comprovante de teste do Reembolso) Tj ET\n";
  const objetos = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${texto.length} >>\nstream\n${texto}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objetos.map((objeto, indice) => {
    const offset = pdf.length;
    pdf += `${indice + 1} 0 obj\n${objeto}\nendobj\n`;
    return String(offset).padStart(10, "0");
  });
  const xref = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.map((offset) => `${offset} 00000 n \n`).join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "ascii");
}
