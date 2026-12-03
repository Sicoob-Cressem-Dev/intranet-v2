import Link from "next/link";

import {
  FaBolt,
  FaArrowRight,
} from "react-icons/fa";

import {
  getQuickActions,
} from "@/src/config/home.config";

import {
  EmptyState,
} from "@/src/components/ui/empty-state";

export function HomeQuickActions({
  groups,
}: {
  groups: string[];
}) {
  const actions = getQuickActions(groups);

  return (
    <section className="overflow-hidden rounded-3xl border border-primary/10 bg-white shadow-sm">

      {/* Cabeçalho */}
      <div className="flex items-center gap-3 border-b border-gray-100 px-6 py-5">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-white">
          <FaBolt size={20} />
        </div>

        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Comece por aqui
          </h2>

          <p className="mt-1 text-sm text-gray-600">
            Ações comuns para resolver tarefas do dia a dia.
          </p>
        </div>
      </div>

      {/* Cards */}
      <div className="p-6">
        {actions.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {actions.map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="group flex min-w-0 flex-col rounded-3xl border border-gray-200 bg-linear-to-b from-white to-gray-50 p-5 transition-all hover:border-primary/30 hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <action.icon size={20} />
                  </div>

                  {"badge" in action && action.badge && (
                    <span className="rounded-full bg-secondary/10 px-2.5 py-1 text-[10px] font-semibold uppercase text-secondary">
                      {action.badge}
                    </span>
                  )}
                </div>

                <h3 className="mt-4 text-sm font-semibold text-gray-900">
                  {action.title}
                </h3>

                <p className="mt-2 flex-1 text-sm text-gray-600">
                  {action.desc}
                </p>

                <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-primary">
                  Abrir

                  <FaArrowRight
                    size={12}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Nenhum atalho disponível"
            description="Os atalhos são exibidos conforme as permissões do seu perfil."
          />
        )}
      </div>
    </section>
  );
}