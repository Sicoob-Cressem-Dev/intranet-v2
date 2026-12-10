import { AD_GROUPS } from "../../config/ad-groups";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";
import type { AuthTokenPayload } from "../auth/auth.types";
import type { ReembolsoContexto } from "./reembolso.repository";
import type {
  EscopoConsultaReembolso,
  VinculoReembolso,
} from "./reembolso.types";

export function loginAutenticado(user: AuthTokenPayload) {
  const login = user.sub.trim().toUpperCase();
  if (!login) throw new AppError(401, "Usuário não autenticado.");
  return login;
}

export async function obterVinculo(
  ctx: ReembolsoContexto,
  login: string,
): Promise<VinculoReembolso> {
  const funcionario = await ctx.buscarFuncionarioPorLogin(login);
  const secretaria = env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS;
  const cpf = String(funcionario?.NR_CPF ?? "").replace(/\D/g, "");
  return {
    tipo: "vinculado",
    login,
    idFuncionario: funcionario?.ID_FUNCIONARIO ?? null,
    cpfFuncionario: cpf.length === 11 ? cpf : null,
    nomeLegado: funcionario?.NM_FUNCIONARIO?.trim().toUpperCase() || null,
    loginsSecretaria: secretaria.includes(login) ? secretaria : [],
  };
}

export async function obterEscopo(
  ctx: ReembolsoContexto,
  user: AuthTokenPayload,
): Promise<EscopoConsultaReembolso> {
  const login = loginAutenticado(user);
  return user.grupos.includes(AD_GROUPS.FINANCEIRO) ||
    user.grupos.includes(AD_GROUPS.SUPORTE)
    ? { tipo: "geral" }
    : obterVinculo(ctx, login);
}
