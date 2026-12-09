import { useEffect, useState } from "react";
import { consultarReembolsos } from "@/src/services/reembolso.service";
import type {
  ConsultaReembolso,
  PaginaReembolso,
} from "@/src/types/reembolso.types";
import {
  chaveStatus,
  statusReembolso,
} from "../gerenciamento-reembolso.columns";
import { mensagemReembolso } from "../reembolso.utils";

function termoDaPesquisa(valor: string) {
  const termo = valor.trim();
  if (/^\d[\d.\s-]*$/.test(termo)) return termo.replace(/\D/g, "");

  const termoStatus = chaveStatus(termo)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/g, " ")
    .replace(/^PENDENTE D[AO]\b\s*/, "PENDENTE ")
    .trim();
  return termoStatus &&
    statusReembolso.some(({ value }) =>
      chaveStatus(value).includes(termoStatus),
    )
    ? termoStatus
    : termo;
}

type ResultadoConsulta = { consulta: ConsultaReembolso } & (
  { pagina: PaginaReembolso } | { erro: string }
);

export function useConsultaReembolso() {
  const [pesquisa, setPesquisa] = useState("");
  const [consulta, setConsulta] = useState<ConsultaReembolso>({
    pesquisa: "",
    status: "",
    page: 1,
    limit: 10,
  });
  const [resultado, setResultado] = useState<ResultadoConsulta | null>(null);
  const atual = resultado?.consulta === consulta ? resultado : null;

  useEffect(() => {
    const controller = new AbortController();

    async function carregar() {
      try {
        const pagina = await consultarReembolsos(consulta, controller.signal);
        if (controller.signal.aborted) return;

        if (consulta.page > pagina.totalPages) {
          setConsulta((anterior) =>
            anterior === consulta
              ? { ...anterior, page: pagina.totalPages }
              : anterior,
          );
          return;
        }

        setResultado({ consulta, pagina });
      } catch (error) {
        if (!controller.signal.aborted) {
          setResultado({ consulta, erro: mensagemReembolso(error) });
        }
      }
    }

    void carregar();
    return () => controller.abort();
  }, [consulta]);

  function pesquisar() {
    setConsulta((anterior) => ({
      ...anterior,
      pesquisa: termoDaPesquisa(pesquisa),
      page: 1,
    }));
  }

  function filtrarPorStatus(status: string) {
    setConsulta((anterior) => ({ ...anterior, status, page: 1 }));
  }

  return {
    pesquisa,
    setPesquisa,
    statusAplicado: consulta.status,
    carregando: atual === null,
    pagina: atual && "pagina" in atual ? atual.pagina : null,
    erro: atual && "erro" in atual ? atual.erro : null,
    pesquisar,
    filtrarPorStatus,
    alterarPagina: (page: number) =>
      setConsulta((anterior) => ({ ...anterior, page })),

    alterarLimite: (limit: number) =>
      setConsulta((anterior) => ({ ...anterior, limit, page: 1 })),

    atualizar: () => setConsulta((anterior) => ({ ...anterior })),
  };
}
