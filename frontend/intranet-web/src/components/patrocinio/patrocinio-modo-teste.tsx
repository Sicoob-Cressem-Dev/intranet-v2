"use client";

import { PainelTesteLocal } from "@/src/components/auth/modo-teste-local";

const navegacao = [
  { caminho: "/auth/solicitacao_patrocinio", rotulo: "Abrir solicitação" },
  { caminho: "/auth/gerenciamento_patrocinio", rotulo: "Abrir gerenciamento" },
];

export const configTestePatrocinio = {
  ambiente: "patrocinio-teste",
  titulo: "Modo de teste do Patrocínio",
  origem: "http://127.0.0.1:3193",
  paginas: navegacao.map(({ caminho }) => caminho),
  rotaSessao: "/v1/patrocinio-teste/sessao",
  navegacao,
};

export { PainelTesteLocal as PainelPatrocinioTeste };
