import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";
import { formatarCpfOuCnpj } from "../../shared/formatar-documento";
import type { apresentarDetalhePatrocinio } from "./patrocinio.consulta.service";

type Detalhe = ReturnType<typeof apresentarDetalhePatrocinio>;

type Campo = [rotulo: string, valor: string | number | null | undefined];

type Secao = { titulo: string; linhas: Campo[][] };

const margem = 28;

const rodape = 43;

const pagina = [595.28, 841.89] as const;

const tituloRelatorio = "ANÁLISE DE PARTICIPAÇÃO DE MARKETING";

const tamanhoTitulo = 11;

const logoInstitucional = resolve(
  __dirname,
  "../../../../../frontend/intranet-web/public/sicoob-cressem-logo.png",
);

let imagemInstitucional: Promise<Buffer | null> | undefined;

const cores = {
  verde: rgb(0, 0.68, 0.62),
  titulo: rgb(0, 0.21, 0.25),
  fundo: rgb(0.95, 0.98, 0.94),
  borda: rgb(0.79, 0.85, 0.76),
  texto: rgb(0.06, 0.09, 0.16),
  discreto: rgb(0.28, 0.33, 0.4),
};

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const rotulosParecer = {
  Gerência: "Parecer da gerência",
  Marketing: "Parecer do marketing",
  Diretoria: "Parecer da diretoria",
  Conselho: "Parecer do conselho",
};

const acoesHistorico: Readonly<Record<string, string>> = {
  CADASTRO: "Cadastro",
  DEVOLUCAO: "Devolução",
  REENVIO: "Correção e reenvio",
  PARECER: "Parecer registrado",
  APROVACAO: "Aprovação",
  REPROVACAO: "Reprovação",
  ENCAMINHAMENTO_AUTOMATICO: "Encaminhamento automático",
};

function dataLocal(valor?: string | null) {
  return valor?.replace(
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2})(?::\d{2})?)?$/,
    (_, ano, mes, dia, hora) => `${dia}/${mes}/${ano}${hora ? " " + hora : ""}`,
  );
}

function dataHoraParecer(valor?: string | null) {
  const partes = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2}:\d{2})$/u.exec(
    valor ?? "",
  );

  return partes && `${partes[3]}/${partes[2]}/${partes[1]} às ${partes[4]}`;
}

function simNao(valor: number | null | undefined) {
  return valor === 1 ? "Sim" : valor === 0 ? "Não" : "";
}

function reais(valor: number | null | undefined) {
  return valor == null ? "" : moeda.format(valor);
}

function montarSecaoPareceres(dados: Detalhe): Secao {
  const pareceres = new Map(
    dados.pareceres.map((parecer) => [parecer.etapa, parecer]),
  );
  const decisoes: Campo[][] = Object.entries(rotulosParecer).flatMap(
    ([etapa, rotulo]): Campo[][] => {
      const parecer = pareceres.get(etapa);
      return [
        [
          [etapa, parecer?.autor],
          [
            "Atualização " + etapa,
            dataHoraParecer(parecer?.data) ??
              (parecer?.texto
                ? "Data não registrada"
                : "Parecer ainda não registrado"),
          ],
        ],
        [[rotulo, parecer?.texto]],
      ];
    },
  );

  return {
    titulo: "PARECERES E APROVAÇÕES",
    linhas: [
      ...decisoes,
      [
        [
          "Decisão final",
          ["aprovado", "reprovado"].includes(dados.status)
            ? dados.andamento
            : null,
        ],
      ],
    ],
  };
}

