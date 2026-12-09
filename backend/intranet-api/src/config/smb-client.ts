import { spawn } from "node:child_process";
import type { Writable } from "node:stream";
import { AppError } from "../shared/errors/app-error";
import { env } from "./env";

function executarSmb(comando: string, limite: number, entrada?: Buffer) {
  const { SMB_SERVER, SMB_SHARE, SMB_DOMAIN, SMB_USER, SMB_PASSWORD } = env;
  if (!SMB_SERVER || !SMB_SHARE || !SMB_USER || !SMB_PASSWORD) {
    throw new AppError(503, "Configuração do compartilhamento SMB incompleta.");
  }
  if (/[%\r\n\0]/.test(SMB_USER) || /[\r\n\0]/.test(SMB_PASSWORD)) {
    throw new AppError(503, "Credenciais do compartilhamento SMB inválidas.");
  }

  const args = [
    `//${SMB_SERVER}/${SMB_SHARE}`,
    "--stderr",
    "--timeout=15",
    "--option=client min protocol=SMB2_02",
    `--user=${SMB_USER.replace("\\", "/")}`,
  ];
  if (SMB_DOMAIN && !/[\\/@]/.test(SMB_USER))
    args.push(`--workgroup=${SMB_DOMAIN}`);
  args.push("-c", comando);

  return new Promise<Buffer>((resolve, reject) => {
    const processo = spawn("smbclient", args, {
      timeout: 30_000,
      env: { PATH: process.env.PATH, LANG: process.env.LANG, PASSWD_FD: "3" },
      stdio: ["pipe", "pipe", "pipe", "pipe"],
    });
    const blocos: Buffer[] = [];
    let bytes = 0;
    let diagnostico = "";

    processo.stdout.on("data", (bloco: Buffer) => {
      bytes += bloco.length;
      if (bytes > limite) {
        processo.kill();
        return;
      }
      blocos.push(bloco);
    });
    processo.stderr.on("data", (bloco: Buffer) => {
      if (diagnostico.length < 4096)
        diagnostico += bloco.toString("utf8").slice(0, 4096);
    });
    processo.once("error", (erro: NodeJS.ErrnoException) => {
      const mensagem =
        erro.code === "ENOENT"
          ? "Cliente SMB indisponível no servidor."
          : "Não foi possível acessar o compartilhamento SMB.";
      reject(new AppError(503, mensagem));
    });
    processo.once("close", (codigo) => {
      if (bytes > limite) {
        reject(new AppError(413, "O arquivo excede o limite de leitura."));
      } else if (codigo === 0) {
        resolve(Buffer.concat(blocos, bytes));
      } else if (
        /\bNT_STATUS_(?:OBJECT_NAME_NOT_FOUND|OBJECT_PATH_NOT_FOUND|NO_SUCH_FILE)\b/.test(
          diagnostico,
        )
      ) {
        reject(
          new AppError(404, "Arquivo não encontrado no compartilhamento SMB."),
        );
      } else if (
        /\bNT_STATUS_OBJECT_NAME_(?:COLLISION|EXISTS)\b/.test(diagnostico)
      ) {
        reject(
          new AppError(409, "O destino já existe no compartilhamento SMB."),
        );
      } else {
        reject(
          new AppError(503, "Não foi possível acessar o compartilhamento SMB."),
        );
      }
    });

    const senha = processo.stdio[3] as Writable;
    // O fechamento prematuro dos pipes é tratado pelo código de saída.
    senha.on("error", () => {});
    processo.stdin.on("error", () => {});
    senha.end(`${SMB_PASSWORD}\n`);
    processo.stdin.end(entrada);
  });
}

function nomeRemoto(arquivo: string) {
  if (!arquivo || /[<>:";|?*\x00-\x1f\x7f]/.test(arquivo)) {
    throw new AppError(404, "Caminho inválido no compartilhamento SMB.");
  }
  return `"${arquivo}"`;
}

export const smbClient = {
  criarDiretorio(diretorio: string) {
    return executarSmb(`mkdir ${nomeRemoto(diretorio)}`, 64 * 1024);
  },

  enviar(arquivo: string, conteudo: Buffer) {
    return executarSmb(`put - ${nomeRemoto(arquivo)}`, 64 * 1024, conteudo);
  },

  baixar(arquivo: string, limite: number) {
    return executarSmb(`get ${nomeRemoto(arquivo)} -`, limite);
  },

  remover(arquivo: string) {
    return executarSmb(`del ${nomeRemoto(arquivo)}`, 64 * 1024);
  },
};
