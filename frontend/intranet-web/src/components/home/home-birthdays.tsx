import Link from "next/link";

import {
  FaBirthdayCake,
  FaPhone,
} from "react-icons/fa";

import type {
  Birthday,
  LoadState,
} from "@/src/types/home.types";

import { HomeQueryState } from "./home-query-state";

interface HomeBirthdaysProps {
  state: LoadState<Birthday[]>;
  retry: () => void;
  canViewAll: boolean;
}

export function HomeBirthdays({
  state,
  retry,
  canViewAll,
}: HomeBirthdaysProps) {
  const people =
    state.status === "ready" ? state.data : [];

  return (
    <section className="overflow-hidden rounded-[28px] border border-third/20 bg-white shadow-[0_10px_30px_rgba(16,24,40,0.05)]">

      {/* Cabeçalho */}
      <div className="border-b border-[#EAECF0] bg-linear-to-br from-third/12 to-secondary/10 px-6 py-5">
        <div className="flex items-center justify-between gap-3">

          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-third text-[#3B3B3B]">
              <FaBirthdayCake
                aria-hidden="true"
                className="h-5 w-5"
              />
            </div>

            <div>
              <h2 className="text-lg font-semibold text-(--title)">
                Aniversariantes do dia
              </h2>

              <p className="text-sm text-(--paragraph)">
                Confira quem está comemorando hoje.
              </p>
            </div>
          </div>

          {canViewAll && (
            <Link
              href="/auth/aniversariantes"
              className="shrink-0 text-sm font-semibold text-primary transition hover:opacity-80 focus-visible:outline-2 focus-visible:outline-primary"
            >
              Ver todos
            </Link>
          )}

        </div>
      </div>

      {/* Conteúdo */}
      <div className="p-6">
        <HomeQueryState
          status={state.status}
          retry={retry}
        >
          {people.length === 0 ? (
            <div
              role="status"
              className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#D0D5DD] bg-[#FAFAFA] px-4 py-10 text-center"
            >
              <FaBirthdayCake
                aria-hidden="true"
                className="mb-3 h-12 w-12 text-third"
              />

              <p className="text-base font-semibold text-(--title)">
                Nenhum aniversariante hoje
              </p>

              <p className="mt-1 text-sm text-(--paragraph)">
                Não há aniversariantes para exibir nesta data.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {people.map((person, index) => (
                <li
                  key={`${person.NOME}-${person.SETOR}-${index}`}
                  className="flex items-center gap-3 rounded-2xl border border-[#EAECF0] bg-white p-4 transition-colors hover:bg-third/5"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-third/15 text-third">
                    <FaBirthdayCake
                      aria-hidden="true"
                      className="h-5 w-5"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="wrap-break-word text-sm font-semibold text-(--title)">
                      {person.NOME}
                    </p>

                    <p className="mt-1 text-xs text-(--paragraph)">
                      {person.SETOR}
                    </p>

                    {person.RAMAL && (
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-(--text-darken)">
                        <FaPhone aria-hidden="true" />

                        <span>
                          Ramal: {person.RAMAL}
                        </span>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </HomeQueryState>
      </div>
    </section>
  );
}