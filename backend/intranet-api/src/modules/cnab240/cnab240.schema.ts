
import { z } from "zod";

const somenteDigitos = /^\d+$/;

const valorMonetarioSchema = z
  .number()
  .finite()
  .positive("O valor deve ser maior que zero.")
  .refine(
    (valor) => {
      const centavos = valor * 100;

      return (
        Number.isSafeInteger(Math.round(centavos)) &&
        Math.abs(centavos - Math.round(centavos)) < 0.00000001
      );
    },
    "O valor deve possuir no máximo duas casas decimais."
  );

export const cnabTransferenciaSchema = z.object({
  sequencia: z.number().int().positive(),

  cpfCnpj: z
    .string()
    .regex(somenteDigitos, "CPF/CNPJ deve conter apenas números.")
    .refine(
      (valor) => valor.length === 11 || valor.length === 14,
      "CPF/CNPJ deve possuir 11 ou 14 dígitos."
    ),

  banco: z
    .string()
    .regex(/^\d{1,3}$/, "Código do banco inválido."),

  agencia: z
    .string()
    .regex(/^\d{1,5}$/, "Agência inválida."),

  conta: z
    .string()
    .regex(/^\d{1,20}$/, "Conta inválida."),

  dvConta: z
    .string()
    .regex(/^\d?$/, "Dígito da conta inválido."),

  nome: z
    .string()
    .trim()
    .min(1, "Nome do favorecido é obrigatório.")
    .max(100, "Nome do favorecido muito longo."),

  valor: valorMonetarioSchema,

  tipo: z.union([z.literal(1), z.literal(2)]),

  descricao: z.string().max(255),
});

export const cnabExcelParseResultSchema = z
  .object({
    transferencias: z.array(cnabTransferenciaSchema)
      .min(1, "A planilha deve conter ao menos uma transferência.")
      .max(10000, "A planilha excedeu o limite de 10.000 transferências."),

    totalRegistros: z.number().int().nonnegative(),

    valorTotal: valorMonetarioSchema,
  })
  .superRefine((dados, ctx) => {
    if (dados.totalRegistros !== dados.transferencias.length) {
      ctx.addIssue({
        code: "custom",
        path: ["totalRegistros"],
        message: "A quantidade de registros não corresponde às transferências.",
      });
    }

    const somaCentavos = dados.transferencias.reduce(
      (total, transferencia) =>
        total + Math.round(transferencia.valor * 100),
      0
    );

    if (
      Math.round(dados.valorTotal * 100) !== somaCentavos
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["valorTotal"],
        message: "O valor total não corresponde à soma das transferências.",
      });
    }
  });

export type CnabTransferenciaValidada = z.infer<
  typeof cnabTransferenciaSchema
>;

export type CnabExcelValidado = z.infer<
  typeof cnabExcelParseResultSchema
>;
