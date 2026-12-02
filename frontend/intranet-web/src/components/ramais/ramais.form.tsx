"use client";
import { useEffect, useMemo, useState } from "react";
import { FaPhoneAlt, FaSyncAlt } from "react-icons/fa";
import { SearchInput } from "../ui/search-input";
import { FilterSelect } from "../ui/filter-select";
import { DataTable, type DataTableColumn } from "../ui/data-table";
import { TablePagination } from "../ui/table-pagination";
import { SummaryCard } from "../ui/summary-card";
import {
  listarRamais,
  type Ramal,
  type RamaisQuery,
} from "@/src/services/ramais.service";

export function RamaisForm() {
  const [ramais, setRamais] = useState<Ramal[]>([]);
  const [busca, setBusca] = useState("");
  const [departamento, setDepartamento] = useState("");
  const [sortBy, setSortBy] =
    useState<NonNullable<RamaisQuery["sortBy"]>>("nome");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const data = await listarRamais({ sortBy, sortOrder });
        if (active) setRamais(data);
      } catch {
        if (active) {
          setRamais([]);
          setError("Não foi possível carregar os ramais. Tente novamente.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [sortBy, sortOrder, reload]);

  const departments = useMemo(
    () =>
      Array.from(
        new Set(
          ramais
            .map((item) => item.DEPARTAMENTO?.trim())
            .filter((value): value is string => Boolean(value)),
        ),
      ).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [ramais],
  );
  const filtered = useMemo(() => {
    const query = busca.trim().toLocaleLowerCase("pt-BR");
    return ramais.filter(
      (item) =>
        (!departamento || item.DEPARTAMENTO?.trim() === departamento) &&
        (!query ||
          [
            item.NOME,
            item.RAMAL,
            item.DEPARTAMENTO,
            item.EMAIL,
            item.LOGIN,
          ].some((value) =>
            String(value ?? "")
              .toLocaleLowerCase("pt-BR")
              .includes(query),
          )),
    );
  }, [ramais, busca, departamento]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );
  const columns: DataTableColumn<Ramal>[] = [
    {
      key: "ramal",
      header: "Ramal",
      className: "font-bold text-[#007f73]",
      render: (item) => item.RAMAL ?? "-",
    },
    {
      key: "nome",
      header: "Nome",
      className: "font-semibold text-slate-800",
      render: (item) => item.NOME || "-",
    },
    {
      key: "departamento",
      header: "Departamento",
      render: (item) => item.DEPARTAMENTO || "-",
    },
    {
      key: "email",
      header: "E-mail",
      render: (item) =>
        item.EMAIL ? (
          <a
            className="break-all text-[#007f73] hover:underline"
            href={`mailto:${item.EMAIL}`}
          >
            {item.EMAIL}
          </a>
        ) : (
          "-"
        ),
    },
    { key: "login", header: "Login", render: (item) => item.LOGIN || "-" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SummaryCard
          title="Ramais cadastrados"
          value={ramais.length}
          icon={<FaPhoneAlt />}
        />
        <SummaryCard title="Resultados da pesquisa" value={filtered.length} />
      </div>
      <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-100">
        <div className="border-b border-slate-100 bg-linear-to-r from-[#00AE9D]/8 via-white to-[#C7D300]/10 px-6 py-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Lista de ramais
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Consulte ramais e contatos dos colaboradores.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReload((v) => v + 1)}
              disabled={loading}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-[#00AE9D]/20 bg-[#00AE9D]/10 px-4 text-sm font-semibold text-[#007f73] hover:bg-[#00AE9D]/15 disabled:opacity-50"
            >
              <FaSyncAlt /> Atualizar
            </button>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <div className="xl:col-span-2">
              <SearchInput
                value={busca}
                onChange={(value) => {
                  setBusca(value);
                  setPage(1);
                }}
                placeholder="Buscar por nome, ramal, e-mail..."
                label="Buscar ramais"
              />
            </div>
            <FilterSelect
              label="Departamento"
              value={departamento}
              onChange={(value) => {
                setDepartamento(value);
                setPage(1);
              }}
              options={[
                { value: "", label: "Todos os departamentos" },
                ...departments.map((value) => ({ value, label: value })),
              ]}
            />
            <FilterSelect
              label="Ordenar por"
              value={sortBy}
              onChange={(value) => {
                setSortBy(value as NonNullable<RamaisQuery["sortBy"]>);
                setPage(1);
              }}
              options={[
                { value: "nome", label: "Nome" },
                { value: "ramal", label: "Ramal" },
                { value: "departamento", label: "Departamento" },
              ]}
            />
          </div>
          <div className="mt-3 max-w-xs">
            <FilterSelect
              label="Sentido da ordenação"
              value={sortOrder}
              onChange={(value) => {
                setSortOrder(value as "asc" | "desc");
                setPage(1);
              }}
              options={[
                { value: "asc", label: "Crescente" },
                { value: "desc", label: "Decrescente" },
              ]}
            />
          </div>
        </div>
        <div className="px-6 py-5">
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}
          <DataTable
            data={visible}
            columns={columns}
            getRowKey={(item) => item.ID}
            loading={loading}
            emptyMessage={
              error
                ? "Falha ao consultar os ramais."
                : "Nenhum ramal encontrado."
            }
          />
          <div className="mt-6">
            <TablePagination
              page={currentPage}
              pageSize={pageSize}
              totalItems={filtered.length}
              disabled={loading}
              itemLabel="ramais"
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
