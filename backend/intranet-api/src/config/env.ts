import "dotenv/config";
import { z } from "zod";

const flag = z
  .stringbool({
    truthy: ["1", "true", "yes", "sim"],
    falsy: ["0", "false", "no", "nao", "não", ""],
  })
  .default(false);

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  PORT: z.coerce.number().int().min(1).max(65535).default(3101),

  FRONTEND_URL: z.url().default("http://localhost:3100"),

  REEMBOLSO_NOTIFICACOES_ATIVAS: flag,
  REEMBOLSO_FERIAS_ATIVO: flag,
  REEMBOLSO_FINANCEIRO_EMAIL: z.string().trim().optional(),
  FINANCEIRO_EMAIL: z.string().trim().optional(),
  REEMBOLSO_DEBUG_EMAIL: z.string().trim().optional(),
  EMAIL_MODO_TESTE: flag,
  EMAIL_DESTINO_TESTE: z.string().trim().optional(),
  TENANTID: z.string().trim().optional(),
  CLIENTID: z.string().trim().optional(),
  CLIENTSECRET: z.string().optional(),
  DEPARTAMENTBOX: z.string().trim().optional(),

  SMB_SERVER: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_.-]+$/)
    .optional(),
  SMB_SHARE: z
    .string()
    .trim()
    .regex(/^[^<>:"/\\|?*]+(?<!\.)$/)
    .optional(),
  SMB_DOMAIN: z.string().trim().optional(),
  SMB_USER: z.string().trim().min(1).optional(),
  SMB_PASSWORD: z.string().min(1).optional(),

  REEMBOLSO_COMPROVANTES_PATH: z.string().trim().min(1).optional(),
  REEMBOLSO_COMPROVANTES_LEGADO_PATH: z.string().trim().optional(),
  REEMBOLSO_COMPROVANTES_LEGADO_ORIGEM: z.string().trim().optional(),

  PATROCINIO_FERIAS_ATIVO: flag,
  PATROCINIO_NOTIFICACOES_ATIVAS: flag,
  EMAIL_DESTINOS_MARKETING_PATROCINIO: z.string().trim().optional(),
  EMAIL_DESTINO_CONSELHO_PATROCINIO: z.string().trim().optional(),
  EMAIL_DESTINOS_AUDITORIO_PATROCINIO: z.string().trim().optional(),
  EMAIL_DESTINO_DIRETOR_OPERACIONAL: z.string().trim().optional(),
  PARTICIPACAO_DEBUG_EMAIL: z.string().trim().optional(),

  PATROCINIO_CONSELHO_LOGINS: z
    .string()
    .default("")
    .transform((valor) =>
      valor
        .split(",")
        .map((login) => login.trim().toUpperCase())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().max(128)).max(100)),

  PATROCINIO_MARKETING_CHEFIA_EXCLUIR_IDS: z
    .string()
    .default("")
    .transform((valor) =>
      valor
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().regex(/^[1-9]\d{0,18}$/)).max(100)),

  REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS: z
    .string()
    .default("")
    .transform((valor) => [
      ...new Set(
        valor
          .split(",")
          .map((login) => login.trim().toUpperCase())
          .filter(Boolean),
      ),
    ])
    .pipe(z.array(z.string().max(128)).max(100)),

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
