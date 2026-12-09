import { z } from "zod";

export function cpfValido(value: string): boolean {
  if (!/^\d{11}$/.test(value) || /^(\d)\1{10}$/.test(value)) return false;

  const digito = (length: number) => {
    const soma = [...value.slice(0, length)].reduce(
      (total, item, index) => total + Number(item) * (length + 1 - index),
      0,
    );
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  return digito(9) === Number(value[9]) && digito(10) === Number(value[10]);
}

export const cpfSchema = z
  .string()
  .transform((v) => v.replace(/\D/g, ""))
  .refine(cpfValido, "CPF inválido.");

const dinheiro = z
  .number()
  .finite()
  .positive()
  .max(Number.MAX_SAFE_INTEGER / 100)
  .refine(
    (n) => Math.round(n * 100) / 100 === n,
    "Use no máximo duas casas decimais.",
  );

const despesaSchema = z
  .object({
    tipo: z.string().trim().min(1).max(100),
    descricao: z.string().trim().min(1).max(400),
    valor: dinheiro.optional(),
    quilometros: dinheiro.optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.tipo === "KMS" && value.quilometros === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["quilometros"],
        message: "Informe a quilometragem.",
      });
    }
    if (value.tipo !== "KMS" && value.valor === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["valor"],
        message: "Informe o valor da despesa.",
      });
    }
  });

const camposSolicitacao = {
  cpfFuncionario: cpfSchema,
  dataIda: z.iso.date(),
  dataVolta: z.iso.date(),
  justificativa: z.string().trim().min(1).max(400),
  cidade: z.string().trim().min(1).max(150),
  contaCorrente: z
    .string()
    .trim()
    .regex(/^\d[\d.\-\s]{0,29}$/, "Conta corrente inválida."),
};

export const reembolsoSchema = z
  .strictObject({
    ...camposSolicitacao,
    despesas: z.array(despesaSchema).min(1).max(20),
  })
  .refine((value) => value.dataVolta >= value.dataIda, {
    path: ["dataVolta"],
    message: "A volta não pode ser anterior à ida.",
  });

const despesaEdicaoSchema = z
  .strictObject({
    id: z.int().positive().optional(),
    dados: despesaSchema.optional(),
    novoComprovante: z.boolean(),
  })
  .refine(
    ({ id, dados, novoComprovante }) =>
      id !== undefined || (dados !== undefined && novoComprovante),
    "Uma nova despesa exige dados e comprovante.",
  );

export const reenvioReembolsoSchema = z
  .strictObject({
    ...camposSolicitacao,
    versao: z.string().regex(/^[a-f0-9]{64}$/),
    despesas: z.array(despesaEdicaoSchema).min(1).max(20),
  })
  .refine((value) => value.dataVolta >= value.dataIda, {
    path: ["dataVolta"],
    message: "A volta não pode ser anterior à ida.",
  })
  .refine(
    ({ despesas }) => {
      const ids = despesas.flatMap(({ id }) => (id === undefined ? [] : [id]));
      return new Set(ids).size === ids.length;
    },
    {
      path: ["despesas"],
      message: "Uma despesa existente só pode ser incluída uma vez.",
    },
  );

export const idSchema = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .refine(Number.isSafeInteger, "Identificador inválido.");

export const limiteParecerReembolso = 4000;

const versaoFluxoSchema = z.string().regex(/^\d{1,20}$/);

export const decisaoReembolsoSchema = z.strictObject({
  acao: z.enum(["aprovar", "devolver", "reprovar"]),
  parecer: z.string().trim().min(1).max(limiteParecerReembolso),
  versao: versaoFluxoSchema,
});

export const conclusaoReembolsoSchema = z.strictObject({
  versao: versaoFluxoSchema,
});

export const limitesConsultaReembolso = {
  page: 1_000_000,
  limit: 100,
} as const;

function paginaConsulta(maximo: number, padrao: number) {
  return z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.int().min(1).max(maximo))
    .default(padrao);
}

export const consultaReembolsoSchema = z.strictObject({
  pesquisa: z.string().trim().max(120).optional(),
  cpf: z
    .string()
    .trim()
    .regex(/^(?:\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})?$/)
    .transform((valor) => valor.replace(/\D/g, ""))
    .optional(),
  cidade: z.string().trim().max(150).optional(),
  status: z.string().trim().max(60).optional(),
  page: paginaConsulta(limitesConsultaReembolso.page, 1),
  limit: paginaConsulta(limitesConsultaReembolso.limit, 10),
});
