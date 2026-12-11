import { AppError } from "../../shared/errors/app-error";
import {
  bancoImagensRepository as repo,
  type Audit,
} from "./banco-imagens.repository";
import {
  inspectImage,
  requireWrites,
  writesEnabled,
} from "./banco-imagens.rules";
import type { ImageInput } from "./banco-imagens.schema";

export const bancoImagensService = {
  categorias: repo.categorias,
  listar: repo.listar,
  async detalhe(id: number) {
    const item = await repo.detalhe(id);
    if (!item) throw new AppError(404, "Imagem não encontrada.");
    return item;
  },
  async salvar(
    id: number | null,
    v: ImageInput,
    file: Express.Multer.File | undefined,
    audit: Audit,
  ) {
    requireWrites();
    return repo.salvar(id, v, file ? inspectImage(file) : undefined, audit);
  },
  async arquivo(id: number, download: boolean, audit: Audit) {
    const item = await repo.arquivo(id);
    if (!item) throw new AppError(404, "Imagem não encontrada.");
    if (
      !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(
        item.TP_MIME,
      )
    )
      throw new AppError(415, "Formato não permitido.");
    if (download && writesEnabled()) await repo.registrarDownload(id, audit);
    return item;
  },
  alterar: async (
    id: number,
    field: "ST_ATIVO" | "ST_DESTAQUE",
    value: string,
    audit: Audit,
  ) => {
    requireWrites();
    await repo.alterar(id, field, value, audit);
  },
  excluir: async (id: number, audit: Audit) => {
    requireWrites();
    await repo.excluir(id, audit);
  },
};
