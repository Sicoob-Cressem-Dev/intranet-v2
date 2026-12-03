import Link from "next/link";

import {
  FaStar,
  FaMapSigns,
  FaArrowRight,
} from "react-icons/fa";

import {
  EmptyState,
} from "@/src/components/ui/empty-state";

import {
  getFrequentScreens,
} from "@/src/utils/navigation.utils";

import type {
  FrequentPage,
} from "@/src/types/navigation.types";

import type {
  LoadState,
} from "@/src/types/home.types";

import { HomeQueryState } from "./home-query-state";

interface HomeFrequentAccessProps {
  groups: string[];
  state: LoadState<FrequentPage[]>;
  retry: () => void;
}

export function HomeFrequentAccess({
  groups,
  state,
  retry,
}: HomeFrequentAccessProps) {
  const screens =
    state.status === "ready"
      ? getFrequentScreens(state.data, groups)
      : [];

  return (
    <section className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">

      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-fourth text-white">
            <FaStar size={20} />
          </div>

          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Seus acessos frequentes
            </h2>

            <p className="mt-1 text-sm text-gray-600">
              Atalhos organizados automaticamente conforme
              as páginas que você mais utiliza.
            </p>
          </div>
        </div>

        <span className="rounded-full border border-fourth/15 bg-white px-3 py-1.5 text-xs font-semibold text-fourth">
          Personalizado para você
        </span>
      </div>

      {/* Cards */}
      <div className="p-6">
        <HomeQueryState
          status={state.status}
          retry={retry}
        >
          {screens.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {screens.map((screen) => (
                <Link
                  key={screen.href}
                  href={screen.href}
                  className="group flex min-w-0 flex-col rounded-3xl border border-gray-200 bg-linear-to-b from-white to-gray-50 p-4 transition-all hover:border-fourth/30 hover:shadow-md focus-visible:outline-2 focus-visible:outline-fourth"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex size-11 items-center justify-center rounded-2xl bg-fourth/10 text-fourth">
                      <FaMapSigns size={20} />
                    </div>

                    <span className="rounded-full border border-fourth/10 bg-fourth/5 px-2.5 py-1 text-[10px] font-semibold text-fourth">
                      {screen.quantidadeAcessos}{" "}
                      {screen.quantidadeAcessos === 1
                        ? "acesso recente"
                        : "acessos recentes"}
                    </span>
                  </div>

                  <h3 className="mt-4 text-sm font-semibold text-gray-900">
                    {screen.title}
                  </h3>

                  {screen.desc && (
                    <p className="mt-2 flex-1 text-xs text-gray-600">
                      {screen.desc}
                    </p>
                  )}

                  <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-fourth">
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
              icon={<FaStar />}
              title="Nenhum acesso frequente disponível"
              description="Os atalhos aparecem conforme o histórico de utilização."
            />
          )}
        </HomeQueryState>
      </div>
    </section>
  );
}