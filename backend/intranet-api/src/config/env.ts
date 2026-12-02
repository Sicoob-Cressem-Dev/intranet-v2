import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  PORT: z.coerce.number().int().min(1).max(65535).default(3101),

  FRONTEND_URL: z.url().default("http://localhost:3100"),

  ORACLE_USER: z.string().trim().min(1, {
    error: "ORACLE_USER é obrigatório.",
  }),

  ORACLE_PASSWORD: z.string().min(1, {
    error: "ORACLE_PASSWORD é obrigatório.",
  }),

  ORACLE_CONNECT_STRING: z.string().trim().min(1, {
    error: "ORACLE_CONNECT_STRING é obrigatório.",
  }),

  JWT_SECRET: z.string().min(32, {
    error: "JWT_SECRET deve possuir pelo menos 32 caracteres.",
  }),
});

const resultado = envSchema.safeParse(process.env);

if (!resultado.success) {
  console.error(
    "Configuração de ambiente inválida:",
    z.treeifyError(resultado.error),
  );

  throw new Error(
    "Não foi possível iniciar a API: variáveis de ambiente inválidas.",
  );
}

export const env = resultado.data;
