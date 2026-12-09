import path from "node:path";
import { it, expect, vi } from "vitest";
import { smbClient } from "../../config/smb-client";
import { AppError } from "../errors/app-error";
import { criarArmazenamentoSmb } from "./smb-storage.service";

vi.mock("../../config/env", () => ({
  env: {
    NODE_ENV: "production",
    SMB_SERVER: "arquivos-teste",
    SMB_SHARE: "dados",
  },
}));

vi.mock("../../config/smb-client", () => ({
  smbClient: {
    criarDiretorio: vi.fn(),
    enviar: vi.fn(),
    baixar: vi.fn(),
    remover: vi.fn(),
  },
}));

it("grava arquivos na pasta do módulo e restringe a leitura e a remoção a essa pasta", async () => {
  const plataforma = Object.getOwnPropertyDescriptor(process, "platform")!;
  const conteudo = Buffer.from("Nome,Valor\nTeste,25\n");
  const patrocinio = criarArmazenamentoSmb("PATROCINIO");
  const reembolso = criarArmazenamentoSmb("REEMBOLSO_DESPESA");
  vi.mocked(smbClient.enviar)
    .mockRejectedValueOnce(new AppError(404, "Diretório ausente."))
    .mockResolvedValue(Buffer.alloc(0));
  vi.mocked(smbClient.criarDiretorio).mockRejectedValueOnce(
    new AppError(409, "Pasta criada por outra requisição."),
  );
  vi.mocked(smbClient.baixar).mockResolvedValue(conteudo);
  vi.mocked(smbClient.remover).mockResolvedValue(Buffer.alloc(0));

  try {
    Object.defineProperty(process, "platform", {
      ...plataforma,
      value: "linux",
    });
    const referencia = await patrocinio.salvar({
      nomeOriginal: "../../Relatório.csv",
      extensao: "csv",
      conteudo,
    });
    const nome = path.win32.basename(referencia);
    const remoto = `CRM\\PATROCINIO\\${nome}`;
    expect(referencia).toBe(`\\\\arquivos-teste\\dados\\${remoto}`);
    expect(nome).toMatch(/^[a-f0-9-]{36}_Relatorio\.csv$/);
    expect(smbClient.criarDiretorio).toHaveBeenCalledExactlyOnceWith(
      "CRM\\PATROCINIO",
    );
    expect(smbClient.enviar).toHaveBeenCalledTimes(2);
    expect(smbClient.enviar).toHaveBeenLastCalledWith(remoto, conteudo);

    await expect(reembolso.localizar(referencia, 1024)).resolves.toBeNull();
    await reembolso.remover([referencia]);
    expect(smbClient.baixar).not.toHaveBeenCalled();
    expect(smbClient.remover).not.toHaveBeenCalled();

    await expect(patrocinio.localizar(referencia, 1024)).resolves.toEqual(
      conteudo,
    );
    await patrocinio.remover([referencia]);
    expect(smbClient.baixar).toHaveBeenCalledExactlyOnceWith(remoto, 1024);
    expect(smbClient.remover).toHaveBeenCalledExactlyOnceWith(remoto);
    expect(() => criarArmazenamentoSmb("CRM/PATROCINIO")).toThrow(
      "Nome de pasta SMB inválido.",
    );
  } finally {
    Object.defineProperty(process, "platform", plataforma);
  }
});
