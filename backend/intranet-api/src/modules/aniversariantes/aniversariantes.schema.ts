import { z } from "zod";

export const aniversariantesQuerySchema = z.object({
  mes: z
    .string()
    .regex(/^(0?[1-9]|1[0-2])$/, {
      message: "Informe um mês entre 1 e 12.",
    })
    .transform(Number),
});

export type AniversariantesQuery = z.infer<typeof aniversariantesQuerySchema>;
