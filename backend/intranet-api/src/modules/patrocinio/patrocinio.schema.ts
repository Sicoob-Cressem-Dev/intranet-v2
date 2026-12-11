import { z } from "zod";

function texto(rotulo: string, limite: number) {
  return z
    .string({ error: "Preencha " + rotulo + "." })
    .trim()
    .min(1, "Preencha " + rotulo + ".")
    .transform((valor) => valor.toUpperCase())
    .refine((valor) => Buffer.byteLength(valor, "utf8") <= limite, {
      message: "Limite de tamanho excedido para " + rotulo + ".",
    });
}

const documento = z
  .string({ error: "Preencha o CPF/CNPJ." })
  .transform((valor) => valor.toUpperCase().replace(/[.\-/\s]/g, ""))
  .refine((valor) => /^(?:\d{11}|[0-9A-Z]{14})$/.test(valor), {
    message: "Informe um CPF de 11 dígitos ou um CNPJ de 14 caracteres.",
  });

const resposta = z
  .enum(["0", "1"], { error: "Selecione Sim ou Não." })
  .transform((valor) => valor === "1");

const selecionado = z
  .literal("on")
  .optional()
  .transform((valor) => valor === "on");

const moeda = z
  .string()
  .trim()
  .regex(
    /^(?:R\$\s*)?(?:\d{1,18}|\d{1,3}(?:\.\d{3}){1,5}),\d{2}$/,
    "Informe o valor em reais e centavos.",
  )
  .transform((valor) => valor.replace(/[^\d,]/g, "").replace(",", "."));

const quantidade = z
  .string()
  .regex(/^\d{1,15}$/, "Informe uma quantidade inteira.")
  .transform(Number)
  .refine((valor) => valor > 0, "Informe uma quantidade maior que zero.");

const horario = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, "Informe o horário do evento.");

const campos = z.object({
  registroInformal: selecionado,
  relatoInformal: z
    .string()
    .trim()
    .refine(
      (valor) => Buffer.byteLength(valor, "utf8") <= 300,
      "O relato informal deve ter até 300 bytes.",
    )
    .optional(),
  nomeFantasia: texto("o nome fantasia", 130),
  documento,
  cidade: texto("a cidade", 50),
  descricaoSolicitacao: texto("a descrição da solicitação", 450),
  resumoEvento: texto("o resumo do evento", 2200),
  dias: z
    .array(
      z.object({
        data: z.iso.date({ error: "Informe uma data válida para o evento." }),
        inicio: horario,
        fim: horario,
      }),
    )
    .min(1, "Adicione ao menos um dia do evento."),
  semFinsLucrativos: resposta,
  eventoAnterior: resposta,
  retornoUltimoEvento: texto("o retorno do último evento", 450).optional(),
  apoioFinanceiro: resposta,
  valorSolicitado: moeda.optional(),
  precisaInsumos: resposta,
  estimativaInsumos: moeda.optional(),
  precisaMotorista: resposta,
  precisaFuncionarios: resposta,
  precisaAuditorio: resposta,
  auditorioCentro: selecionado,
  auditorioSede: selecionado,
  estimativaConvidados: quantidade.optional(),
  usaMicrofone: resposta.optional(),
  quantidadeMicrofones: quantidade.optional(),
  usaProjetor: resposta.optional(),
  tipoApresentacao: z
    .enum(["POSSUI NOTEBOOK PROPRIO", "PRECISA DE NOTEBOOK DO TI"])
    .optional(),
  usaAudioExterno: resposta.optional(),
  temOperador: resposta.optional(),
  transmiteAoVivo: resposta.optional(),
  plataformas: z
    .array(z.enum(["YouTube", "Zoom", "Teams"]))
    .max(3)
    .default([]),
  usaInternetDedicada: resposta.optional(),
  justificativaInternet: texto(
    "a justificativa da internet dedicada",
    100,
  ).optional(),
  observacoesAuditorio: texto("as observações do auditório", 300).optional(),
  contaCooperativa: z
    .enum(["0", "1"], { error: "Informe se possui conta na cooperativa." })
    .transform((valor) => valor === "1"),
  vinculo: texto("o vínculo com a cooperativa", 250),
  servicos: texto("os produtos e serviços utilizados", 250).optional(),
  saldoMedio: moeda.optional(),
  rentabilidadeMaquininha: moeda.optional(),
  contaCorrenteRecebimento: texto(
    "a conta corrente para recebimento",
    30,
  ).optional(),
  nomeFavorecido: texto(
    "o nome ou a razão social do favorecido",
    255,
  ).optional(),
  documentoFavorecido: documento.optional(),
  banco: texto("o banco para recebimento", 120).optional(),
  agencia: texto("a agência para recebimento", 20).optional(),
  conta: texto("a conta para recebimento", 30).optional(),
  tipoConta: z
    .enum(["CORRENTE", "POUPANCA"], { error: "Selecione o tipo de conta." })
    .optional(),
});

