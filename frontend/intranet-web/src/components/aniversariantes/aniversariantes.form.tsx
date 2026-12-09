"use client";

import { FaBirthdayCake, FaCalendarAlt, FaSyncAlt } from "react-icons/fa";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import { EmptyState } from "@/src/components/ui/empty-state";
import { FilterSelect } from "@/src/components/ui/filter-select";
import { SearchInput } from "@/src/components/ui/search-input";
import { SectionCard } from "@/src/components/ui/section-card";
import { SummaryCard } from "@/src/components/ui/summary-card";
import { AniversarianteCard } from "./aniversariante-card";
import { MONTH_OPTIONS, useAniversariantes } from "./hooks/use-aniversariantes";

export function AniversariantesForm() {
  const {
    month,
    setMonth,
    search,
    setSearch,
    annual,
    status,
    total,
    filtered,
    refresh,
  } = useAniversariantes();
  const period = annual ? "Todos os meses" : MONTH_OPTIONS[month - 1].label;
  const loading = status === "loading";

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <SummaryCard
          title="Período consultado"
          value={period}
          icon={<FaCalendarAlt />}
        />
        <SummaryCard
          title="Aniversariantes"
          value={status === "ready" ? total : loading ? "..." : "—"}
          icon={<FaBirthdayCake />}
        />
      </div>
      <SectionCard
        title="Lista de aniversariantes"
        description={
          annual
            ? "Pesquisa em todos os meses do ano."
            : `Aniversariantes de ${period.toLowerCase()}.`
        }
        actions={
          <Button
            icon={<FaSyncAlt />}
            loading={loading}
            loadingText="Carregando..."
            onClick={refresh}
          >
            Atualizar
          </Button>
        }
        headerContent={
          <div className="mt-4 grid gap-4 lg:grid-cols-[280px_1fr]">
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase text-slate-600">
                Mês
              </p>
              <FilterSelect
                label="Mês"
                value={String(month)}
                options={MONTH_OPTIONS}
                disabled={annual}
                onChange={(value) => setMonth(Number(value))}
              />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold uppercase text-slate-600">
                Pesquisa anual
              </p>
              <SearchInput
                value={search}
                onChange={setSearch}
                label="Pesquisar aniversariantes"
                placeholder="Buscar por nome, setor ou ramal..."
              />
            </div>
          </div>
        }
      >
        <div aria-busy={loading}>
          {status === "error" ? (
            <Alert variant="error">
              Não foi possível carregar os aniversariantes. Clique em Atualizar
              para tentar novamente.
            </Alert>
          ) : loading ? (
            <div role="status" className="space-y-3">
              <p className="text-sm text-slate-500">
                Carregando aniversariantes...
              </p>
              {Array.from({ length: 6 }, (_, index) => (
                <div
                  key={index}
                  aria-hidden="true"
                  className="h-16 animate-pulse rounded-2xl bg-slate-100 motion-reduce:animate-none"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              title="Nenhum aniversariante encontrado"
              description="Tente outro mês ou ajuste a pesquisa."
              icon={<FaBirthdayCake />}
            />
          ) : (
            <>
              <p role="status" className="mb-4 text-sm text-slate-500">
                {filtered.length} encontrado(s)
              </p>
              <ul className="space-y-3">
                {filtered.map((person, index) => (
                  <AniversarianteCard
                    key={`${person.NOME}-${person.SETOR}-${person.MES}-${person.DIA}-${index}`}
                    person={person}
                  />
                ))}
              </ul>
            </>
          )}
        </div>
      </SectionCard>
    </div>
  );
}
