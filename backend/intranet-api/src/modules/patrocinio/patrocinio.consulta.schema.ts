import { z } from "zod";

export const statusPatrocinio = [
  "gerencia",
  "marketing",
  "diretoria",
  "conselho",
  "correcao",
  "aprovado",
  "reprovado",
  "outros",
] as const;

export const tiposAnexoPatrocinio = [
  "oficio",
  "painelSisbr",
  "declaracao",
] as const;

export const consultaPatrocinioSchema = z.object({
  pesquisa: z.string().trim().max(120).default(""),
  status: z.enum(["", ...statusPatrocinio]).default(""),
  page: z.coerce.number<string>().int().min(1).max(100_000).default(1),
  limit: z.enum(["10", "20", "50", "100"]).transform(Number).default(10),
});

export const idPatrocinioSchema = z
  .string()
  .regex(/^[1-9]\d{0,15}$/)
  .transform(Number)
  .pipe(z.number().int().positive());

export const anexoPatrocinioSchema = z.enum(tiposAnexoPatrocinio);

export type ConsultaPatrocinio = z.output<typeof consultaPatrocinioSchema>;

export type StatusPatrocinio = (typeof statusPatrocinio)[number];

export type TipoAnexoPatrocinio = z.output<typeof anexoPatrocinioSchema>;
