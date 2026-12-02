"use client";

import { FaPhoneAlt, FaSyncAlt } from "react-icons/fa";
import { SearchInput } from "../ui/search-input";
import { FilterSelect } from "../ui/filter-select";
import { DataTable } from "../ui/data-table";
import { TablePagination } from "../ui/table-pagination";
import { SummaryCard } from "../ui/summary-card";
import { Button } from "../ui/button";
import { Alert } from "../ui/alert";
import { TextInput } from "../ui/text-input";
import { FilterPanel } from "../ui/filter-panel";
import { SectionCard } from "../ui/section-card";
import { useRamais } from "./hooks/use-ramais";
import { ramaisColumns } from "./ramais.columns";

export function RamaisForm() {
  const {
    ramais,
    filters,
    loading,
    error,
    loaded,
    departments,
    filtered,
    pagination,
    updateFilter,
    clearFilters,
    refetch,
  } = useRamais();
  const count = (value: number) => (!loaded ? (loading ? "..." : "—") : value);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SummaryCard
          title="Ramais cadastrados"
          value={count(ramais.length)}
          icon={<FaPhoneAlt />}
        />
        <SummaryCard
          title="Resultados da pesquisa"
          value={count(filtered.length)}
        />
      </div>
      <SectionCard
        title="Lista de ramais"
        description="Consulte ramais e contatos dos colaboradores."
        actions={
          <Button
            variant="primary"
            size="lg"
            icon={<FaSyncAlt />}
            loading={loading}
            loadingText="Atualizando..."
            onClick={refetch}
          >
            Atualizar
          </Button>
        }
        headerContent={
          <>
            <div className="mt-5">
              <SearchInput
                value={filters.busca}
                onChange={(value) => updateFilter("busca", value)}
                placeholder="Buscar por nome, ramal, e-mail, login..."
                label="Buscar ramais"
              />
            </div>
            <FilterPanel
              description="Refine os resultados da pesquisa."
              onClear={clearFilters}
            >
              <TextInput
                label="Nome"
                value={filters.nome}
                onChange={(event) => updateFilter("nome", event.target.value)}
                placeholder="Buscar por nome"
              />
              <TextInput
                label="Login SISBR"
                value={filters.login}
                onChange={(event) => updateFilter("login", event.target.value)}
                placeholder="Buscar por login"
              />
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600">
                  Departamento
                </span>
                <FilterSelect
                  label="Departamento"
                  value={filters.departamento}
                  onChange={(value) => updateFilter("departamento", value)}
                  options={[
                    { value: "", label: "Todos os departamentos" },
                    ...departments.map((value) => ({ value, label: value })),
                  ]}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600">
                  Ordenar por
                </span>
                <FilterSelect
                  label="Ordenar por"
                  value={filters.sortBy}
                  onChange={(value) => {
                    if (
                      value === "nome" ||
                      value === "ramal" ||
                      value === "departamento"
                    )
                      updateFilter("sortBy", value);
                  }}
                  options={[
                    { value: "nome", label: "Nome" },
                    { value: "ramal", label: "Ramal" },
                    { value: "departamento", label: "Departamento" },
                  ]}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600">
                  Sentido da ordenação
                </span>
                <FilterSelect
                  label="Sentido da ordenação"
                  value={filters.sortOrder}
                  onChange={(value) => {
                    if (value === "asc" || value === "desc")
                      updateFilter("sortOrder", value);
                  }}
                  options={[
                    { value: "asc", label: "Crescente" },
                    { value: "desc", label: "Decrescente" },
                  ]}
                />
              </label>
            </FilterPanel>
          </>
        }
      >
        {error && (
          <div className="mb-5">
            <Alert variant="error">
              {error}
              {loaded && " Exibindo os últimos dados carregados."}
            </Alert>
          </div>
        )}
        {(!error || loaded) && (
          <>
            <DataTable
              data={pagination.visibleItems}
              columns={ramaisColumns}
              getRowKey={(item) => item.ID}
              loading={loading && !loaded}
              emptyMessage="Nenhum ramal encontrado."
            />
            <div className="mt-6">
              <TablePagination
                page={pagination.page}
                pageSize={pagination.pageSize}
                totalItems={pagination.totalItems}
                disabled={loading}
                itemLabel="ramais"
                onPageChange={pagination.setPage}
                onPageSizeChange={pagination.setPageSize}
              />
            </div>
          </>
        )}
      </SectionCard>
    </div>
  );
}
