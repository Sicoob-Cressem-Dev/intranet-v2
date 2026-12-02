import type { ICnabTransferencia } from "../../cnab240.types.js";

import {
  gerarSantanderHeaderArquivo,
  type SantanderHeaderArquivoInput,
} from "./santander.header-arquivo.js";

import {
  gerarSantanderHeaderLote,
  type SantanderHeaderLoteInput,
} from "./santander.header-lote.js";

import {
  gerarSantanderSegmentoA,
} from "./santander.segmento-a.js";

import {
  gerarSantanderSegmentoB,
} from "./santander.segmento-b.js";

import {
  gerarSantanderTrailerLote,
} from "./santander.trailer-lote.js";

import {
  gerarSantanderTrailerArquivo,
} from "./santander.trailer-arquivo.js";

import { assert240 } from "./santander.utils.js";

type DadosEmpresaSantander = Omit<
  SantanderHeaderArquivoInput,
  "sequencialArquivo" | "dataGeracao"
> &
  Pick<
    SantanderHeaderLoteInput,
    | "enderecoEmpresa"
    | "numeroEmpresa"
    | "complementoEmpresa"
    | "cidadeEmpresa"
    | "cepEmpresa"
    | "cepComplementoEmpresa"
    | "ufEmpresa"
  >;

export interface SantanderGeneratorInput {
  empresa: DadosEmpresaSantander;
  transferencias: ICnabTransferencia[];
  sequencialArquivo: number;
  dataGeracao: Date;
  dataPagamento: Date;
}

export interface SantanderGeneratorResult {
  conteudo: string;
  quantidadeLotes: number;
  quantidadeRegistros: number;
  quantidadeTransferencias: number;
  valorTotal: number;
}

export function gerarCnab240Santander(
  input: SantanderGeneratorInput
): SantanderGeneratorResult {
  const {
    empresa,
    transferencias,
    sequencialArquivo,
    dataGeracao,
    dataPagamento,
  } = input;

  if (!Array.isArray(transferencias) || transferencias.length === 0) {
    throw new Error(
      "É necessário informar pelo menos uma transferência."
    );
  }

  const linhas: string[] = [];

  // 1. Header do arquivo
  linhas.push(
    gerarSantanderHeaderArquivo({
      ...empresa,
      sequencialArquivo,
      dataGeracao,
    })
  );

  const grupos = [
    {
      tipo: 1 as const,
      formaLancamento: "01" as const,
    },
    {
      tipo: 2 as const,
      formaLancamento: "41" as const,
    },
  ];

  let quantidadeLotes = 0;
  let valorTotalCentavos = 0;

  // 2. Processamento dos lotes
  for (const grupo of grupos) {
    const transferenciasLote = transferencias.filter(
      (transferencia) => transferencia.tipo === grupo.tipo
    );

    if (transferenciasLote.length === 0) {
      continue;
    }

    quantidadeLotes++;

    const numeroLote = quantidadeLotes;

    linhas.push(
      gerarSantanderHeaderLote({
        ...empresa,
        numeroLote,
        formaLancamento: grupo.formaLancamento,
      })
    );

    let sequencialRegistro = 0;
    let valorLoteCentavos = 0;

    // 3. Registros de detalhe
    for (const transferencia of transferenciasLote) {
      if (
        !Number.isFinite(transferencia.valor) ||
        transferencia.valor <= 0
      ) {
        throw new Error(
          "O valor da transferência deve ser maior que zero."
        );
      }

      const centavos = Math.round(transferencia.valor * 100);

      if (
        !Number.isSafeInteger(centavos) ||
        Math.abs(
          transferencia.valor * 100 - centavos
        ) > 0.000001
      ) {
        throw new Error(
          "Valor da transferência inválido."
        );
      }

      valorLoteCentavos += centavos;

      if (!Number.isSafeInteger(valorLoteCentavos)) {
        throw new Error(
          "Valor total do lote excede o limite seguro."
        );
      }

      sequencialRegistro++;

      linhas.push(
        gerarSantanderSegmentoA({
          transferencia,
          sequencialRegistro,
          numeroLote,
          dataPagamento,
        })
      );

      // Transferências tipo 2 possuem Segmentos A e B.
      if (grupo.tipo === 2) {
        sequencialRegistro++;

        linhas.push(
          gerarSantanderSegmentoB({
            transferencia,
            sequencialRegistro,
            numeroLote,
            dataPagamento,
            enderecoEmpresa: empresa.enderecoEmpresa,
            numeroEmpresa: empresa.numeroEmpresa,
            complementoEmpresa: empresa.complementoEmpresa,
            cidadeEmpresa: empresa.cidadeEmpresa,
            cepEmpresa: empresa.cepEmpresa,
            cepComplementoEmpresa: empresa.cepComplementoEmpresa,
            ufEmpresa: empresa.ufEmpresa,
          })
        );
      }
    }

    // 4. Trailer do lote
    linhas.push(
      gerarSantanderTrailerLote({
        numeroLote,
        quantidadeRegistrosDetalhe: sequencialRegistro,
        valorTotal: valorLoteCentavos / 100,
      })
    );

    valorTotalCentavos += valorLoteCentavos;

    if (!Number.isSafeInteger(valorTotalCentavos)) {
      throw new Error(
        "Valor total do arquivo excede o limite seguro."
      );
    }
  }

  // 5. Trailer do arquivo
  const quantidadeRegistros = linhas.length + 1;

  linhas.push(
    gerarSantanderTrailerArquivo({
      quantidadeLotes,
      quantidadeRegistros,
    })
  );

  // 6. Validação estrutural final
  for (let indice = 0; indice < linhas.length; indice++) {
    assert240(
      linhas[indice],
      `Registro ${indice + 1} do CNAB240 Santander`
    );
  }

  return {
    conteudo: linhas.join("\r\n") + "\r\n",
    quantidadeLotes,
    quantidadeRegistros,
    quantidadeTransferencias: transferencias.length,
    valorTotal: valorTotalCentavos / 100,
  };
}
