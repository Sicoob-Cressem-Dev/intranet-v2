import { open, readFile } from "node:fs/promises";
import path from "node:path";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";
import {
  caminhoRelativoSeguro,
  criarArmazenamentoSmb,
  localizarArquivoPrivado,
  nomeSeguroSubpastaSmb,
} from "../../shared/storage/smb-storage.service";
import { REEMBOLSO_RULES } from "./reembolso.rules";

const assinaturaPdf = "%PDF-";

// O legado recebia o comprovante em base64 em requisições de até 50 MB.
const limiteLeituraLegado = 50 * 1024 * 1024;

const armazenamento = criarArmazenamentoSmb(
  "REEMBOLSO_DESPESA",
  () => env.REEMBOLSO_COMPROVANTES_PATH,
);

const relogioAbertura = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function dataHoraAberturaReembolso(data = new Date()) {
  const { year, month, day, hour, minute, second } = Object.fromEntries(
    relogioAbertura.formatToParts(data).map(({ type, value }) => [type, value]),
  );
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}

function temAssinaturaPdf(conteudo: Buffer) {
  return (
    conteudo.subarray(0, assinaturaPdf.length).toString() === assinaturaPdf
  );
}

async function localizarPdf(arquivo: string | Buffer | null) {
  if (!arquivo) return null;
  if (Buffer.isBuffer(arquivo))
    return temAssinaturaPdf(arquivo) ? arquivo : null;
  if (path.extname(arquivo).toLowerCase() !== ".pdf") return null;

  try {
    const file = await open(arquivo, "r");
    try {
      const inicio = Buffer.alloc(assinaturaPdf.length);
      const { bytesRead } = await file.read(inicio, 0, inicio.length, 0);
      return bytesRead === inicio.length && temAssinaturaPdf(inicio)
        ? arquivo
        : null;
    } finally {
      await file.close();
    }
  } catch {
    return null;
  }
}

async function localizarPdfLegado(file: string) {
  const caminhoConfigurado = env.REEMBOLSO_COMPROVANTES_PATH;
  if (caminhoConfigurado) {
    const raiz = path.resolve(caminhoConfigurado);
    const relativo = caminhoRelativoSeguro(raiz, file);
    const destino = await localizarPdf(
      await localizarArquivoPrivado(raiz, relativo),
    );
    if (destino) return destino;
  }

  const legado = env.REEMBOLSO_COMPROVANTES_LEGADO_PATH;
  if (!legado) return null;
  const raiz = path.resolve(legado);
  const origem = env.REEMBOLSO_COMPROVANTES_LEGADO_ORIGEM || raiz;
  const estilo = /^[a-z]:[\\/]|^[\\/]{2}/i.test(origem) ? path.win32 : path;
  const relativo = caminhoRelativoSeguro(origem, file, estilo);
  return localizarPdf(
    await localizarArquivoPrivado(
      raiz,
      relativo?.split(estilo.sep).join(path.sep) ?? null,
    ),
  );
}

export function nomeComprovante(caminho: string) {
  return path.win32
    .basename(caminho)
    .replace(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}_(?=.+\.pdf$)/i, "");
}

export function validarComprovante(file: Express.Multer.File): void {
  validarConteudoComprovante(file, file.buffer, file.buffer.length);
}

function validarConteudoComprovante(
  file: Pick<Express.Multer.File, "mimetype">,
  inicio: Buffer,
  tamanho: number,
) {
  if (!tamanho || tamanho > REEMBOLSO_RULES.maxComprovanteBytes) {
    throw new AppError(400, "O comprovante deve possuir conteúdo e até 5 MB.");
  }
  if (file.mimetype !== "application/pdf" || !temAssinaturaPdf(inicio)) {
    throw new AppError(415, "Comprovante inválido. Envie um arquivo PDF.");
  }
}

export async function validarComprovantesRecebidos(
  files: Express.Multer.File[],
) {
  for (const file of files) {
    if (!file.path) {
      validarComprovante(file);
      continue;
    }

    const temporario = await open(file.path, "r");
    try {
      const inicio = Buffer.alloc(assinaturaPdf.length);
      const { bytesRead } = await temporario.read(inicio, 0, inicio.length, 0);
      validarConteudoComprovante(
        file,
        inicio.subarray(0, bytesRead),
        file.size,
      );
    } finally {
      await temporario.close();
    }
  }
}

export const reembolsoStorage = {
  async salvar(
    file: Express.Multer.File,
    nomeFuncionario: string,
    abertura: string,
  ) {
    const partes = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):\d{2}$/.exec(
      abertura,
    );
    if (!partes)
      throw new AppError(500, "Data de abertura do reembolso inválida.");

    const [, ano, mes, dia, hora, minuto] = partes;
    const conteudo = file.path ? await readFile(file.path) : file.buffer;
    validarConteudoComprovante(file, conteudo, conteudo.length);

    return armazenamento.salvar({
      nomeOriginal: file.originalname || "comprovante.pdf",
      extensao: "pdf",
      conteudo,
      subpastas: [
        nomeSeguroSubpastaSmb(nomeFuncionario.toUpperCase()),
        `${dia}-${mes}-${ano}_${hora}-${minuto}`,
      ],
    });
  },

  remover: armazenamento.remover,

  async localizar(file: string): Promise<string | Buffer> {
    if (path.win32.extname(file).toLowerCase() === ".pdf") {
      const destino = await localizarPdf(
        await armazenamento.localizar(file, limiteLeituraLegado),
      );
      if (destino) return destino;

      const legado = await localizarPdfLegado(file);
      if (legado) return legado;
    }
    throw new AppError(404, "Comprovante não encontrado.");
  },
};
