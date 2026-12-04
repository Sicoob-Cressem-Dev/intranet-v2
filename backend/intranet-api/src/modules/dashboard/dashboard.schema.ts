import { z } from "zod";

export const dashboardQuerySchema = z.object({
  limit: z
    .string()
    .regex(/^(?:[1-9]|1[0-2])$/)
    .transform(Number)
    .optional(),
});

export const paginaSchema = z.object({
  pagina: z
    .string()
    .trim()
    .max(500)
    .regex(/^\/auth(?:\/[a-zA-Z0-9_-]+)*$/),
});
