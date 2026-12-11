import { z } from "zod";

const text = (max: number) =>
  z
    .string()
    .trim()
    .refine(
      (v) => Buffer.byteLength(v, "utf8") <= max,
      `Limite de ${max} bytes.`,
    );
const id = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
const sn = z.enum(["S", "N"]);
const orientation = z.enum(["HORIZONTAL", "VERTICAL", "QUADRADA"]);
const date = z.union([z.literal(""), z.iso.date()]).optional();

export const idSchema = id;
export const statusSchema = z.object({ stAtivo: sn });
export const destaqueSchema = z.object({ stDestaque: sn });
export const querySchema = z.object({
  busca: text(200).optional(),
  idCategoria: id.optional(),
  orientacao: orientation.optional(),
  status: z.enum(["ATIVOS", "INATIVOS", "TODOS"]).default("ATIVOS"),
  destaque: z.enum(["S", "N", "TODOS"]).default("TODOS"),
  ordenacao: z
    .enum(["RECENTES", "ANTIGAS", "TITULO_ASC", "TITULO_DESC", "MAIS_BAIXADAS"])
    .default("RECENTES"),
  pagina: id.default(1),
  limite: z.coerce.number().int().min(1).max(100).default(12),
});
export const imageSchema = z
  .object({
    titulo: text(200).refine((v) => v.length > 0, "Informe o título."),
    idCategoria: id,
    descricao: text(2000).optional(),
    palavrasChave: text(1000).optional(),
    instrucoesUso: text(2000).optional(),
    stAtivo: sn.default("S"),
    stDestaque: sn.default("N"),
    dtInicio: date,
    dtFim: date,
  })
  .refine(
    (v) => !v.dtInicio || !v.dtFim || v.dtInicio <= v.dtFim,
    "Vigência inválida.",
  );
export type ImageInput = z.infer<typeof imageSchema>;
export type ImageQuery = z.infer<typeof querySchema>;
