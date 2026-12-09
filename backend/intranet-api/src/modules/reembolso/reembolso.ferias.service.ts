import { env } from "../../config/env";
import { definirEncaminhamentoPorFerias } from "./reembolso.decisao.service";
import { publicarNotificacaoReembolso } from "./reembolso.notificacoes.service";
import { reembolsoRepository } from "./reembolso.repository";

const relogio = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export async function encaminharPendenciasPorFerias() {
  let cursor = 0;
  while (true) {
    const ids = await reembolsoRepository.consultar((ctx) =>
      ctx.listarPendentesEmFerias(cursor),
    );
    if (!ids.length) return;

    for (const id of ids) {
      try {
        const encaminhamento = await reembolsoRepository.transacionar(
          async (ctx) => {
            const atual = await ctx.consultarDecisao(
              id,
              { tipo: "geral" },
              true,
            );
            if (!atual?.status) return null;

            const proxima = await definirEncaminhamentoPorFerias(ctx, atual);
            if (
              !proxima ||
              !(await ctx.atualizarEtapaPorFerias(
                id,
                atual.status,
                proxima.status,
              ))
            )
              return null;
            return proxima;
          },
        );
        if (encaminhamento)
          publicarNotificacaoReembolso({
            tipo: "ferias",
            id,
            ...encaminhamento,
          });
      } catch {
        console.error(
          `[Reembolso] Falha no encaminhamento de férias (#${id}).`,
        );
      }
      cursor = id;
    }
  }
}

export function iniciarEncaminhamentoPorFerias() {
  let emAndamento: Promise<void> | null = null;
  let diaExecutado = "";

  function verificarHorario() {
    if (emAndamento) return;

    const partes = Object.fromEntries(
      relogio.formatToParts(new Date()).map(({ type, value }) => [type, value]),
    );
    const dia = `${partes.year}-${partes.month}-${partes.day}`;
    const hora = `${partes.hour}:${partes.minute}`;
    if (hora < "06:10" || dia === diaExecutado) return;

    diaExecutado = dia;
    emAndamento = encaminharPendenciasPorFerias()
      .catch(() => {
        console.error(
          "[Reembolso] Falha na rotina de encaminhamento por férias.",
        );
      })
      .finally(() => {
        emAndamento = null;
      });
  }

  const timer = env.REEMBOLSO_FERIAS_ATIVO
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
