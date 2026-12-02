import { z } from "zod";

export const ramaisQuerySchema = z.object({
  q: z.string().optional(),
  nome: z.string().optional(),
  ramal: z.string().optional(),
  departamento: z.string().optional(),
  login: z.string().optional(),
  email: z.string().optional(),
  cidade: z.string().optional(),

  sortBy: z
    .enum(["nome", "ramal", "departamento"])
    .default("nome"),

  sortOrder: z
    .enum(["asc", "desc"])
    .default("asc"),
});

export type RamaisQuery = z.infer<typeof ramaisQuerySchema>;