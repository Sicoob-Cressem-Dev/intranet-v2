"use client";

import { useState } from "react";
import { FaDownload, FaSearch } from "react-icons/fa";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import {
  DataTable,
  type DataTableColumn,
} from "@/src/components/ui/data-table";
import { SummaryCard } from "@/src/components/ui/summary-card";
import { TablePagination } from "@/src/components/ui/table-pagination";
import { TextInput } from "@/src/components/ui/text-input";
import { AD_GROUPS } from "@/src/config/ad-groups";
import { useMe } from "@/src/hooks/use-me";
import {
  baixarCadernoPatrocinio,
  baixarCsvPatrocinio,
} from "@/src/services/patrocinio.service";
import type {
  LinhaPatrocinio,
  StatusPatrocinio,
} from "@/src/types/patrocinio.types";
import { hasAnyGroup } from "@/src/utils/access-control";
import { useConsultaPatrocinio } from "./hooks/use-consulta-patrocinio";
import { useDownloadPatrocinio } from "./hooks/use-download-patrocinio";
import {
  documentoPatrocinio,
  formatarDataPatrocinio,
  rotulosStatusPatrocinio,
  StatusPatrocinioBadge,
} from "./patrocinio-apresentacao";
import { ModalDetalhePatrocinio } from "./patrocinio-detalhe";

function colunasPatrocinio(
  abrir: (id: number) => void,
): DataTableColumn<LinhaPatrocinio>[] {
  return [
    {
      key: "solicitacao",
      header: "Solicitação",
      render: (linha) => (
        <>
          <strong className="block text-slate-900">
            {linha.nomeFantasia || "—"}
          </strong>
          <span className="text-xs text-slate-500">Nº {linha.id}</span>
        </>
      ),
    },
    {
      key: "documento",
      header: "CPF/CNPJ",
      className: "whitespace-nowrap",
      render: ({ documentoCompleto }) => documentoPatrocinio(documentoCompleto),
    },
    {
      key: "funcionario",
      header: "Funcionário",
      render: (linha) => linha.funcionario || "—",
    },
    { key: "cidade", header: "Cidade", render: (linha) => linha.cidade || "—" },
    {
      key: "abertura",
      header: "Abertura",
      render: (linha) => formatarDataPatrocinio(linha.abertura),
      className: "whitespace-nowrap",
    },
    {
      key: "evento",
      header: "Evento",
      render: (linha) =>
        linha.inicioEvento &&
        linha.fimEvento &&
        linha.inicioEvento !== linha.fimEvento
          ? formatarDataPatrocinio(linha.inicioEvento) +
            " a " +
            formatarDataPatrocinio(linha.fimEvento)
          : formatarDataPatrocinio(linha.inicioEvento),
      className: "whitespace-nowrap",
    },
    {
      key: "status",
      header: "Status",
      render: (linha) => (
        <StatusPatrocinioBadge
          status={linha.status}
          andamento={linha.andamento}
        />
      ),
    },
    {
      key: "acoes",
      header: "Ações",
      render: (linha) => (
        <Button variant="outline" size="sm" onClick={() => abrir(linha.id)}>
          Ver detalhes
        </Button>
      ),
    },
  ];
}

function IndicadorPatrocinio({
  titulo,
  valor,
  ativo,
  onClick,
}: {
  titulo: string;
  valor: string | number;
  ativo: boolean;
  onClick: () => void;
}) {
  return (
    <div className="relative min-w-0">
      <div aria-hidden="true" className="h-full [&>div]:h-full">
        <SummaryCard title={titulo} value={valor} />
      </div>
      <button
        type="button"
        aria-label={titulo + " " + valor}
        aria-pressed={ativo}
        onClick={onClick}
        className={`absolute inset-0 cursor-pointer rounded-2xl transition-colors hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${ativo ? "ring-2 ring-primary" : ""}`}
      />
    </div>
  );
}

