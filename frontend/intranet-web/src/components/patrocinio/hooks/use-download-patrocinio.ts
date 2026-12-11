import { useEffect, useRef, useState } from "react";
import { mensagemDownloadPatrocinio } from "@/src/services/patrocinio.service";

export function useDownloadPatrocinio<T extends string>() {
  const [baixando, setBaixando] = useState<T | null>(null);
  const [erro, setErro] = useState("");
  const controle = useRef<AbortController | null>(null);

  useEffect(() => () => controle.current?.abort(), []);

  async function baixar(
    chave: T,
    obter: (signal: AbortSignal) => Promise<Blob>,
    nome: string,
    padrao: string,
  ) {
    if (controle.current) return;

    const abort = new AbortController();
    controle.current = abort;
    setBaixando(chave);
    setErro("");

    try {
      const arquivo = await obter(abort.signal);
      if (abort.signal.aborted) return;

      const url = URL.createObjectURL(arquivo);
      const link = document.createElement("a");
      link.href = url;
      link.download = nome;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (falha) {
      const mensagem = await mensagemDownloadPatrocinio(falha, padrao);
      if (!abort.signal.aborted) setErro(mensagem);
    } finally {
      controle.current = null;
      if (!abort.signal.aborted) setBaixando(null);
    }
  }

  return { baixar, baixando, erro };
}
