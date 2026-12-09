import { execFile } from "node:child_process";
import path from "node:path";
import { AppError } from "../shared/errors/app-error";
import { env } from "./env";

const comandoMapeamento = Buffer.from(
  `
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.Encoding]::UTF8
$dados = [Console]::In.ReadToEnd() | ConvertFrom-Json
try {
  $mapeamento = Get-SmbMapping -RemotePath $dados.caminho -ErrorAction SilentlyContinue
  if ($mapeamento.Status -notcontains 'OK') {
    New-SmbMapping -RemotePath $dados.caminho -UserName $dados.usuario -Password $dados.senha -Persistent $false | Out-Null
  }
} catch {
  exit 1
}
`,
  "utf16le",
).toString("base64");

let conexao: Promise<void> | undefined;

export function obterCompartilhamentoSmb() {
  const { SMB_SERVER, SMB_SHARE } = env;
  if (!SMB_SERVER && !SMB_SHARE) return null;
  if (!SMB_SERVER || !SMB_SHARE) {
    throw new AppError(503, "Configuração do compartilhamento SMB incompleta.");
  }
  return `\\\\${SMB_SERVER}\\${SMB_SHARE}`;
}

function mapearCompartilhamento(
  caminho: string,
  usuario: string,
  senha: string,
) {
  return new Promise<void>((resolve, reject) => {
    const powershell = path.win32.join(
      process.env.SystemRoot || "C:\\Windows",
      "System32\\WindowsPowerShell\\v1.0\\powershell.exe",
    );
    const processo = execFile(
      powershell,
      ["-NoProfile", "-NonInteractive", "-EncodedCommand", comandoMapeamento],
      { timeout: 15_000, windowsHide: true },
      (erro) => {
        if (erro) {
          reject(
            new AppError(
              503,
              "Não foi possível conectar ao servidor de arquivos.",
            ),
          );
        } else {
          resolve();
        }
      },
    );
    processo.stdin?.on("error", reject);
    processo.stdin?.end(JSON.stringify({ caminho, usuario, senha }));
  });
}

export async function conectarSmb(caminho: string) {
  if (process.platform !== "win32") return;

  const compartilhamento = obterCompartilhamentoSmb();
  if (!compartilhamento) return;
  const relativo = path.win32.relative(compartilhamento, caminho);
  if (
    path.win32.isAbsolute(relativo) ||
    relativo === ".." ||
    relativo.startsWith("..\\")
  )
    return;

  const { SMB_DOMAIN, SMB_USER, SMB_PASSWORD } = env;
  if (!SMB_USER && !SMB_PASSWORD) return;
  if (!SMB_USER || !SMB_PASSWORD) {
    throw new AppError(503, "Credenciais do compartilhamento SMB incompletas.");
  }
  const usuario =
    SMB_DOMAIN && !/[\\@]/.test(SMB_USER)
      ? `${SMB_DOMAIN}\\${SMB_USER}`
      : SMB_USER;

  conexao ??= mapearCompartilhamento(
    compartilhamento,
    usuario,
    SMB_PASSWORD,
  ).catch((erro: unknown) => {
    conexao = undefined;
    throw erro;
  });
  await conexao;
}
