import { prepareRamal } from "./ramais.rules";
import { ramaisRepository, type RamaisFiltros } from "./ramais.repository";

function likeValue(value: unknown): string | null {
  const texto = String(value || "")
    .trim()
    .toUpperCase();
  return texto ? `%${texto}%` : null;
}

function textValue(value: unknown): string | null {
  const texto = String(value || "").trim();
  return texto || null;
}

function normalizeSortBy(value: unknown): RamaisFiltros["sortBy"] {
  const texto = String(value || "")
    .trim()
    .toLowerCase();

  if (texto === "ramal") return "ramal";
  if (texto === "departamento") return "departamento";

  return "nome";
}

function normalizeSortOrder(value: unknown): RamaisFiltros["sortOrder"] {
  const texto = String(value || "")
    .trim()
    .toLowerCase();
  return texto === "desc" ? "DESC" : "ASC";
}

export const ramaisService = {
  async listar(params: Record<string, unknown>) {
    const filtros: RamaisFiltros = {
      q: likeValue(params.q),
      nome: likeValue(params.nome),
      ramal: textValue(params.ramal),
      departamento: likeValue(params.departamento),
      login: likeValue(params.login),
      email: likeValue(params.email),
      cidade: likeValue(params.cidade),
      sortBy: normalizeSortBy(params.sortBy),
      sortOrder: normalizeSortOrder(params.sortOrder),
    };

    const rows = await ramaisRepository.listar(filtros);
    return rows.map(prepareRamal).filter((row) => row !== null);
  },
};
