import { Modal, ModalSection } from "@/src/components/ui/modal";
import { Button } from "@/src/components/ui/button";
import { Download } from "lucide-react";
import { bancoImagensApi as api } from "@/src/services/banco-imagens.service";
import type { Imagem } from "@/src/types/banco-imagens.types";

export function BancoImagensPreview({ item, close, download, busy }: {
  item: Imagem;
  close: () => void;
  download: () => void;
  busy: boolean;
}) {
  return (
    <Modal
      open
      onClose={close}
      title={item.NM_TITULO}
      eyebrow="Banco de Imagens"
      description="Visualize o material e suas informações de uso."
      appearance="intranet"
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={close}>Fechar</Button>
          <Button variant="secondary" icon={<Download />} loading={busy} onClick={download}>Baixar imagem</Button>
        </>
      }
    >
      <div className="space-y-4">
        <ModalSection tone="neutral">
          {/* eslint-disable-next-line @next/next/no-img-element -- authenticated Oracle binary endpoint */}
          <img src={api.preview(item.ID_IMAGEM)} alt={item.NM_TITULO} className="mx-auto max-h-[55vh] max-w-full object-contain" />
        </ModalSection>
        <ModalSection title="Informações da imagem">
          <div className="space-y-2 break-words text-sm text-slate-700">
            <p>{item.NM_CATEGORIA} · {item.TP_ORIENTACAO} · {item.NR_LARGURA} × {item.NR_ALTURA}</p>
            <p>{item.DS_DESCRICAO}</p>
            <p><strong>Palavras-chave:</strong> {item.DS_PALAVRAS_CHAVE || "—"}</p>
            <p><strong>Vigência:</strong> {item.DT_INICIO || "Sem início"} até {item.DT_FIM || "Sem término"}</p>
          </div>
        </ModalSection>
        <ModalSection title="Instruções de uso" tone="accent">
          <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{item.DS_INSTRUCOES_USO || "—"}</p>
        </ModalSection>
      </div>
    </Modal>
  );
}
