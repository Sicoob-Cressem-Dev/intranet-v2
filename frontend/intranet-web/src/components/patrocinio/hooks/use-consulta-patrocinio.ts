import { useEffect, useState } from "react";
import {
  consultarPatrocinios,
  mensagemConsultaPatrocinio,
} from "@/src/services/patrocinio.service";
import type {
  ConsultaPatrocinio,
  PaginaPatrocinio,
  StatusPatrocinio,
} from "@/src/types/patrocinio.types";

type Resultado = { consulta: ConsultaPatrocinio } & (
  { pagina: PaginaPatrocinio } | { erro: string }
);

export function useConsultaPatrocinio() {
  const [pesquisa, setPesquisa] = useState("");
  const [consulta, setConsulta] = useState<ConsultaPatrocinio>({
    pesquisa: "",
    status: "",
    page: 1,
    limit: 10,
  });
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const atual = resultado?.consulta === consulta ? resultado : null;

  useEffect(() => {
    const controller = new AbortController();

    async function carregar() {
      try {
        const pagina = await consultarPatrocinios(consulta, controller.signal);

        if (!controller.signal.aborted) setResultado({ consulta, pagina });
      } catch (erro) {
        if (!controller.signal.aborted) {
          setResultado({
            consulta,
            erro: mensagemConsultaPatrocinio(
              erro,
              "Não foi possível consultar as solicitações.",
            ),
          });
        }
      }
    }

    void carregar();
    return () => controller.abort();
  }, [consulta]);

  return {
    pesquisa,
    setPesquisa,
    consulta,
    pagina: atual && "pagina" in atual ? atual.pagina : null,
    erro: atual && "erro" in atual ? atual.erro : "",
    carregando: !atual,
    atualizar: () => setConsulta((anterior) => ({ ...anterior })),

    pesquisar: () =>
      setConsulta((anterior) => ({
        ...anterior,
        pesquisa: pesquisa.trim(),
        page: 1,
      })),

    filtrar: (status: StatusPatrocinio | "") =>
      setConsulta((anterior) => ({ ...anterior, status, page: 1 })),

    mudarPagina: (page: number) =>
      setConsulta((anterior) => ({ ...anterior, page })),

    mudarLimite: (limit: number) =>
      setConsulta((anterior) => ({ ...anterior, limit, page: 1 })),
  };
}
