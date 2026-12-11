import { open } from "node:fs/promises";
import path from "node:path";
import { obterCompartilhamentoSmb } from "../../config/smb";
import { AppError } from "../../shared/errors/app-error";
import { criarArmazenamentoSmb } from "../../shared/storage/smb-storage.service";

export const limitePdfPatrocinio = 100 * 1024 * 1024;

export const patrocinioStorage = criarArmazenamentoSmb("PATROCINIO");

export function nomeAnexoPatrocinio(referencia: string) {
  return path.win32
    .basename(referencia.trim())
    .replace(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}_/i, "")
    .replace(/[\u0000-\u001f\u007f]/g, "");
}

export async function localizarAnexoPatrocinio(referencia: string | null) {
  const caminho = referencia?.trim().replace(/\//g, "\\");

  if (
    !caminho ||
    path.win32.extname(caminho).toLowerCase() !== ".pdf" ||
    caminho.split("\\").some((parte) => parte === "." || parte === "..")
  ) {
    throw new AppError(404, "Anexo de Patrocínio não encontrado.");
  }

  let destino = caminho;

  if (/^CRM\\PATROCINIO\\/i.test(caminho)) {
    const raiz = obterCompartilhamentoSmb();

    if (!raiz)
      throw new AppError(503, "Configure o SMB para baixar os anexos.");

    destino = path.win32.join(raiz, caminho);
  }

  const arquivo = await patrocinioStorage.localizar(
    destino,
    limitePdfPatrocinio,
  );

  if (Buffer.isBuffer(arquivo)) {
    if (
      arquivo.length <= limitePdfPatrocinio &&
      arquivo.subarray(0, 1024).includes("%PDF-")
    )
      return arquivo;
  } else if (arquivo) {
    const valido = await conferirPdfLocal(arquivo);

    if (valido) return arquivo;
  }

  throw new AppError(404, "Anexo de Patrocínio não encontrado.");
}

async function conferirPdfLocal(arquivo: string) {
  try {
    const handle = await open(arquivo, "r");

    try {
      const stats = await handle.stat();
      if (!stats.isFile() || stats.size > limitePdfPatrocinio) return false;

      const inicio = Buffer.alloc(1024);
      const { bytesRead } = await handle.read(inicio, 0, inicio.length, 0);

      return inicio.subarray(0, bytesRead).includes("%PDF-");
    } finally {
      await handle.close();
    }
  } catch {
    return false;
  }
}
