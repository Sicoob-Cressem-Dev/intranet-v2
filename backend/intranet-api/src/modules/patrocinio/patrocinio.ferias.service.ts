import { env } from "../../config/env";
import { publicarNotificacaoPatrocinio } from "./patrocinio.notificacoes.service";
import {
  consultarPendenciaFeriasPatrocinio,
  listarPendenciasFeriasPatrocinio,
} from "./patrocinio.consulta.repository";
import {
  consultarMovimentacaoPatrocinio,
  encaminharPatrocinioPorFerias,
} from "./patrocinio.parecer.repository";
import {
  registrarHistoricoPatrocinio,
  transacionarPatrocinio,
} from "./patrocinio.repository";

const autor = {
  login: "CRON_PATROCINIO_FERIAS",
  nome: "Encaminhamento automático de participação por férias",
  ip: "",
};

const relogio = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export async function encaminharPatrociniosDeGerentesEmFerias() {
  let cursor = 0;
  while (true) {
    const ids = await listarPendenciasFeriasPatrocinio(cursor);
    if (!ids.length) return;

    for (const id of ids) {
      cursor = id;

      try {
        const aviso = await transacionarPatrocinio(
          autor,
          "/auth/gerenciamento_patrocinio",
          async (conexao) => {
            const pendencia = await consultarPendenciaFeriasPatrocinio(
              conexao,
              id,
            );
            if (!pendencia) return;

            const { gerente, inicio, fim, ...atual } = pendencia;
            if (!(await encaminharPatrocinioPorFerias(conexao, atual))) return;

            const novo = await consultarMovimentacaoPatrocinio(conexao, id);
            const observacao = `Gerência dispensada: ${gerente} está de férias de ${inicio} a ${fim}.`;
            await registrarHistoricoPatrocinio(conexao, {
              id,
              versao: novo.NR_VERSAO,
              acao: "ENCAMINHAMENTO_AUTOMATICO",
              etapa: "SISTEMA",
              destino: "MARKETING",
              anterior: atual.NM_ANDAMENTO,
              andamento: novo.NM_ANDAMENTO,
              autor,
              dadosAnteriores: atual,
              dadosNovos: novo,
              observacao,
            });

            return { id, andamento: novo.NM_ANDAMENTO, observacao };
          },
        );
        if (aviso)
          publicarNotificacaoPatrocinio({
            ...aviso,
            tipo: "ferias",
            destino: "MARKETING",
          });
      } catch {
        console.error(
          `[Patrocínio] Falha no encaminhamento de férias (#${id}).`,
        );
      }
    }
  }
}

export function iniciarEncaminhamentoFeriasPatrocinio() {
  let emAndamento: Promise<void> | undefined;
  let diaExecutado = "";

  function verificarHorario() {
    const [dia, hora] = relogio.format(new Date()).split(" ");
    if (emAndamento || hora < "06:10" || dia === diaExecutado) return;

    diaExecutado = dia;
    emAndamento = encaminharPatrociniosDeGerentesEmFerias()
      .catch(() =>
        console.error(
          "[Patrocínio] Falha na rotina de encaminhamento por férias.",
        ),
      )
      .finally(() => {
        emAndamento = undefined;
      });
  }

  const timer = env.PATROCINIO_FERIAS_ATIVO
    ? setInterval(verificarHorario, 60_000)
    : null;
  if (timer) {
    timer.unref();
    verificarHorario();
  }

  return async () => {
    if (timer) clearInterval(timer);
    await emAndamento;
  };
}
