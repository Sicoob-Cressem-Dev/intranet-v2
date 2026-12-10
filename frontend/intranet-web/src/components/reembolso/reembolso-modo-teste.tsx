"use client";

import type { ReactNode } from "react";
import {
  ModoTesteLocal,
  PainelTesteLocal,
} from "@/src/components/auth/modo-teste-local";

const config = {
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

export function ReembolsoModoTeste({ children }: { children: ReactNode }) {
  return <ModoTesteLocal config={config}>{children}</ModoTesteLocal>;
}

export { PainelTesteLocal as PainelReembolsoTeste };
