import { limitar } from "../../shared/utils/limitar-bytes";
import { AD_GROUPS } from "../../config/ad-groups";
import type { AuthTokenPayload } from "../auth/auth.types";
import { AppError } from "../../shared/errors/app-error";
import { dashboardRepository } from "./dashboard.repository";

const paginas = [
  { href: "/auth/banco_imagens", grupos: [AD_GROUPS.SUPORTE, AD_GROUPS.MARKETING] },
  { href: "/auth/banco_imagens_administracao", grupos: [AD_GROUPS.SUPORTE, AD_GROUPS.MARKETING] },
  { href: "/auth/ramais", grupos: [AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO] },
  {
    href: "/auth/aniversariantes",
    grupos: [AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO],
  },
  {
    href: "/auth/solicitacao_patrocinio",
    grupos: [AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO],
  },
  {
    href: "/auth/gerenciamento_patrocinio",
    grupos: [AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO],
  },
  {
    href: "/auth/solicitacao_reembolso",
    grupos: [AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO],
  },
  {
    href: "/auth/gerenciamento_reembolso",
    grupos: [AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO],
  },
];

export function paginasPermitidas(user: AuthTokenPayload) {
  return paginas
    .filter((p) => p.grupos.some((g) => user.grupos.includes(g)))
    .map((p) => p.href);
}

export function gravacaoHabilitada() {
  return (
    process.env.ACCESS_LOG_ENABLED === "true" && process.env.NODE_ENV !== "test"
  );
}

export { limitar } from "../../shared/utils/limitar-bytes";

export function identidade(user: AuthTokenPayload) {
  const usuario = user.sub.trim();
  if (!usuario || Buffer.byteLength(usuario, "utf8") > 150) {
    throw new AppError(400, "Identificação de usuário inválida.");
  }
  return {
    usuario,
    nomeCompleto: limitar(user.nome_completo.trim(), 250) || null,
  };
}

export const dashboardService = {
  listarSemana: () => dashboardRepository.listarSemana(),

  async listarPaginas(user: AuthTokenPayload, limit: number) {
    const rows = await dashboardRepository.listarPaginas(
      identidade(user).usuario,
      paginasPermitidas(user),
      limit,
    );
    return rows.map((row) => ({
      href: row.DS_PAGINA,
      quantidadeAcessos: Number(row.QUANTIDADE_ACESSOS),
    }));
  },

  async registrarPagina(user: AuthTokenPayload, pagina: string) {
    if (!paginasPermitidas(user).includes(pagina))
      throw new AppError(403, "Página indisponível ou sem permissão.");
    if (!gravacaoHabilitada()) return false;
    return dashboardRepository.registrarPagina(identidade(user), pagina);
  },
};
