import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { AppError } from "../../shared/errors/app-error";
import { nomeSeguroSubpastaSmb } from "../../shared/storage/smb-storage.service";
import type { AuthTokenPayload } from "../auth/auth.types";
import { publicarNotificacaoPatrocinio } from "./patrocinio.notificacoes.service";
import {
  etapaPendentePatrocinio,
  fluxoPatrocinio,
  podeAtuarConselhoPatrocinio,
} from "./patrocinio.parecer.rules";
import {
  CommitPatrocinioIncerto,
  gravarCadastroPatrocinio,
  identificarCadastroPatrocinio,
} from "./patrocinio.repository";
import type { CadastroPatrocinio } from "./patrocinio.schema";
import { limitePdfPatrocinio, patrocinioStorage } from "./patrocinio.storage";

export type ArquivosRecebidos = Record<string, Express.Multer.File[]>;

type CadastroGravado = Awaited<ReturnType<typeof gravarCadastroPatrocinio>>;

type Reenvio = { expiraEm: number } & (
  { resultado: CadastroGravado } | { erro: CommitPatrocinioIncerto }
);

const emAndamento = new Set<string>();

const recentes = new Map<string, Reenvio>();

const janelaReenvio = 30 * 60 * 1000;

function exigirAnexo(arquivo: Express.Multer.File | undefined, rotulo: string) {
  if (!arquivo) throw new AppError(400, "Anexe o PDF de " + rotulo + ".");

  return arquivo;
}

async function lerPdf(arquivo: Express.Multer.File, rotulo: string) {
  if (arquivo.size > limitePdfPatrocinio) {
    throw new AppError(413, "Cada PDF pode ter até 100 MiB.");
  }

  if (
    arquivo.mimetype !== "application/pdf" &&
    !/\.pdf$/i.test(arquivo.originalname)
  ) {
    throw new AppError(422, "Selecione um PDF para " + rotulo + ".");
  }

  const conteudo = await readFile(arquivo.path);

  await validarConteudoPdfPatrocinio(conteudo, rotulo);

  return conteudo;
}

export async function validarConteudoPdfPatrocinio(
  conteudo: Buffer,
  rotulo: string,
) {
  try {
    if (!conteudo.subarray(0, 1024).includes("%PDF-")) throw new Error();

    const documento = await PDFDocument.load(conteudo, {
      throwOnInvalidObject: true,
      updateMetadata: false,
    });
    if (!documento.getPageCount()) throw new Error();

    const copia = await PDFDocument.create();
    await copia.copyPages(documento, documento.getPageIndices());
  } catch {
    throw new AppError(
      422,
      "O PDF de " + rotulo + " está vazio, danificado ou protegido.",
    );
  }
}

export async function salvarPdfPatrocinio(
  arquivo: Express.Multer.File,
  rotulo: string,
  nomeFantasia: string,
  gravados: string[],
  nomeOriginal = arquivo.originalname,
) {
  const conteudo = await lerPdf(arquivo, rotulo);
  const referencia = await patrocinioStorage.salvar({
    nomeOriginal,
    conteudo,
    extensao: "pdf",
    subpastas: [nomeSeguroSubpastaSmb(nomeFantasia.slice(0, 80))],
  });
  gravados.push(referencia);

  if (Buffer.byteLength(referencia, "utf8") > 300) {
    throw new AppError(
      503,
      "O caminho configurado no SMB é longo demais para o cadastro.",
    );
  }

  return referencia;
}

async function chaveDoCadastro(
  login: string,
  dados: CadastroPatrocinio,
  anexos: readonly Express.Multer.File[],
) {
  const digitais: string[] = [];

  for (const arquivo of anexos) {
    const hash = createHash("sha256");

    for await (const bloco of createReadStream(arquivo.path)) {
      hash.update(bloco);
    }

    digitais.push(hash.digest("hex"));
  }

  return createHash("sha256")
    .update(JSON.stringify([login, dados, digitais]))
    .digest("hex");
}

export async function cadastrarPatrocinio(
  dados: CadastroPatrocinio,
  usuario: AuthTokenPayload,
  ip: string,
  arquivos: ArquivosRecebidos,
) {
  if (dados.registroInformal && !podeAtuarConselhoPatrocinio(usuario.sub)) {
    throw new AppError(
      403,
      "Somente o Conselho pode cadastrar um registro informal.",
    );
  }

  const oficio = exigirAnexo(arquivos.oficio?.[0], "Ofício");
  const painel = exigirAnexo(arquivos.painelSisbr?.[0], "Painel SISBR");
  const declaracao = dados.semFinsLucrativos
    ? exigirAnexo(
        arquivos.declaracaoUtilidadePublica?.[0],
        "Declaração de Utilidade Pública",
      )
    : null;

  if (!declaracao && arquivos.declaracaoUtilidadePublica?.length) {
    throw new AppError(
      400,
      "A declaração de utilidade pública é usada para entidade sem fins lucrativos.",
    );
  }

  const chave = await chaveDoCadastro(
    usuario.sub,
    dados,
    declaracao ? [oficio, painel, declaracao] : [oficio, painel],
  );

  for (const [identificador, envio] of recentes) {
    if (envio.expiraEm <= Date.now()) recentes.delete(identificador);
  }

  const anterior = recentes.get(chave);

  if (anterior) {
    if ("erro" in anterior) throw anterior.erro;
    return { resultado: anterior.resultado, repetido: true };
  }

  if (emAndamento.has(chave)) {
    throw new AppError(409, "Esta solicitação já está sendo enviada.");
  }

  emAndamento.add(chave);
  const gravados: string[] = [];

  try {
    const responsavel = await identificarCadastroPatrocinio(
      usuario,
      dados.cidade,
      ip,
    );
    const referencias = {
      oficio: await salvarPdfPatrocinio(
        oficio,
        "Ofício",
        dados.nomeFantasia,
        gravados,
      ),
      painelSisbr: await salvarPdfPatrocinio(
        painel,
        "Painel SISBR",
        dados.nomeFantasia,
        gravados,
        "painel_sisbr.pdf",
      ),
      declaracao: declaracao
        ? await salvarPdfPatrocinio(
            declaracao,
            "Declaração de Utilidade Pública",
            dados.nomeFantasia,
            gravados,
          )
        : null,
    };
    const resultado = await gravarCadastroPatrocinio(
      dados,
      dados.registroInformal
        ? { ...responsavel, andamento: fluxoPatrocinio.CONSELHO.andamento }
        : responsavel,
      referencias,
    );

    recentes.set(chave, { expiraEm: Date.now() + janelaReenvio, resultado });
    publicarNotificacaoPatrocinio({
      ...resultado,
      tipo: "cadastro",
      destino: etapaPendentePatrocinio(resultado.andamento),
    });

    return { resultado, repetido: false };
  } catch (erro) {
    if (erro instanceof CommitPatrocinioIncerto) {
      recentes.set(chave, { expiraEm: Date.now() + janelaReenvio, erro });
    } else {
      await patrocinioStorage.remover(gravados);
    }

    throw erro;
  } finally {
    emAndamento.delete(chave);
  }
}
