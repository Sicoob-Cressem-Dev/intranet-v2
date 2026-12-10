"use client";

import { PainelTesteLocal } from "@/src/components/auth/modo-teste-local";

export const configTesteReembolso = {
  ambiente: "reembolso-teste",
  titulo: "Modo de teste do Reembolso",
  origem: "http://127.0.0.1:3191",
  paginas: ["/auth/solicitacao_reembolso", "/auth/gerenciamento_reembolso"],
  rotaSessao: "/v1/reembolso-teste/sessao",
  exemplo: {
    caminho: "/comprovante-exemplo.pdf",
    rotulo: "Baixar PDF de exemplo",
  },
};

export { PainelTesteLocal as PainelReembolsoTeste };
