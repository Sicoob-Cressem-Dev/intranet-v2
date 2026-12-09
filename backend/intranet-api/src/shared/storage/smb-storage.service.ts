import { randomUUID } from "node:crypto";
import { mkdir, realpath, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../../config/env";
import { conectarSmb, obterCompartilhamentoSmb } from "../../config/smb";
import { smbClient } from "../../config/smb-client";
import { AppError } from "../errors/app-error";

interface ArquivoParaArmazenar {
  nomeOriginal: string;
  extensao: string;
  conteudo: Buffer;
  subpastas?: readonly string[];
}

export function caminhoRelativoSeguro(
  raiz: string,
  arquivo: string,
  estilo = path,
) {
  if (!estilo.isAbsolute(raiz) || !estilo.isAbsolute(arquivo)) return null;

  const relativo = estilo.relative(raiz, arquivo);
  if (
    !relativo ||
    relativo === ".." ||
    relativo.startsWith(".." + estilo.sep) ||
    estilo.isAbsolute(relativo) ||
    relativo.includes(":")
  )
    return null;

  return relativo;
}

export async function localizarArquivoPrivado(
  raiz: string,
  relativo: string | null,
) {
  if (!relativo) return null;
  try {
    await conectarSmb(raiz);
    const diretorio = await realpath(raiz);
    const arquivo = await realpath(path.join(diretorio, relativo));
    return caminhoRelativoSeguro(diretorio, arquivo) &&
      (await stat(arquivo)).isFile()
      ? arquivo
      : null;
  } catch {
    return null;
  }
}

function gerarNomeArquivo(nomeOriginal: string, extensao: string) {
  if (!/^[a-z0-9]{1,10}$/.test(extensao))
    throw new Error("Extensão de armazenamento inválida.");

  const nome =
    path.win32
      .parse(path.win32.basename(nomeOriginal))
      .name.normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 80) || "arquivo";
  return `${randomUUID()}_${nome}.${extensao}`;
}

async function enviarAoCompartilhamento(
  pastas: string[],
  nome: string,
  conteudo: Buffer,
) {
  const arquivo = path.win32.join(...pastas, nome);
  try {
    await smbClient.enviar(arquivo, conteudo);
  } catch (erro) {
    if (!(erro instanceof AppError) || erro.statusCode !== 404) throw erro;

    let pasta = "";
    for (const parte of pastas) {
      pasta = path.win32.join(pasta, parte);
      await smbClient.criarDiretorio(pasta).catch((falha: unknown) => {
        if (!(falha instanceof AppError) || falha.statusCode !== 409)
          throw falha;
      });
    }
    await smbClient.enviar(arquivo, conteudo);
  }
}

