import { Button } from "@/src/components/ui/button";
import { Badge } from "@/src/components/ui/badge";
import { bancoImagensApi as api } from "@/src/services/banco-imagens.service";
import type { Imagem } from "@/src/types/banco-imagens.types";

export function BancoImagensCard({
  item,
  admin,
  writes,
  busy,
  preview,
  download,
  edit,
  change,
  remove,
}: {
  item: Imagem;
  admin: boolean;
  writes: boolean;
  busy: boolean;
  preview: () => void;
  download: () => void;
  edit: () => void;
  change: (kind: "status" | "destaque") => void;
  remove: () => void;
}) {
  return (
    <article className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
      <button
        type="button"
        onClick={preview}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-slate-100"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- authenticated Oracle binary endpoint */}
        <img
          src={api.preview(item.ID_IMAGEM)}
          alt={item.NM_TITULO}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        <div className="absolute left-3 top-3 flex gap-2">
          {item.ST_DESTAQUE === "S" && (
            <Badge variant="warning">Destaque</Badge>
          )}
          {item.ST_ATIVO === "N" && <Badge variant="danger">Inativa</Badge>}
        </div>
      </button>
      <div className="space-y-3 p-4">
        <p className="text-xs font-bold uppercase text-primary">
          {item.NM_CATEGORIA}
        </p>
        <h3 className="break-words font-semibold">{item.NM_TITULO}</h3>
        <p className="text-xs text-slate-500">
          {item.NR_LARGURA} × {item.NR_ALTURA} ·{" "}
          {((item.NR_TAMANHO_BYTES ?? 0) / 1048576).toFixed(2)} MiB ·{" "}
          {item.QTD_DOWNLOADS} downloads
        </p>
        <div className="flex gap-2">
          <div className="flex-1">
            <Button fullWidth disabled={busy} onClick={download}>
              Baixar
            </Button>
          </div>
          <Button variant="outline" onClick={preview}>
            Ver
          </Button>
        </div>
        {admin && (
          <div className="flex flex-wrap gap-2 border-t pt-3">
            <Button
              size="sm"
              variant="outline"
              disabled={!writes || busy}
              onClick={() => change("destaque")}
            >
              {item.ST_DESTAQUE === "S" ? "Remover destaque" : "Destacar"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!writes || busy}
              onClick={edit}
            >
              Editar
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!writes || busy}
              onClick={() => change("status")}
            >
              {item.ST_ATIVO === "S" ? "Desativar" : "Ativar"}
            </Button>
            <Button
              size="sm"
              variant="danger"
              disabled={!writes || busy}
              onClick={remove}
            >
              Excluir
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}