function ListaGerenciamentoPatrocinio({
  idInicial,
}: {
  idInicial: number | null;
}) {
  const [idDetalhe, setIdDetalhe] = useState(idInicial);
  const relatorios = useDownloadPatrocinio<"csv" | "caderno">();
  const {
    pesquisa,
    setPesquisa,
    consulta,
    pagina,
    erro,
    carregando,
    atualizar,
    pesquisar,
    filtrar,
    mudarPagina,
    mudarLimite,
  } = useConsultaPatrocinio();
  const totais = new Map(
    pagina?.indicadores.porStatus.map(({ status, quantidade }) => [
      status,
      quantidade,
    ]),
  );
  const status = Object.entries(rotulosStatusPatrocinio) as [
    StatusPatrocinio,
    string,
  ][];
  const indisponivel = carregando ? "…" : "—";

  return (
    <div className="min-w-0 space-y-6">
      <form
        className="rounded-3xl bg-linear-to-r from-primary/8 via-white to-third/10 px-4 py-5 shadow-sm ring-1 ring-slate-100 sm:px-6"
        aria-label="Pesquisar solicitações"
        onSubmit={(event) => {
          event.preventDefault();
          pesquisar();
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <TextInput
              label="Pesquisa geral"
              type="search"
              placeholder="Número, nome, CPF/CNPJ, cidade ou status"
              maxLength={120}
              value={pesquisa}
              onChange={(event) => setPesquisa(event.target.value)}
            />
          </div>
          <Button
            size="lg"
            type="submit"
            icon={<FaSearch />}
            className="self-end"
          >
            Pesquisar
          </Button>
        </div>

        <section
          aria-label="Indicadores por status"
          className="mt-5 grid grid-cols-2 gap-3 xl:grid-cols-4"
        >
          <IndicadorPatrocinio
            titulo="Total de solicitações"
            valor={pagina?.indicadores.total ?? indisponivel}
            ativo={!consulta.status}
            onClick={() => filtrar("")}
          />
          {status.map(
            ([chave, titulo]) =>
              (chave !== "outros" ||
                totais.has(chave) ||
                consulta.status === chave) && (
                <IndicadorPatrocinio
                  key={chave}
                  titulo={titulo}
                  valor={pagina ? (totais.get(chave) ?? 0) : indisponivel}
                  ativo={consulta.status === chave}
                  onClick={() => filtrar(chave)}
                />
              ),
          )}
        </section>
      </form>

      <section
        aria-label="Resultados da pesquisa"
        className="min-w-0 space-y-4 rounded-3xl bg-white px-4 py-5 shadow-sm ring-1 ring-slate-100 sm:px-6"
      >
        {erro ? (
          <Alert variant="error">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {erro}
              <Button size="sm" variant="outline" onClick={pesquisar}>
                Tentar novamente
              </Button>
            </div>
          </Alert>
        ) : (
          <>
            {pagina?.podeExportar && (
              <div className="flex flex-wrap justify-end gap-2">
                {consulta.status === "conselho" && pagina.podeBaixarCaderno && (
                  <Button
                    variant="outline"
                    icon={<FaDownload />}
                    disabled={carregando || relatorios.baixando !== null}
                    loading={relatorios.baixando === "caderno"}
                    loadingText="Montando caderno..."
                    onClick={() =>
                      relatorios.baixar(
                        "caderno",
                        baixarCadernoPatrocinio,
                        `caderno_conselho_${new Date().toISOString().slice(0, 10)}.pdf`,
                        "Não foi possível baixar o Caderno do Conselho.",
                      )
                    }
                  >
                    Baixar Caderno do Conselho
                  </Button>
                )}
                <Button
                  variant="outline"
                  icon={<FaDownload />}
                  disabled={carregando || relatorios.baixando !== null}
                  loading={relatorios.baixando === "csv"}
                  onClick={() =>
                    relatorios.baixar(
                      "csv",
                      (signal) => baixarCsvPatrocinio(consulta, signal),
                      "participacoes_filtradas.csv",
                      "Não foi possível exportar as solicitações.",
                    )
                  }
                >
                  Exportar CSV
                </Button>
              </div>
            )}
            {relatorios.erro && (
              <Alert variant="error">{relatorios.erro}</Alert>
            )}
            <DataTable
              data={pagina?.itens ?? []}
              columns={colunasPatrocinio(setIdDetalhe)}
              getRowKey={(linha) => linha.id}
              loading={carregando}
              emptyMessage="Nenhuma solicitação de patrocínio encontrada."
            />
            <TablePagination
              page={pagina?.page ?? consulta.page}
              pageSize={consulta.limit}
              totalItems={pagina?.total ?? 0}
              onPageChange={mudarPagina}
              onPageSizeChange={mudarLimite}
              disabled={carregando}
              itemLabel="solicitações"
            />
          </>
        )}
      </section>

      {idDetalhe !== null && (
        <ModalDetalhePatrocinio
          key={idDetalhe}
          id={idDetalhe}
          onClose={() => setIdDetalhe(null)}
          onMovimentado={atualizar}
        />
      )}
    </div>
  );
}

export function GerenciamentoPatrocinio({
  idInicial,
}: {
  idInicial: number | null;
}) {
  const { me } = useMe();

  if (
    !me ||
    !hasAnyGroup(me.grupos, [AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO])
  ) {
    return (
      <Alert variant="error">
        Seu usuário não tem acesso ao gerenciamento de patrocínio.
      </Alert>
    );
  }

  return (
    <ListaGerenciamentoPatrocinio
      key={me.username + ":" + idInicial}
      idInicial={idInicial}
    />
  );
}
