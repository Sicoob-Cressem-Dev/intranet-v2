import {
  aniversariantesRepository,
  type AniversarianteRow,
} from "./aniversariantes.repository";

function normalizarAniversariante(row: AniversarianteRow) {
  return {
    NOME: String(row.NOME ?? "").trim(),
    SETOR: String(row.SETOR ?? "").trim(),
    RAMAL: String(row.RAMAL ?? "").trim(),
  };
}

export const aniversariantesService = {
  async listarHoje() {
    const rows = await aniversariantesRepository.listarHoje();
    const data = rows.map(normalizarAniversariante);
    return { total: data.length, data };
  },

  async listarPorMes(mes: number) {
    const rows = await aniversariantesRepository.listarPorMes(mes);
    const data = rows.map((row) => ({
      ...normalizarAniversariante(row),
      DIA: row.DIA,
      MES: row.MES,
    }));
    return { total: data.length, data };
  },
};
