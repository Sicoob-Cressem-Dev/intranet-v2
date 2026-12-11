import { useState } from "react";
import { Button } from "@/src/components/ui/button";
import { SearchInput } from "@/src/components/ui/search-input";
import { FilterSelect } from "@/src/components/ui/filter-select";
import type { Categoria, Filtros } from "@/src/types/banco-imagens.types";

const options = (items: [string, string][]) =>
  items.map(([value, label]) => ({ value, label }));

export function BancoImagensFilters({
  filters,
  categories,
  admin,
  update,
  clear,
  onNew,
  writes,
}: {
  filters: Filtros;
  categories: Categoria[];
  admin: boolean;
  update: (p: Partial<Filtros>) => void;
  clear: () => void;
  onNew: () => void;
  writes: boolean;
}) {
  const [search, setSearch] = useState(filters.busca);
  return (
    <section className="space-y-4 rounded-3xl bg-white p-5 shadow-sm">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          update({ busca: search });
        }}
      >
        <div className="min-w-48 flex-1">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Pesquisar por título, descrição, categoria ou palavra-chave"
          />
        </div>
        <Button type="submit">Buscar</Button>
        {admin && (
          <Button type="button" disabled={!writes} onClick={onNew}>
            + Nova imagem
          </Button>
        )}
      </form>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
        <FilterSelect
          label="Categoria"
          value={filters.idCategoria}
          onChange={(idCategoria) => update({ idCategoria })}
          options={[
            { value: "", label: "Todas as categorias" },
            ...categories.map((c) => ({
              value: String(c.ID_CATEGORIA),
              label: c.NM_CATEGORIA,
            })),
          ]}
        />
        <FilterSelect
          label="Orientação"
          value={filters.orientacao}
          onChange={(orientacao) => update({ orientacao })}
          options={options([
            ["", "Todas as orientações"],
            ["HORIZONTAL", "Horizontal"],
            ["VERTICAL", "Vertical"],
            ["QUADRADA", "Quadrada"],
          ])}
        />
        {admin && (
          <FilterSelect
            label="Status"
            value={filters.status}
            onChange={(status) => update({ status })}
            options={options([
              ["TODOS", "Todos os status"],
              ["ATIVOS", "Ativas na vigência"],
              ["INATIVOS", "Inativas"],
            ])}
          />
        )}
        <FilterSelect
          label="Destaque"
          value={filters.destaque}
          onChange={(destaque) => update({ destaque })}
          options={options([
            ["TODOS", "Todas as imagens"],
            ["S", "Em destaque"],
            ["N", "Sem destaque"],
          ])}
        />
        <FilterSelect
          label="Ordenação"
          value={filters.ordenacao}
          onChange={(ordenacao) => update({ ordenacao })}
          options={options([
            ["RECENTES", "Mais recentes"],
            ["ANTIGAS", "Mais antigas"],
            ["TITULO_ASC", "Título A-Z"],
            ["TITULO_DESC", "Título Z-A"],
            ["MAIS_BAIXADAS", "Mais baixadas"],
          ])}
        />
        <Button
          variant="outline"
          onClick={() => {
            setSearch("");
            clear();
          }}
        >
          Limpar filtros
        </Button>
      </div>
    </section>
  );
}
