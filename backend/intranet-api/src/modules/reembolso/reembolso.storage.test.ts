import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  rmdir,
  symlink,
  unlink,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { env } from "../../config/env";
import { smbClient } from "../../config/smb-client";
import { AppError } from "../../shared/errors/app-error";
import {
  dataHoraAberturaReembolso,
  reembolsoStorage,
  validarComprovantesRecebidos,
} from "./reembolso.storage";

vi.mock("../../config/smb-client", () => ({
  smbClient: {
    criarDiretorio: vi.fn(),
    enviar: vi.fn(),
    baixar: vi.fn(),
    remover: vi.fn(),
  },
}));

let directory: string;

let external: string;

const abertura = "2026-09-28 09:16:00";

const nomeFuncionario = "Beneficiária de Teste";

const pastaFuncionario = "BENEFICIARIA DE TESTE";

const pastaAbertura = "28-09-2026_09-16";

const original = env.REEMBOLSO_COMPROVANTES_PATH;

const legadoOriginal = env.REEMBOLSO_COMPROVANTES_LEGADO_PATH;

const origemOriginal = env.REEMBOLSO_COMPROVANTES_LEGADO_ORIGEM;

describe("Armazenamento privado de comprovantes", () => {
  beforeEach(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), "reembolso-teste-"));
    external = await mkdtemp(
      path.join(os.tmpdir(), "reembolso-externo-teste-"),
    );
    env.REEMBOLSO_COMPROVANTES_PATH = directory;
    env.REEMBOLSO_COMPROVANTES_LEGADO_PATH = undefined;
    env.REEMBOLSO_COMPROVANTES_LEGADO_ORIGEM = undefined;
  });

  afterEach(async () => {
    env.REEMBOLSO_COMPROVANTES_PATH = original;
    env.REEMBOLSO_COMPROVANTES_LEGADO_PATH = legadoOriginal;
    env.REEMBOLSO_COMPROVANTES_LEGADO_ORIGEM = origemOriginal;
    await rm(directory, { recursive: true, force: true });
    await rm(external, { recursive: true, force: true });
  });

  it("gera nome privado, valida conteúdo e localiza somente dentro da raiz", async () => {
    const buffer = Buffer.from("%PDF-1.7\nteste");
    const temporario = path.join(external, "recebido");
    await writeFile(temporario, buffer);
    const recebido = {
      path: temporario,
      size: buffer.length,
      mimetype: "application/pdf",
      originalname: "../../comprovante.exe",
    } as Express.Multer.File;
    const dataHora = dataHoraAberturaReembolso(
      new Date("2026-09-28T12:16:00Z"),
    );
    expect(dataHora).toBe(abertura);
    await validarComprovantesRecebidos([recebido]);
    const file = await reembolsoStorage.salvar(
      recebido,
      nomeFuncionario,
      dataHora,
    );
    expect(path.dirname(file)).toBe(
      path.join(directory, pastaFuncionario, pastaAbertura),
    );
    expect(path.basename(file)).toMatch(/^[a-f0-9-]{36}_comprovante\.pdf$/);
    expect(await readFile(file)).toEqual(buffer);
    expect(await reembolsoStorage.localizar(file)).toBe(await realpath(file));
    await reembolsoStorage.remover([file]);
    await expect(reembolsoStorage.localizar(file)).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("recusa acesso a arquivo existente fora da raiz privada", async () => {
    const file = path.join(external, "externo.pdf");
    await writeFile(file, "%PDF-1.7\nteste");
    await expect(reembolsoStorage.localizar(file)).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it("mapeia caminhos UNC do legado apenas ao diretório privado configurado", async () => {
    env.REEMBOLSO_COMPROVANTES_LEGADO_PATH = external;
    env.REEMBOLSO_COMPROVANTES_LEGADO_ORIGEM =
      "\\\\arquivos-teste\\dados\\reembolso";
    const file = path.join(external, "recibo.pdf");
    await writeFile(file, "%PDF-1.7\nteste");

    await expect(
      reembolsoStorage.localizar("//arquivos-teste/dados/reembolso/recibo.pdf"),
    ).resolves.toBe(await realpath(file));
    await expect(
      reembolsoStorage.localizar(
        "//arquivos-teste/dados/reembolso-outro/recibo.pdf",
      ),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("grava e recupera diretamente no SMB no Linux e bloqueia referências de outro compartilhamento", async () => {
    const plataforma = Object.getOwnPropertyDescriptor(process, "platform")!;
    const servidor = env.SMB_SERVER;
    const compartilhamento = env.SMB_SHARE;
    const modo = env.NODE_ENV;
    const raiz = "\\\\arquivos-teste\\dados\\CRM\\REEMBOLSO_DESPESA";
    const pastaModulo = "CRM\\REEMBOLSO_DESPESA";
    const pastaRemota = path.win32.join(
      pastaModulo,
      pastaFuncionario,
      pastaAbertura,
    );
    const buffer = Buffer.from("%PDF-1.7\nteste");
    const anexo = {
      buffer,
      mimetype: "application/pdf",
      originalname: "comprovante.pdf",
    } as Express.Multer.File;

    try {
      Object.defineProperty(process, "platform", {
        ...plataforma,
        value: "linux",
      });
      env.SMB_SERVER = "arquivos-teste";
      env.SMB_SHARE = "dados";
      env.NODE_ENV = "production";
      vi.mocked(smbClient.enviar)
        .mockRejectedValueOnce(new AppError(404, "Pasta ausente."))
        .mockResolvedValue(Buffer.alloc(0));
      vi.mocked(smbClient.criarDiretorio)
        .mockRejectedValueOnce(new AppError(409, "Módulo já existente."))
        .mockResolvedValue(Buffer.alloc(0));
      vi.mocked(smbClient.baixar).mockResolvedValue(buffer);
      vi.mocked(smbClient.remover).mockResolvedValue(Buffer.alloc(0));

      await expect(
        reembolsoStorage.localizar(`${raiz}\\legado.pdf`),
      ).resolves.toEqual(buffer);
      await expect(
        reembolsoStorage.localizar(
          "//arquivos-teste/outro/CRM/REEMBOLSO_DESPESA/legado.pdf",
        ),
      ).rejects.toMatchObject({ statusCode: 404 });
      expect(smbClient.baixar).toHaveBeenCalledTimes(1);

      const referencia = await reembolsoStorage.salvar(
        anexo,
        nomeFuncionario,
        abertura,
      );
      const arquivo = path.win32.basename(referencia);
      const remoto = `${pastaRemota}\\${arquivo}`;
      expect(referencia).toBe(
        path.win32.join(raiz, pastaFuncionario, pastaAbertura, arquivo),
      );
      expect(vi.mocked(smbClient.criarDiretorio).mock.calls).toEqual([
        [pastaModulo],
        [path.win32.join(pastaModulo, pastaFuncionario)],
        [pastaRemota],
      ]);
      expect(smbClient.enviar).toHaveBeenCalledWith(remoto, buffer);
      const recuperado = await reembolsoStorage.localizar(referencia);
      expect(recuperado).toEqual(buffer);
      expect(smbClient.baixar).toHaveBeenLastCalledWith(
        remoto,
        expect.any(Number),
      );
      await reembolsoStorage.remover([referencia]);
      expect(smbClient.remover).toHaveBeenCalledWith(remoto);

      vi.mocked(smbClient.enviar).mockRejectedValueOnce(
        new AppError(503, "SMB indisponível."),
      );
      await expect(
        reembolsoStorage.salvar(anexo, nomeFuncionario, abertura),
      ).rejects.toMatchObject({
        statusCode: 503,
      });
      expect(smbClient.remover).toHaveBeenCalledTimes(2);
      expect(await readdir(directory)).toEqual([]);

      env.SMB_SERVER = undefined;
      env.SMB_SHARE = undefined;
      await expect(
        reembolsoStorage.salvar(anexo, nomeFuncionario, abertura),
      ).rejects.toMatchObject({
        statusCode: 503,
      });
      expect(smbClient.enviar).toHaveBeenCalledTimes(3);
    } finally {
      Object.defineProperty(process, "platform", plataforma);
      env.SMB_SERVER = servidor;
      env.SMB_SHARE = compartilhamento;
      env.NODE_ENV = modo;
    }
  });

  it("recusa arquivo sem assinatura PDF e atalhos para fora da raiz", async () => {
    const falsoPdf = path.join(directory, "falso.pdf");
    const fora = path.join(external, "recibo.pdf");
    const link = path.join(directory, "ATALHO");
    await writeFile(falsoPdf, "Conteúdo de outro formato.");
    await writeFile(fora, "%PDF-1.7\nteste");
    await symlink(
      external,
      link,
      process.platform === "win32" ? "junction" : "dir",
    );

    try {
      await expect(reembolsoStorage.localizar(falsoPdf)).rejects.toMatchObject({
        statusCode: 404,
      });
      await expect(
        reembolsoStorage.localizar(path.join(link, "recibo.pdf")),
      ).rejects.toMatchObject({
        statusCode: 404,
      });
      await expect(
        reembolsoStorage.salvar(
          {
            buffer: Buffer.from("%PDF-1.7\nteste"),
            mimetype: "application/pdf",
            originalname: "recibo.pdf",
          } as Express.Multer.File,
          "ATALHO",
          abertura,
        ),
      ).rejects.toMatchObject({ statusCode: 404 });
      await reembolsoStorage.remover([path.join(link, "recibo.pdf")]);
      expect(await readdir(external)).toEqual(["recibo.pdf"]);
    } finally {
      if (process.platform === "win32") {
        await rmdir(link);
      } else {
        await unlink(link);
      }
    }
  });
});