function subpastaValida(nome: string) {
  return (
    nome.length > 0 &&
    nome.length <= 255 &&
    nome === nome.trim() &&
    !/[\\/<>:";|?*\x00-\x1f\x7f]|\.$/.test(nome) &&
    !/^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i.test(nome)
  );
}

export function nomeSeguroSubpastaSmb(nome: string) {
  const ajustado = nome
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[\\/<>:";|?*\x00-\x1f\x7f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120)
    .replace(/[. ]+$/, "");
  return subpastaValida(ajustado) ? ajustado : `_${ajustado || "SEM_NOME"}`;
}

async function resolverPastaPrivada(
  raiz: string,
  subpastas: readonly string[],
  criar = false,
) {
  const raizReal = await realpath(raiz);
  let pasta = raizReal;
  for (const subpasta of subpastas) {
    const proxima = path.join(pasta, subpasta);
    if (criar) {
      await mkdir(proxima).catch((erro: NodeJS.ErrnoException) => {
        if (erro.code !== "EEXIST") throw erro;
      });
    }
    pasta = await realpath(proxima);
    if (!caminhoRelativoSeguro(raizReal, pasta))
      throw new AppError(404, "Pasta fora do armazenamento do módulo.");
  }
  return pasta;
}

export function criarArmazenamentoSmb(
  modulo: string,
  diretorioTeste?: () => string | undefined,
) {
  if (!/^[A-Z][A-Z0-9_]{0,63}$/.test(modulo))
    throw new Error("Nome de pasta SMB inválido.");
  const pasta = path.win32.join("CRM", modulo);

  function obterDestino() {
    const teste = env.NODE_ENV === "test" ? diretorioTeste?.() : undefined;
    if (teste)
      return { raiz: path.resolve(teste), estilo: path, smbDireto: false };

    const compartilhamento = obterCompartilhamentoSmb();
    return compartilhamento
      ? {
          raiz: path.win32.join(compartilhamento, pasta),
          estilo: path.win32,
          smbDireto: process.platform !== "win32",
        }
      : null;
  }

  async function remover(referencias: string[]): Promise<void> {
    if (!referencias.length) return;
    const destino = obterDestino();
    if (!destino) return;

    await Promise.all(
      referencias.map(async (arquivo) => {
        const relativo = caminhoRelativoSeguro(
          destino.raiz,
          arquivo,
          destino.estilo,
        );
        if (!relativo) return;
        const partes = relativo.split(destino.estilo.sep);
        const nome = partes.pop();
        if (!nome || !partes.every(subpastaValida)) return;

        try {
          if (destino.smbDireto)
            await smbClient.remover(path.win32.join(pasta, relativo));
          else {
            await conectarSmb(destino.raiz);
            const pastaArquivo = await resolverPastaPrivada(
              destino.raiz,
              partes,
            );
            await unlink(path.join(pastaArquivo, nome));
          }
        } catch (erro) {
          const ausente =
            erro instanceof AppError
              ? erro.statusCode === 404
              : (erro as NodeJS.ErrnoException).code === "ENOENT";
          if (!ausente)
            console.error(
              `Não foi possível remover um arquivo SMB de ${modulo}.`,
            );
        }
      }),
    );
  }

  return {
    async salvar(arquivo: ArquivoParaArmazenar): Promise<string> {
      const destino = obterDestino();
      if (!destino)
        throw new AppError(503, "Configure o SMB para salvar arquivos.");

      const subpastas = arquivo.subpastas ?? [];
      if (!subpastas.every(subpastaValida))
        throw new AppError(400, "Nome de subpasta SMB inválido.");

      const nome = gerarNomeArquivo(arquivo.nomeOriginal, arquivo.extensao);
      const referencia = destino.estilo.join(destino.raiz, ...subpastas, nome);
      if (destino.smbDireto) {
        try {
          await enviarAoCompartilhamento(
            [pasta, ...subpastas],
            nome,
            arquivo.conteudo,
          );
        } catch (erro) {
          await remover([referencia]);
          if (erro instanceof AppError && erro.statusCode === 404)
            throw new AppError(
              503,
              "A pasta do módulo no SMB está indisponível.",
            );
          throw erro;
        }
        return referencia;
      }

      await conectarSmb(destino.raiz);
      await mkdir(destino.raiz, { recursive: true });
      const pastaArquivo = await resolverPastaPrivada(
        destino.raiz,
        subpastas,
        true,
      );
      try {
        await writeFile(path.join(pastaArquivo, nome), arquivo.conteudo, {
          flag: "wx",
        });
      } catch (erro) {
        if ((erro as NodeJS.ErrnoException).code !== "EEXIST")
          await remover([referencia]);
        throw erro;
      }
      return referencia;
    },

    async localizar(
      arquivo: string,
      limiteBytes: number,
    ): Promise<string | Buffer | null> {
      const destino = obterDestino();
      if (!destino) return null;
      const relativo = caminhoRelativoSeguro(
        destino.raiz,
        arquivo,
        destino.estilo,
      );
      if (!relativo) return null;

      if (!destino.smbDireto)
        return localizarArquivoPrivado(destino.raiz, relativo);
      return smbClient
        .baixar(path.win32.join(pasta, relativo), limiteBytes)
        .catch((erro: unknown) => {
          if (erro instanceof AppError && erro.statusCode === 404) return null;
          throw erro;
        });
    },

    remover,
  };
}
