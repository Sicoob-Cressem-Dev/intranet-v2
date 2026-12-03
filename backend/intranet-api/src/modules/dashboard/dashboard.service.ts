import { AD_GROUPS } from "../../config/ad-groups";
import type { AuthTokenPayload } from "../auth/auth.types";
import { AppError } from "../../shared/errors/app-error";
import { dashboardRepository } from "./dashboard.repository";

// Somente páginas efetivamente entregues na V2. Expandir junto com cada módulo.
const paginas = [{ href: "/auth/ramais", grupos: [AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO] }];
export function paginasPermitidas(user: AuthTokenPayload) {
  return paginas.filter(p => p.grupos.some(g => user.grupos.includes(g))).map(p => p.href);
}
export function gravacaoHabilitada() {
  return process.env.ACCESS_LOG_ENABLED === "true" && process.env.NODE_ENV !== "test";
}
// Limite conservador em bytes UTF-8, sem cortar caracteres Unicode.
export function limitar(value: string, max: number): string {
  let result = "";
  let bytes = 0;
  for (const char of value) {
    bytes += Buffer.byteLength(char, "utf8");
    if (bytes > max) break;
    result += char;
  }
  return result;
}
export function identidade(user: AuthTokenPayload) {
  const usuario = user.sub.trim();
  if (!usuario || Buffer.byteLength(usuario, "utf8") > 150) {
    throw new AppError(400, "Identificação de usuário inválida.");
  }
  return { usuario, nomeCompleto: limitar(user.nome_completo.trim(), 250) || null };
}
export const dashboardService = {
  listarSemana: () => dashboardRepository.listarSemana(),
  async listarPaginas(user: AuthTokenPayload, limit: number) {
    const rows = await dashboardRepository.listarPaginas(identidade(user).usuario, paginasPermitidas(user), limit);
    return rows.map(row => ({ href: row.DS_PAGINA, quantidadeAcessos: Number(row.QUANTIDADE_ACESSOS) }));
  },
  async registrarPagina(user: AuthTokenPayload, pagina: string) {
    if (!paginasPermitidas(user).includes(pagina)) throw new AppError(403, "Página indisponível ou sem permissão.");
    if (!gravacaoHabilitada()) return false;
    return dashboardRepository.registrarPagina(identidade(user), pagina);
  },
};
