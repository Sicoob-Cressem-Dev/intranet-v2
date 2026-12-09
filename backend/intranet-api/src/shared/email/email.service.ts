import { networkInterfaces } from "node:os";
import { z } from "zod";
import { env } from "../../config/env";

export type MensagemEmail = {
  destinatarios: string[];
  assunto: string;
  formato?: "Text" | "HTML";
  texto: string;
};

const respostaToken = z.object({ access_token: z.string().min(1) });

const timeoutMs = 8_000;

function validarHostDeEnvio() {
  const liberados = new Set(
    env.EMAIL_ALLOWED_IPS?.split(",")
      .map((ip) => ip.trim())
      .filter(Boolean),
  );
  const interfaces = Object.values(networkInterfaces()).flatMap(
    (itens) => itens ?? [],
  );
  if (
    !interfaces.some(
      (rede) =>
        rede.family === "IPv4" && !rede.internal && liberados.has(rede.address),
    )
  ) {
    throw new Error("Host sem IP autorizado para envio de e-mail.");
  }
}

export async function enviarEmails(mensagens: MensagemEmail[]) {
  if (!mensagens.length) return;

  validarHostDeEnvio();
  const { TENANTID, CLIENTID, CLIENTSECRET, DEPARTAMENTBOX } = env;
  const remetente = z.email().safeParse(DEPARTAMENTBOX);
  if (
    !TENANTID ||
    !/^[a-z0-9][a-z0-9.-]*$/i.test(TENANTID) ||
    !CLIENTID ||
    !CLIENTSECRET ||
    !remetente.success
  ) {
    throw new Error("Configuração de e-mail incompleta.");
  }

  const identidade = await fetch(
    `https://login.microsoftonline.com/${TENANTID}/oauth2/v2.0/token`,
    {
      method: "POST",
      body: new URLSearchParams({
        client_id: CLIENTID,
        client_secret: CLIENTSECRET,
        grant_type: "client_credentials",
        scope: "https://graph.microsoft.com/.default",
      }),
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    },
  );
  if (!identidade.ok)
    throw new Error("Microsoft Entra recusou a autenticação.");
  const token = respostaToken.parse(await identidade.json());
  const caixa = encodeURIComponent(remetente.data);

  const envios = await Promise.allSettled(
    mensagens.map(
      async ({ destinatarios, assunto, texto, formato = "Text" }) => {
        const resposta = await fetch(
          `https://graph.microsoft.com/v1.0/users/${caixa}/sendMail`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token.access_token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              message: {
                subject: assunto,
                body: { contentType: formato, content: texto },
                toRecipients: destinatarios.map((address) => ({
                  emailAddress: { address },
                })),
              },
            }),
            redirect: "error",
            signal: AbortSignal.timeout(timeoutMs),
          },
        );
        if (resposta.status !== 202)
          throw new Error("Microsoft Graph recusou a solicitação de envio.");
      },
    ),
  );
  if (envios.some((envio) => envio.status === "rejected")) {
    throw new Error(
      "Uma ou mais notificações não foram aceitas pelo Microsoft Graph.",
    );
  }
}
