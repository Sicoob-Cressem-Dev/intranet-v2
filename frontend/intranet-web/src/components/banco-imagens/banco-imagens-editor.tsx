import { useEffect, useId, useState } from "react";
import { Modal, ModalSection } from "@/src/components/ui/modal";
import { Button } from "@/src/components/ui/button";
import { Alert } from "@/src/components/ui/alert";
import type { Categoria, Imagem } from "@/src/types/banco-imagens.types";
export function BancoImagensEditor({ item, categories, close, save, busy }: {
    item: Imagem | null;
    categories: Categoria[];
    close: () => void;
    save: (data: FormData) => Promise<void>;
    busy: boolean;
}) {
    const formId = useId();
    const [error, setError] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [localPreview, setLocalPreview] = useState("");
    useEffect(() => () => { if (localPreview)
        URL.revokeObjectURL(localPreview); }, [localPreview]);
    const cls = "w-full rounded-xl border border-slate-300 p-3 text-sm";
    return <Modal open onClose={() => { if (!busy)
        close(); }} title={item ? "Editar imagem" : "Nova imagem"} size="xl" appearance="intranet" eyebrow="Banco de Imagens"
 description="Preencha os dados do material oficial."
 footer={<><Button type="button" variant="outline" disabled={busy} onClick={close}>Cancelar</Button><Button type="submit" form={formId} loading={busy} loadingText="Salvando...">Salvar</Button></>}>
 <form id={formId} className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (busy) return; const data = new FormData(e.currentTarget); if (!file)
        data.delete("file"); try {
        await save(data);
    }
    catch {
        setError("Não foi possível salvar. Confira os dados e a permissão de gravação.");
    } }}>
 {error && <Alert variant="error">{error}</Alert>}
 <ModalSection title="Identificação do material">
 <label className="block text-sm">Título<input className={cls} name="titulo" required maxLength={200} defaultValue={item?.NM_TITULO}/></label>
 <label className="block text-sm">Categoria<select className={cls} name="idCategoria" required defaultValue={item?.ID_CATEGORIA ?? ""}><option value="">Selecione</option>{categories.map(c => <option key={c.ID_CATEGORIA} value={c.ID_CATEGORIA}>{c.NM_CATEGORIA}</option>)}</select></label>
 <label className="block text-sm">Descrição<textarea className={cls} name="descricao" maxLength={2000} defaultValue={item?.DS_DESCRICAO ?? ""}/></label>
 <label className="block text-sm">Palavras-chave<input className={cls} name="palavrasChave" maxLength={1000} defaultValue={item?.DS_PALAVRAS_CHAVE ?? ""}/></label>
 <label className="block text-sm">Instruções de uso<textarea className={cls} name="instrucoesUso" maxLength={2000} defaultValue={item?.DS_INSTRUCOES_USO ?? ""}/></label>
 </ModalSection>
 <ModalSection title="Disponibilidade">
 <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Início<input className={cls} type="date" name="dtInicio" defaultValue={item?.DT_INICIO ?? ""}/></label><label className="text-sm">Fim<input className={cls} type="date" name="dtFim" defaultValue={item?.DT_FIM ?? ""}/></label>
 <label className="text-sm">Status<select className={cls} name="stAtivo" defaultValue={item?.ST_ATIVO ?? "S"}><option value="S">Ativa</option><option value="N">Inativa</option></select></label><label className="text-sm">Destaque<select className={cls} name="stDestaque" defaultValue={item?.ST_DESTAQUE ?? "N"}><option value="N">Não</option><option value="S">Sim</option></select></label></div>
 </ModalSection>
 <ModalSection title="Arquivo da imagem" tone="accent">
 <label className="block text-sm">Arquivo (JPEG, PNG, WEBP, GIF; até 20 MiB)<input className={cls} type="file" name="file" accept="image/jpeg,image/png,image/webp,image/gif" required={!item} onChange={e => { const next = e.target.files?.[0] ?? null; if (next && next.size > 20 * 1048576) {
        e.target.value = "";
        setFile(null);
        setLocalPreview("");
        setError("Arquivo excede 20 MiB.");
    }
    else {
        setFile(next);
        setLocalPreview(next ? URL.createObjectURL(next) : "");
        setError("");
    } }}/></label>
 {file && localPreview && <div className="rounded-xl bg-slate-50 p-3">{/* eslint-disable-next-line @next/next/no-img-element -- local file preview */}
 <img src={localPreview} alt="Prévia do arquivo selecionado" className="mx-auto max-h-64 object-contain"/></div>}
 </ModalSection>
 </form></Modal>;
}