export const cadastroPatrocinioSchema = campos.superRefine((dados, ctx) => {
  if (dados.relatoInformal && !dados.registroInformal) {
    ctx.addIssue({
      code: "custom",
      path: ["relatoInformal"],
      message: "Marque o registro informal para informar o relato.",
    });
  }

  function exigir(campo: keyof typeof dados, rotulo: string) {
    if (dados[campo] === undefined) {
      ctx.addIssue({
        code: "custom",
        path: [campo],
        message: "Informe " + rotulo + ".",
      });
    }
  }

  if (dados.eventoAnterior)
    exigir("retornoUltimoEvento", "o retorno do último evento");
  if (dados.precisaInsumos)
    exigir("estimativaInsumos", "a estimativa de valor dos insumos");

  if (dados.contaCooperativa) {
    exigir("servicos", "os produtos e serviços utilizados");
    exigir("saldoMedio", "o saldo médio da conta corrente");
    exigir("rentabilidadeMaquininha", "a rentabilidade da maquininha");
  }

  if (dados.apoioFinanceiro) {
    exigir("valorSolicitado", "o valor solicitado");

    if (dados.contaCooperativa) {
      exigir("contaCorrenteRecebimento", "a conta corrente para recebimento");
    } else {
      exigir("nomeFavorecido", "o nome ou a razão social do favorecido");
      exigir("documentoFavorecido", "o CPF/CNPJ do favorecido");
      exigir("banco", "o banco para recebimento");
      exigir("agencia", "a agência para recebimento");
      exigir("conta", "a conta para recebimento");
      exigir("tipoConta", "o tipo de conta");
    }
  }

  if (
    dados.precisaAuditorio &&
    !dados.auditorioCentro &&
    !dados.auditorioSede
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["precisaAuditorio"],
      message: "Selecione o local do auditório.",
    });
  }

  if (dados.precisaAuditorio && dados.auditorioSede) {
    exigir("estimativaConvidados", "a estimativa de convidados");
    exigir("usaMicrofone", "se haverá uso de microfone");
    exigir("usaProjetor", "se haverá projeção");
    exigir("usaAudioExterno", "se haverá áudio externo");
    exigir("temOperador", "se há operador de som ou apresentação");
    exigir("transmiteAoVivo", "se haverá transmissão ao vivo");
    exigir("usaInternetDedicada", "se é necessária internet dedicada");
    exigir("observacoesAuditorio", "as observações do auditório");

    if (dados.usaMicrofone)
      exigir("quantidadeMicrofones", "a quantidade de microfones");
    if (dados.usaProjetor)
      exigir("tipoApresentacao", "como será feita a apresentação");
    if (dados.usaInternetDedicada)
      exigir("justificativaInternet", "a justificativa da internet dedicada");

    if (dados.transmiteAoVivo && !dados.plataformas.length) {
      ctx.addIssue({
        code: "custom",
        path: ["plataformas"],
        message: "Selecione a plataforma da transmissão ao vivo.",
      });
    }
  }
});

export type CadastroPatrocinio = z.output<typeof cadastroPatrocinioSchema>;

export const correcaoPatrocinioSchema = z.strictObject({
  versao: z.number().int().positive(),
  observacao: z
    .string()
    .trim()
    .min(1, "Informe o que foi corrigido.")
    .refine(
      (valor) => Buffer.byteLength(valor, "utf8") <= 1000,
      "A descrição da correção deve ter até 1000 bytes.",
    ),
  dados: cadastroPatrocinioSchema.refine(
    (dados) => !dados.registroInformal,
    "O tipo de cadastro deve ser preservado na correção.",
  ),
});

export type CorrecaoPatrocinio = z.output<typeof correcaoPatrocinioSchema>;