function montarSecoes(
  dados: Detalhe,
  contaCooperativa: number | null,
): Secao[] {
  const nomesAnexos = new Set(dados.anexos.map(({ tipo }) => tipo));
  const { pagamento, auditorio } = dados;
  const secoes: Secao[] = [
    {
      titulo: "IDENTIFICAÇÃO DA SOLICITAÇÃO",
      linhas: [
        [
          ["Data da solicitação", dataLocal(dados.abertura)],
          ["Status", andamentoLegivel(dados.andamento)],
        ],
        [
          ["Nome fantasia", dados.nomeFantasia],
          ["CPF/CNPJ", formatarCpfOuCnpj(dados.documentoCompleto)],
        ],
        [
          ["Cidade", dados.cidade],
          ["Solicitante interno", dados.funcionario],
        ],
        [
          [
            "Dia(s) e horário(s)",
            dados.agenda
              .map(
                (dia) =>
                  `${dataLocal(dia.data) ?? ""} ${dia.inicio ?? ""} - ${dia.fim ?? ""}`,
              )
              .join(" | "),
          ],
        ],
      ],
    },
    {
      titulo: "RECURSOS E ESTRUTURA",
      linhas: [
        [
          ["Apoio financeiro", simNao(dados.apoioFinanceiro)],
          ["Valor solicitado", reais(dados.valor)],
          ["Insumos", simNao(dados.insumos)],
          ["Valor estimado", reais(dados.estimativaInsumos)],
        ],
        [
          ["Auditório Sede", simNao(dados.auditorioSede)],
          ["Auditório Centro", simNao(dados.auditorioCentro)],
          ["Motorista", simNao(dados.motorista)],
          ["Funcionários", simNao(dados.funcionarios)],
        ],
        [
          ["Ofício", nomesAnexos.has("oficio") ? "Enviado" : ""],
          ["Painel SISBR", nomesAnexos.has("painelSisbr") ? "Enviado" : ""],
          ["Utilidade pública", nomesAnexos.has("declaracao") ? "Enviada" : ""],
          ["Conta na cooperativa", simNao(contaCooperativa)],
        ],
        [
          ["Saldo médio C/C", reais(dados.saldoMedio)],
          ["Rentabilidade da maquininha", reais(dados.rentabilidade)],
          ["Responsável pelo evento", dados.responsavelEvento],
        ],
      ],
    },
  ];

  if (pagamento)
    secoes.push({
      titulo: "DADOS PARA RECEBIMENTO",
      linhas: [
        [
          ["Favorecido", pagamento.favorecido],
          [
            "CPF/CNPJ do favorecido",
            formatarCpfOuCnpj(pagamento.documentoCompleto),
          ],
        ],
        [
          ["Banco", pagamento.banco],
          ["Agência", pagamento.agencia],
          ["Conta", pagamento.conta],
          ["Tipo de conta", pagamento.tipo],
        ],
      ],
    });

  if (auditorio)
    secoes.push({
      titulo: "AUDITÓRIO SEDE",
      linhas: [
        [
          ["Convidados", auditorio.convidados],
          [
            "Microfones",
            auditorio.usaMicrofone === 1
              ? auditorio.microfones
              : simNao(auditorio.usaMicrofone),
          ],
          ["Projeção", auditorio.apresentacao || simNao(auditorio.projetor)],
        ],
        [
          ["Áudio externo", simNao(auditorio.audioExterno)],
          ["Operador", simNao(auditorio.operador)],
          ["Transmissão", auditorio.plataformas || simNao(auditorio.aoVivo)],
        ],
        [
          [
            "Internet dedicada",
            auditorio.justificativa || simNao(auditorio.internet),
          ],
          ["Observações", auditorio.observacoes],
        ],
      ],
    });

  secoes.push({
    titulo: "INFORMAÇÕES DO EVENTO",
    linhas: [
      [["Solicitação", dados.descricao]],
      [["Vínculo", dados.vinculo]],
      [["Produtos/Serviços", dados.servicos]],
      [["Retorno do último evento", dados.retornoAnterior]],
      [["Resumo do evento", dados.resumo]],
      [["Sugestões de participantes", dados.sugestoesParticipantes]],
    ],
  });

  return secoes;
}

export function quebrarTextoPdf(
  texto: string,
  fonte: PDFFont,
  tamanho: number,
  largura: number,
) {
  const linhas: string[] = [];
  for (const paragrafo of texto.split("\n")) {
    let linha = "";
    for (const palavra of paragrafo.trim().split(/\s+/u)) {
      const proposta = linha ? linha + " " + palavra : palavra;
      if (fonte.widthOfTextAtSize(proposta, tamanho) <= largura) {
        linha = proposta;
        continue;
      }

      if (linha) linhas.push(linha);
      linha = "";
      for (const letra of palavra) {
        if (
          linha &&
          fonte.widthOfTextAtSize(linha + letra, tamanho) > largura
        ) {
          linhas.push(linha);
          linha = "";
        }
        linha += letra;
      }
    }
    linhas.push(linha);
  }

  return linhas;
}

export async function carregarLogoPatrocinio(documento: PDFDocument) {
  imagemInstitucional ??= readFile(logoInstitucional).catch(() => null);
  const imagem = await imagemInstitucional;

  return imagem && documento.embedPng(imagem);
}

export function normalizarTextoPdf(fonte: PDFFont) {
  const caracteres = new Set(fonte.getCharacterSet());

  return (valor: Campo[1]) => {
    const texto = String(valor ?? "").trim() || "-";
    return Array.from(texto.normalize("NFC").replace(/\r\n?/gu, "\n"))
      .map((letra) =>
        letra === "\n" || caracteres.has(letra.codePointAt(0) ?? 0)
          ? letra
          : " ",
      )
      .join("");
  };
}

