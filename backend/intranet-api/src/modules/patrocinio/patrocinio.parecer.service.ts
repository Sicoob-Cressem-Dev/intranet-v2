import { AppError } from "../../shared/errors/app-error";
import type { AuthTokenPayload } from "../auth/auth.types";
import { consultarParecerPatrocinio } from "./patrocinio.consulta.repository";
import { publicarNotificacaoPatrocinio } from "./patrocinio.notificacoes.service";
import {
  consultarMovimentacaoPatrocinio,
  devolverPatrocinioNaVersao,
  gravarParecerPatrocinio,
} from "./patrocinio.parecer.repository";
import {
  acoesParecerPatrocinio,
  devolucaoPatrocinioSchema,
  definirParecerPatrocinio,
  fluxoPatrocinio,
  type EntradaParecer,
} from "./patrocinio.parecer.rules";
import {
  registrarHistoricoPatrocinio,
  transacionarPatrocinio,
} from "./patrocinio.repository";
import type { z } from "zod";

const acoesHistorico = {
  encaminhar: "PARECER",
  aprovar: "APROVACAO",
  reprovar: "REPROVACAO",
} as const;

export function autorMovimentacaoPatrocinio(
  usuario: AuthTokenPayload,
  ip: string,
) {
  const autor = {
    login: usuario.sub.trim().toUpperCase(),
    nome: usuario.nome_completo.trim().toUpperCase(),
    ip: ip.slice(0, 64),
  };

  if (!autor.login || Buffer.byteLength(autor.login, "utf8") > 64) {
    throw new AppError(403, "Funcionário da sessão não identificado.");
  }

  return autor;
}

export function conferirVersaoPatrocinio(atual: number, enviada: number) {
  if (atual !== enviada)
    throw new AppError(
      409,
      "A solicitação mudou. Atualize os detalhes e tente novamente.",
    );
}

export async function registrarParecerPatrocinio(
  usuario: AuthTokenPayload,
  id: number,
  entrada: EntradaParecer,
  ip: string,
) {
  const autor = autorMovimentacaoPatrocinio(usuario, ip);

  const { resultado, destino, observacao } = await transacionarPatrocinio(
    autor,
    "/auth/gerenciamento_patrocinio",
    async (conexao) => {
      const { registro, acesso } = await consultarParecerPatrocinio(
        conexao,
        usuario,
        id,
      );

      conferirVersaoPatrocinio(registro.NR_VERSAO, entrada.versao);

      const parecer = definirParecerPatrocinio(
        registro.NM_ANDAMENTO,
        acesso,
        entrada,
      );

      await gravarParecerPatrocinio(conexao, registro, parecer, autor.nome);
      const novo = await consultarMovimentacaoPatrocinio(conexao, id);

      await registrarHistoricoPatrocinio(conexao, {
        id,
        versao: novo.NR_VERSAO,
        acao: parecer.observacao ? "REENVIO" : acoesHistorico[entrada.acao],
        etapa: parecer.etapa,
        destino: parecer.destino,
        anterior: registro.NM_ANDAMENTO,
        andamento: novo.NM_ANDAMENTO,
        observacao: parecer.observacao,
        autor,
        dadosAnteriores: registro,
        dadosNovos: novo,
      });

      return {
        resultado: { id, versao: novo.NR_VERSAO, andamento: novo.NM_ANDAMENTO },
        destino: parecer.destino,
        observacao: parecer.observacao,
      };
    },
  );
  publicarNotificacaoPatrocinio({
    ...resultado,
    tipo: observacao ? "reenvio" : destino ? "parecer" : "finalizacao",
    destino,
    observacao,
  });

  return resultado;
}

export async function registrarDevolucaoPatrocinio(
  usuario: AuthTokenPayload,
  id: number,
  entrada: z.infer<typeof devolucaoPatrocinioSchema>,
  ip: string,
) {
  const autor = autorMovimentacaoPatrocinio(usuario, ip);

  const resultado = await transacionarPatrocinio(
    autor,
    "/auth/gerenciamento_patrocinio",
    async (conexao) => {
      const { registro, acesso } = await consultarParecerPatrocinio(
        conexao,
        usuario,
        id,
      );
      conferirVersaoPatrocinio(registro.NR_VERSAO, entrada.versao);
      const { devolucoes } = acoesParecerPatrocinio(
        registro.NM_ANDAMENTO,
        acesso,
      );
      if (!devolucoes.length)
        throw new AppError(
          403,
          "A solicitação está indisponível para devolução pelo Conselho.",
        );
      if (!devolucoes.includes(entrada.destino))
        throw new AppError(400, "Escolha um destino disponível para correção.");

      const andamento =
        entrada.destino === "SOLICITANTE"
          ? "Correcao Solicitante"
          : fluxoPatrocinio[entrada.destino].andamento.replace(
              "Pendente",
              "Correcao",
            );
      await devolverPatrocinioNaVersao(
        conexao,
        registro,
        entrada.destino,
        andamento,
      );
      const novo = await consultarMovimentacaoPatrocinio(conexao, id);
      await registrarHistoricoPatrocinio(conexao, {
        id,
        versao: novo.NR_VERSAO,
        acao: "DEVOLUCAO",
        etapa: "CONSELHO",
        destino: entrada.destino,
        responsavelDestino:
          entrada.destino === "SOLICITANTE" ? registro.NM_FUNCIONARIO : null,
        motivo: entrada.motivo,
        anterior: registro.NM_ANDAMENTO,
        andamento: novo.NM_ANDAMENTO,
        autor,
        dadosAnteriores: registro,
        dadosNovos: novo,
      });

      return { id, versao: novo.NR_VERSAO, andamento: novo.NM_ANDAMENTO };
    },
  );
  publicarNotificacaoPatrocinio({
    ...resultado,
    tipo: "devolucao",
    destino: entrada.destino,
    observacao: entrada.motivo,
  });

  return resultado;
}
