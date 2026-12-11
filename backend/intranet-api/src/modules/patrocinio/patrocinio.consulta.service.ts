import type { AuthTokenPayload } from "../auth/auth.types";
import {
  consultarDetalhePatrocinio,
  consultarReferenciaPatrocinio,
} from "./patrocinio.consulta.repository";
import {
  tiposAnexoPatrocinio,
  type TipoAnexoPatrocinio,
} from "./patrocinio.consulta.schema";
import {
  localizarAnexoPatrocinio,
  nomeAnexoPatrocinio,
} from "./patrocinio.storage";

export async function detalharPatrocinio(
  usuario: AuthTokenPayload,
  id: number,
) {
  return apresentarDetalhePatrocinio(
    await consultarDetalhePatrocinio(usuario, id),
  );
}

export function apresentarDetalhePatrocinio({
  detalhe,
  agenda,
  pagamento,
  auditorio,
  historico,
}: Awaited<ReturnType<typeof consultarDetalhePatrocinio>>) {
  const {
    oficio,
    painelSisbr,
    declaracao,
    visaoNegocio,
    autorGerencia,
    parecerGerencia,
    dataGerencia,
    autorMarketing,
    parecerMarketing,
    dataMarketing,
    autorDiretoria,
    parecerDiretoria,
    dataDiretoria,
    autorConselho,
    parecerConselho,
    dataConselho,
    saldoMedio,
    rentabilidade,
    contaCooperativa: _contaCooperativa,
    ...dados
  } = detalhe;
  const referencias = { oficio, painelSisbr, declaracao };
  const anexos = tiposAnexoPatrocinio.flatMap((tipo) => {
    const referencia = referencias[tipo]?.trim();

    return referencia ? [{ tipo, nome: nomeAnexoPatrocinio(referencia) }] : [];
  });
  const pareceres = [
    {
      etapa: "Gerência",
      autor: autorGerencia,
      texto: parecerGerencia,
      data: dataGerencia,
    },
    {
      etapa: "Marketing",
      autor: autorMarketing,
      texto: parecerMarketing,
      data: dataMarketing,
    },
    {
      etapa: "Diretoria",
      autor: autorDiretoria,
      texto: parecerDiretoria,
      data: dataDiretoria,
    },
    {
      etapa: "Conselho",
      autor: autorConselho,
      texto: parecerConselho,
      data: dataConselho,
    },
  ].filter(({ autor, texto, data }) => autor || texto || data);

  return {
    ...dados,
    motivoCorrecao: dados.acoes.emCorrecao
      ? (historico.find(({ acao }) => acao === "DEVOLUCAO")?.motivo ?? null)
      : null,
    saldoMedio: visaoNegocio === 1 ? saldoMedio : null,
    rentabilidade: visaoNegocio === 1 ? rentabilidade : null,
    agenda,
    pagamento: pagamento && {
      favorecido: pagamento.favorecido,
      documentoFinal: pagamento.documentoFinal,
      documentoCompleto: pagamento.documentoCompleto,
      banco: pagamento.banco,
      agencia: pagamento.agencia,
      conta: pagamento.conta,
      tipo: pagamento.tipo,
    },
    auditorio,
    historico: historico.map(
      ({
        anteriorGerencia,
        anteriorMarketing,
        anteriorDiretoria,
        anteriorConselho,
        autorAnteriorGerencia,
        autorAnteriorMarketing,
        autorAnteriorDiretoria,
        autorAnteriorConselho,
        dataAnteriorGerencia,
        dataAnteriorMarketing,
        dataAnteriorDiretoria,
        dataAnteriorConselho,
        ...evento
      }) => ({
        ...evento,
        pareceresAnteriores: [
          {
            etapa: "Gerência",
            texto: anteriorGerencia,
            autor: autorAnteriorGerencia,
            data: dataAnteriorGerencia,
          },
          {
            etapa: "Marketing",
            texto: anteriorMarketing,
            autor: autorAnteriorMarketing,
            data: dataAnteriorMarketing,
          },
          {
            etapa: "Diretoria",
            texto: anteriorDiretoria,
            autor: autorAnteriorDiretoria,
            data: dataAnteriorDiretoria,
          },
          {
            etapa: "Conselho",
            texto: anteriorConselho,
            autor: autorAnteriorConselho,
            data: dataAnteriorConselho,
          },
        ].flatMap(({ etapa, texto, autor, data }) =>
          texto
            ? [{ etapa, texto, ...(autor && { autor }), ...(data && { data }) }]
            : [],
        ),
      }),
    ),
    anexos,
    pareceres,
  };
}

export async function baixarAnexoPatrocinio(
  usuario: AuthTokenPayload,
  id: number,
  tipo: TipoAnexoPatrocinio,
) {
  const referencia = await consultarReferenciaPatrocinio(usuario, id, tipo);
  const arquivo = await localizarAnexoPatrocinio(referencia);

  return {
    arquivo,
    nome: referencia ? nomeAnexoPatrocinio(referencia) : "anexo.pdf",
  };
}