function andamentoLegivel(valor?: string | null) {
  return (valor ?? "")
    .replace(/^Corre[cç][aã]o /iu, "Em correção - ")
    .replace(/Gerencia/giu, "Gerência");
}

function montarHistorico(dados: Detalhe): Secao[] {
  return [...dados.historico].reverse().map((evento) => {
    const anterior = andamentoLegivel(evento.anterior);
    const atual = andamentoLegivel(evento.situacao);
    const linhas: Campo[][] = [
      [["Responsável", evento.autor]],
      [["Movimentação", [anterior, atual].filter(Boolean).join(" -> ")]],
    ];

    if (evento.motivo) linhas.push([["Motivo da devolução", evento.motivo]]);
    if (evento.observacao)
      linhas.push([["Correção / observação", evento.observacao]]);
    if (evento.acao === "DEVOLUCAO") {
      for (const { etapa, texto, autor, data } of evento.pareceresAnteriores) {
        linhas.push([
          [
            "Parecer anterior - " + etapa,
            `${autor || etapa} - ${dataHoraParecer(data) ?? "Data não registrada"}\n${texto}`,
          ],
        ]);
      }
    }

    const acao = acoesHistorico[evento.acao] || evento.acao;
    return {
      titulo: `${acao} - ${dataHoraParecer(evento.data) ?? "Data não registrada"}`,
      linhas,
    };
  });
}

