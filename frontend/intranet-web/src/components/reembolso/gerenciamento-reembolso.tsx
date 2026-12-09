"use client";

import { useId, useState } from "react";
import { FaSearch } from "react-icons/fa";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import { DataTable } from "@/src/components/ui/data-table";
import { Modal } from "@/src/components/ui/modal";
import { SummaryCard } from "@/src/components/ui/summary-card";
import { TablePagination } from "@/src/components/ui/table-pagination";
import { TextInput } from "@/src/components/ui/text-input";
import {
  chaveStatus,
  colunasReembolso,
  statusReembolso,
} from "./gerenciamento-reembolso.columns";
import { useConsultaReembolso } from "./hooks/use-consulta-reembolso";
import { ReembolsoDetalheConteudo } from "./reembolso-detalhe";
import { estilosReembolso } from "./reembolso-ui.styles";

function IndicadorReembolso({
  title,
  value,
  onClick,
  selected,
}: {
  title: string;
  value: string | number;
  onClick: () => void;
  selected: boolean;
}) {
  const rotuloId = useId();

  return (
    <div className="relative min-w-0">
      <div id={rotuloId} aria-hidden="true" className="h-full [&>div]:h-full">
        <SummaryCard title={title} value={value} />
      </div>
      <button
        type="button"
        aria-labelledby={rotuloId}
        aria-pressed={selected}
        onClick={onClick}
        className={`absolute inset-0 cursor-pointer rounded-2xl transition-colors hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${selected ? "ring-2 ring-primary" : ""}`}
      />
    </div>
  );
}

export function GerenciamentoReembolso({
  idInicial = null,
}: {
  idInicial?: number | null;
}) {
  const [idDetalhe, setIdDetalhe] = useState<number | null>(idInicial);
  const {
    pesquisa,
    setPesquisa,
    statusAplicado,
    carregando,
    pagina,
    erro,
    pesquisar,
    filtrarPorStatus,
    alterarPagina,
    alterarLimite,
    atualizar,
  } = useConsultaReembolso();

  const totaisPorStatus = new Map(
    pagina?.indicadores.porStatus.map(({ status, quantidade }) => [
      chaveStatus(status),
      quantidade,
    ]),
  );
  const valorIndisponivel = carregando ? "…" : "—";

  return (
    <div className={`${estilosReembolso.pagina} min-w-0 space-y-6`}>
      <form
        aria-label="Pesquisar solicitações"
        autoComplete="off"
        className="rounded-3xl bg-linear-to-r from-primary/8 via-white to-third/10 px-4 py-5 shadow-sm ring-1 ring-slate-100 sm:px-6"
        onSubmit={(event) => {
          event.preventDefault();
          if (!carregando) pesquisar();
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <TextInput
              label="Pesquisa geral"
              type="search"
              placeholder="Nome, CPF, cidade ou status"
              maxLength={120}
              value={pesquisa}
              onChange={(event) => setPesquisa(event.target.value)}
            />
          </div>
          <Button
            size="lg"
            type="submit"
            icon={<FaSearch />}
            disabled={carregando}
            className="self-end"
          >
            Pesquisar
          </Button>
        </div>
        <section
          aria-label="Indicadores por status"
          className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4"
        >
          <IndicadorReembolso
            title="Total de solicitações"
            value={pagina?.indicadores.total ?? valorIndisponivel}
            onClick={() => filtrarPorStatus("")}
            selected={!statusAplicado}
          />
          {statusReembolso.map(({ value, label }) => (
            <IndicadorReembolso
              key={value}
              title={label}
              value={
                pagina
                  ? (totaisPorStatus.get(chaveStatus(value)) ?? 0)
                  : valorIndisponivel
              }
              onClick={() => filtrarPorStatus(value)}
              selected={statusAplicado === value}
            />
          ))}
        </section>
      </form>

      <section
        aria-label="Resultados da pesquisa"
        className="min-w-0 rounded-3xl bg-white px-4 py-5 shadow-sm ring-1 ring-slate-100 sm:px-6"
      >
        {erro ? (
          <Alert variant="error">{erro}</Alert>
        ) : (
          <>
            <DataTable
              data={pagina?.items ?? []}
              columns={[
                ...colunasReembolso,
                {
                  key: "acoes",
                  header: "Ações",
                  render: ({ id }) => (
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`Ver detalhes da solicitação nº ${id}`}
                      onClick={() => setIdDetalhe(id)}
                    >
                      Ver detalhes
                    </Button>
                  ),
                },
              ]}
              getRowKey={(item) => item.id}
              loading={carregando}
              emptyMessage="Nenhuma solicitação encontrada."
            />
            {pagina && (
              <div className="mt-6">
                <TablePagination
                  page={pagina.page}
                  pageSize={pagina.limit}
                  totalItems={pagina.total}
                  itemLabel="solicitações"
                  onPageChange={alterarPagina}
                  onPageSizeChange={alterarLimite}
                />
              </div>
            )}
          </>
        )}
      </section>

      <Modal
        open={idDetalhe !== null}
        title={
          idDetalhe === null ? "Solicitação" : `Solicitação nº ${idDetalhe}`
        }
        size="xl"
        appearance="intranet"
        eyebrow="Reembolso de despesas"
        onClose={() => setIdDetalhe(null)}
      >
        {idDetalhe !== null && (
          <ReembolsoDetalheConteudo
            key={idDetalhe}
            id={idDetalhe}
            onAtualizarLista={atualizar}
          />
        )}
      </Modal>
    </div>
  );
}
