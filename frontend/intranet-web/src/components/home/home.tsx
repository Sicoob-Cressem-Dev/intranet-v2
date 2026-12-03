"use client";

import { useMe } from "@/src/hooks/use-me";
import { useHome } from "@/src/hooks/use-home";
import { getAvailableScreens } from "@/src/utils/navigation.utils";
import { UserInfo } from "@/src/components/layout/user-info/user-info";

import { HomeSearch } from "./home-search";
import { HomeQuickActions } from "./home-quick-actions";
import { HomeFrequentAccess } from "./home-frequent-access";
import { HomeBirthdays } from "./home-birthdays";
import { HomeAccessChart } from "./home-access-chart";

export function Home() {
  const { me } = useMe();
  const { birthdays, weekly, frequent } = useHome();

  if (!me) return null;

  const screens = getAvailableScreens(me.grupos);

  const canViewAllBirthdays = screens.some(
    (screen) => screen.href === "/auth/aniversariantes",
  );

  return (
    <div className="min-h-full bg-linear-to-b from-white via-white to-[#F6FBFA] p-6 lg:p-8">
      <div className="mx-auto w-full space-y-6">

        {/* Cabeçalho */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">
              Intranet
            </h1>

            <p className="mt-1 text-sm text-gray-600">
              Central de acesso rápido aos módulos.
            </p>
          </div>

          <UserInfo />
        </header>

        {/* Busca por telas */}
        <HomeSearch screens={screens} />

        {/* Conteúdo principal */}
        <section className="grid grid-cols-1 items-start gap-6 xl:grid-cols-3">

          {/* Coluna esquerda */}
          <div className="min-w-0 space-y-6 xl:col-span-2">
            <HomeQuickActions groups={me.grupos} />

            <HomeFrequentAccess
              groups={me.grupos}
              {...frequent}
            />
          </div>

          {/* Coluna direita */}
          <div className="min-w-0 space-y-6">
            <HomeBirthdays
              {...birthdays}
              canViewAll={canViewAllBirthdays}
            />

            <HomeAccessChart {...weekly} />
          </div>

        </section>
      </div>
    </div>
  );
}