export async function gerarAnalisePatrocinio(
  dados: Detalhe,
  contaCooperativa: number | null,
  numerarPaginas = true,
) {
  const documento = await PDFDocument.create();
  const fonte = await documento.embedFont(StandardFonts.Helvetica);
  const negrito = await documento.embedFont(StandardFonts.HelveticaBold);
  const logo = await carregarLogoPatrocinio(documento);
  const seguro = normalizarTextoPdf(fonte);
  const [largura, altura] = pagina;
  const espaco = largura - 2 * margem;
  const topoAnalise = altura - 56;
  const folhasHistorico = new Set<PDFPage>();
  let folha: PDFPage;
  let y = 0;

  function novaPagina(historico: boolean) {
    folha = documento.addPage([largura, altura]);

    if (historico) {
      folhasHistorico.add(folha);
      folha.drawText(`HISTÓRICO DA SOLICITAÇÃO #${dados.id}`, {
        x: margem,
        y: altura - 38,
        size: tamanhoTitulo,
        font: negrito,
        color: cores.titulo,
      });
      y = altura - 56;
      return;
    }

    if (logo) {
      const tamanho = logo.scale(Math.min(88 / logo.width, 27 / logo.height));
      folha.drawImage(logo, { x: margem, y: altura - 42, ...tamanho });
    } else {
      folha.drawText("SICOOB CRESSEM", {
        x: margem,
        y: altura - 29,
        size: 9,
        font: negrito,
        color: cores.verde,
      });
    }
    folha.drawText(tituloRelatorio, {
      x:
        (largura - negrito.widthOfTextAtSize(tituloRelatorio, tamanhoTitulo)) /
        2,
      y: altura - 31,
      size: tamanhoTitulo,
      font: negrito,
      color: cores.titulo,
    });
    const emissao = `Emitido em ${new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}`;
    folha.drawText(emissao, {
      x: largura - margem - fonte.widthOfTextAtSize(emissao, 7),
      y: altura - 31,
      size: 7,
      font: fonte,
      color: cores.discreto,
    });
    const identificacao = `Solicitação nº ${dados.id}`;
    folha.drawText(identificacao, {
      x: largura - margem - fonte.widthOfTextAtSize(identificacao, 7),
      y: altura - 42,
      size: 7,
      font: fonte,
      color: cores.discreto,
    });
    y = topoAnalise;
  }

  function preparar(secoes: Secao[], tamanho: number, historico = false) {
    const passo = tamanho * 1.15;
    const rotulo = Math.max(4.8, tamanho - 1.3);
    const faixa = tamanho + (historico ? 5 : 4.5);
    const antesDoValor = tamanho + (historico ? 3 : 2);
    const respiro = historico ? 5 : 4.5;

    const alturaLinha = (linhas: number) => antesDoValor + linhas * passo + 2;

    const tabelas = secoes.map(({ titulo, linhas }) => ({
      titulo,
      linhas: linhas.map((linha) => {
        const coluna = espaco / linha.length;
        const celulas = linha.map(([rotulo, valor]) => ({
          rotulo: rotulo.toUpperCase(),
          texto: quebrarTextoPdf(seguro(valor), fonte, tamanho, coluna - 6),
        }));

        return {
          coluna,
          celulas,
          totalLinhas: Math.max(...celulas.map(({ texto }) => texto.length)),
        };
      }),
    }));
    const alturaTotal = tabelas.reduce(
      (soma, tabela) =>
        soma +
        faixa +
        respiro +
        tabela.linhas.reduce(
          (total, linha) => total + alturaLinha(linha.totalLinhas),
          0,
        ),
      0,
    );

    return {
      tabelas,
      tamanho,
      passo,
      rotulo,
      faixa,
      antesDoValor,
      respiro,
      alturaLinha,
      alturaTotal,
    };
  }

  function imprimir(
    {
      tabelas,
      tamanho,
      passo,
      rotulo,
      faixa,
      antesDoValor,
      respiro,
      alturaLinha,
    }: ReturnType<typeof preparar>,
    historico: boolean,
  ) {
    function imprimirFaixa(titulo: string) {
      folha.drawRectangle({
        x: margem,
        y: y - faixa,
        width: espaco,
        height: faixa,
        color: cores.fundo,
        borderColor: cores.borda,
        borderWidth: 0.55,
      });
      folha.drawText(seguro(titulo), {
        x: margem + 4,
        y: y - faixa + 2.5,
        size: tamanho + 0.6,
        font: negrito,
        color: cores.titulo,
      });
      y -= faixa;
    }

    for (const { titulo, linhas } of tabelas) {
      if (y - rodape < faixa + alturaLinha(1)) novaPagina(historico);
      imprimirFaixa(titulo);

      for (const { coluna, celulas, totalLinhas } of linhas) {
        let inicio = 0;
        while (inicio < totalLinhas) {
          const disponivel = Math.floor((y - rodape - alturaLinha(0)) / passo);
          const porPagina = Math.floor(
            (topoAnalise - faixa - rodape - alturaLinha(0)) / passo,
          );
          if (
            disponivel < 1 ||
            (inicio === 0 &&
              disponivel < totalLinhas &&
              totalLinhas <= porPagina)
          ) {
            novaPagina(historico);
            imprimirFaixa(titulo + " - CONTINUAÇÃO");
          }

          const quantidade = Math.min(
            totalLinhas - inicio,
            Math.floor((y - rodape - alturaLinha(0)) / passo),
          );
          const alturaAtual = alturaLinha(quantidade);
          celulas.forEach((celula, indice) => {
            const x = margem + coluna * indice;
            folha.drawRectangle({
              x,
              y: y - alturaAtual,
              width: coluna,
              height: alturaAtual,
              borderWidth: 0.35,
              borderColor: cores.borda,
            });
            folha.drawText(celula.rotulo, {
              x: x + 3,
              y: y - rotulo - 1,
              size: rotulo,
              font: negrito,
              color: cores.discreto,
            });
            celula.texto
              .slice(inicio, inicio + quantidade)
              .forEach((trecho, linha) => {
                folha.drawText(trecho, {
                  x: x + 3,
                  y: y - antesDoValor - tamanho - linha * passo,
                  size: tamanho,
                  font: fonte,
                  color: cores.texto,
                });
              });
          });
          y -= alturaAtual;
          inicio += quantidade;
        }
      }
      y -= respiro;
    }
  }

  const secoes = montarSecoes(dados, contaCooperativa);
  let corpo = preparar(secoes, 9);
  for (const tamanho of [8.5, 8, 7.5]) {
    if (corpo.alturaTotal <= topoAnalise - rodape) break;
    corpo = preparar(secoes, tamanho);
  }
  novaPagina(false);
  imprimir(corpo, false);

  novaPagina(false);
  imprimir(preparar([montarSecaoPareceres(dados)], corpo.tamanho), false);

  const historico = montarHistorico(dados);
  if (historico.length) {
    novaPagina(true);
    imprimir(preparar(historico, corpo.tamanho, true), true);
  }

  const folhas = documento.getPages();
  folhas.forEach((folha, indice) => {
    if (!folhasHistorico.has(folha)) {
      folha.drawLine({
        start: { x: margem, y: 31 },
        end: { x: largura - margem, y: 31 },
        color: cores.verde,
        thickness: 0.7,
      });
    }
    folha.drawText(
      folhasHistorico.has(folha)
        ? `Sicoob Cressem - Histórico da solicitação #${dados.id}`
        : "Sicoob Cressem - Documento gerado pela Intranet",
      { x: margem, y: 19, size: 6, font: fonte, color: cores.discreto },
    );
    if (numerarPaginas) {
      folha.drawText(`${indice + 1}/${folhas.length}`, {
        x: largura - margem - 22,
        y: 19,
        size: 7,
        font: fonte,
        color: cores.discreto,
      });
    }
  });
  documento.setTitle(`Análise de Participação de Marketing #${dados.id}`);

  return documento;
}
