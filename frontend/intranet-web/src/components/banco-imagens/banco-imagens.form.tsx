"use client";
import { useState } from "react";
import { useMe } from "@/src/hooks/use-me";
import { AD_GROUPS } from "@/src/config/ad-groups";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import { EmptyState } from "@/src/components/ui/empty-state";
import { Modal, ModalSection } from "@/src/components/ui/modal";
import { bancoImagensApi as api } from "@/src/services/banco-imagens.service";
import type { Imagem } from "@/src/types/banco-imagens.types";
import { useBancoImagens } from "./hooks/use-banco-imagens";
import { BancoImagensFilters } from "./banco-imagens-filters";
import { BancoImagensCard } from "./banco-imagens-card";
import { BancoImagensEditor } from "./banco-imagens-editor";
import { BancoImagensPreview } from "./banco-imagens-preview";
export function BancoImagensForm({ admin = false }: {
    admin?: boolean;
}) {
    const { me } = useMe();
    const allowed = !!me?.grupos.some(g => g === AD_GROUPS.SUPORTE || g === AD_GROUPS.MARKETING);
    const state = useBancoImagens(admin, allowed);
    const [preview, setPreview] = useState<Imagem | null>(null);
    const [editor, setEditor] = useState<{
        item: Imagem | null;
    } | null>(null);
    const [remove, setRemove] = useState<Imagem | null>(null);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<{
        error: boolean;
        text: string;
    } | null>(null);
    async function run(action: () => Promise<unknown>, success: string) {
        if (busy)
            return;
        setBusy(true);
        setMessage(null);
        try {
            await action();
            setMessage({ error: false, text: success });
            state.refresh();
        }
        catch {
            setMessage({ error: true, text: "Não foi possível concluir a operação." });
        }
        finally {
            setBusy(false);
        }
    }
    async function save(data: FormData) {
        setBusy(true);
        try {
            await api.salvar(editor?.item?.ID_IMAGEM ?? null, data);
            setEditor(null);
            state.refresh();
            setMessage({ error: false, text: "Imagem salva." });
        }
        finally {
            setBusy(false);
        }
    }
    const download = (item: Imagem) => run(() => api.baixar(item.ID_IMAGEM, item.NM_ARQUIVO), "Download iniciado.");
    if (!allowed)
        return <Alert variant="error">Você não possui acesso ao Banco de Imagens.</Alert>;
    const pagination = state.list?.pagination;
    return <div className="space-y-5">
 {admin && !state.writes && <Alert variant="warning">Modo de consulta: gravações desabilitadas no servidor.</Alert>}
 {state.error && <Alert variant="error">{state.error} <Button variant="outline" onClick={state.refresh}>Tentar novamente</Button></Alert>}
 {message && <Alert variant={message.error ? "error" : "success"}>{message.text}</Alert>}
 <BancoImagensFilters filters={state.filters} categories={state.categories} admin={admin} update={state.update} clear={state.clear} onNew={() => setEditor({ item: null })} writes={state.writes && !busy}/>
 <p className="text-sm text-slate-600">{pagination?.total ?? 0} imagens encontradas</p>
 {state.loading ? <p role="status">Carregando imagens...</p> : !state.list?.items.length ? <EmptyState title="Nenhuma imagem encontrada" description="Ajuste os filtros ou faça uma nova busca."/> :
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{state.list.items.map(item => <BancoImagensCard key={item.ID_IMAGEM} item={item} admin={admin} writes={state.writes} busy={busy} preview={() => setPreview(item)} download={() => void download(item)} edit={() => setEditor({ item })} change={kind => void run(() => kind === "status" ? api.status(item.ID_IMAGEM, item.ST_ATIVO === "S" ? "N" : "S") : api.destaque(item.ID_IMAGEM, item.ST_DESTAQUE === "S" ? "N" : "S"), "Imagem atualizada.")} remove={() => setRemove(item)}/>)}</div>}
 {pagination && pagination.totalPaginas > 1 && <nav aria-label="Paginação" className="flex items-center justify-end gap-3"><Button variant="outline" disabled={state.loading || !pagination.temAnterior} onClick={() => state.update({ pagina: pagination.pagina - 1 })}>Anterior</Button><span>Página {pagination.pagina} de {pagination.totalPaginas}</span><Button variant="outline" disabled={state.loading || !pagination.temProxima} onClick={() => state.update({ pagina: pagination.pagina + 1 })}>Próxima</Button></nav>}
 <p className="text-xs text-slate-500">Utilize apenas materiais oficiais disponibilizados pela área de Comunicação e Marketing.</p>
 {preview && <BancoImagensPreview item={preview} close={() => setPreview(null)} download={() => void download(preview)} busy={busy}/>}
 {editor && <BancoImagensEditor item={editor.item} categories={state.categories} close={() => setEditor(null)} save={save} busy={busy}/>}
 {remove && <Modal open title="Excluir imagem" appearance="intranet" eyebrow="Banco de Imagens" description="Confirme a exclusão definitiva do material." size="md" onClose={() => { if (!busy)
        setRemove(null); }} footer={<><Button variant="outline" disabled={busy} onClick={() => setRemove(null)}>Cancelar</Button><Button variant="danger" loading={busy} loadingText="Excluindo..." onClick={() => void run(async () => { await api.excluir(remove.ID_IMAGEM); setRemove(null); }, "Imagem excluída.")}>Excluir definitivamente</Button></>}><ModalSection title="Atenção"><Alert variant="warning">A imagem <strong>{remove.NM_TITULO}</strong> e seu histórico de downloads serão excluídos. Esta ação não pode ser desfeita.</Alert></ModalSection></Modal>}
 </div>;
}
