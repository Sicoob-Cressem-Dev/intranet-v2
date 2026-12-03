"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FaSearch,
  FaTimes,
  FaArrowRight,
  FaRegCompass,
  FaRegStar,
} from "react-icons/fa";

import { Button } from "@/src/components/ui/button";

import {
  getPinnedScreens,
  searchScreens,
} from "@/src/utils/navigation.utils";

import type {
  NavigationScreen,
} from "@/src/types/navigation.types";

const SUGGESTIONS = [
  "ramais",
  "aniversariantes",
  "reembolso",
  "convênios",
  "arquivos",
];

export function HomeSearch({
  screens,
}: {
  screens: NavigationScreen[];
}) {
  const router = useRouter();

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const results = query.trim()
    ? searchScreens(query, screens)
    : getPinnedScreens(screens);

  const selectedIndex = Math.min(
    activeIndex,
    Math.max(0, results.length - 1),
  );

  useEffect(() => {
    function handleOutside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener(
      "pointerdown",
      handleOutside,
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutside,
      );
    };
  }, []);

  function clear() {
    setQuery("");
    setOpen(false);
    setActiveIndex(0);
    inputRef.current?.focus();
  }

  function selectSuggestion(value: string) {
    setQuery(value);
    setOpen(true);
    setActiveIndex(0);
    inputRef.current?.focus();
  }

  function goTo(screen: NavigationScreen) {
    setOpen(false);
    router.push(screen.href);
  }

  return (
    <div ref={containerRef}>
      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row">

          <div className="min-w-0 flex-1">
            <label
              htmlFor="home-search"
              className="mb-2 block text-xs text-gray-700"
            >
              Busca por telas
            </label>

            <div className="relative">
              <FaSearch
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400"
              />

              <input
                ref={inputRef}
                id="home-search"
                value={query}
                autoComplete="off"
                placeholder="Buscar telas... (ex: ramais, convênios, reembolso)"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setOpen(true);
                  setActiveIndex(0);
                }}
                onFocus={() => {
                  if (query.trim()) setOpen(true);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    setOpen(false);
                  }

                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setOpen(true);

                    setActiveIndex(
                      Math.min(
                        selectedIndex + (open ? 1 : 0),
                        Math.max(0, results.length - 1),
                      ),
                    );
                  }

                  if (event.key === "ArrowUp") {
                    event.preventDefault();

                    setActiveIndex(
                      Math.max(0, selectedIndex - 1),
                    );
                  }

                  if (event.key === "Enter") {
                    event.preventDefault();

                    if (open && results[selectedIndex]) {
                      goTo(results[selectedIndex]);
                    } else {
                      setOpen(true);
                    }
                  }
                }}
                className="h-10 w-full rounded-xl border border-gray-200 py-2 pl-10 pr-10 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />

              {query.trim() && (
                <button
                  type="button"
                  onClick={clear}
                  aria-label="Limpar busca"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-gray-500 hover:bg-gray-50"
                >
                  <FaTimes size={12} />
                </button>
              )}
            </div>

            <div className="mt-2 flex flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() =>
                    selectSuggestion(suggestion)
                  }
                  className="cursor-pointer rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] text-gray-700 hover:bg-white focus-visible:outline-2 focus-visible:outline-primary"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2 lg:pt-6">
            <Button
              onClick={() => {
                setOpen(true);
                inputRef.current?.focus();
              }}
            >
              Buscar
            </Button>

            <Button
              variant="outline"
              onClick={clear}
            >
              Limpar
            </Button>
          </div>
        </div>

        {open && (
          <div className="mt-3 overflow-hidden rounded-2xl border border-gray-200">

            <div className="flex flex-wrap items-center justify-between gap-2 bg-gray-50 px-4 py-2">
              <div
                role="status"
                className="flex items-center gap-2 text-xs text-gray-600"
              >
                {query.trim() ? (
                  <>
                    <FaRegCompass />

                    <span>
                      Resultados para{" "}
                      <strong className="text-gray-900">
                        “{query.trim()}”
                      </strong>
                    </span>
                  </>
                ) : (
                  <>
                    <FaRegStar />
                    Favoritos / Atalhos
                  </>
                )}
              </div>

              <span className="text-xs text-gray-500">
                ↑↓ navegar • Enter abrir • Esc fechar
              </span>
            </div>

            <div className="bg-white">
              {results.map((screen, index) => (
                <button
                  key={screen.href}
                  type="button"
                  onMouseEnter={() =>
                    setActiveIndex(index)
                  }
                  onClick={() => goTo(screen)}
                  className={[
                    "flex w-full cursor-pointer items-start gap-3 border-t border-gray-100 px-4 py-3 text-left",
                    "focus-visible:outline-2 focus-visible:outline-primary",
                    index === selectedIndex
                      ? "bg-secondary/20"
                      : "hover:bg-gray-50",
                  ].join(" ")}
                >
                  <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-gray-50 text-gray-700">
                    <FaArrowRight size={12} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-gray-900">
                        {screen.title}
                      </p>

                      {screen.badge && (
                        <span className="rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[10px] text-primary">
                          {screen.badge}
                        </span>
                      )}

                      <span className="rounded-full border border-gray-200 bg-gray-100 px-2 py-0.5 text-[10px] text-gray-700">
                        {screen.group}
                      </span>
                    </div>

                    {screen.desc && (
                      <p className="mt-1 text-xs text-gray-600">
                        {screen.desc}
                      </p>
                    )}

                    <p className="mt-1 break-all text-[11px] text-gray-500">
                      {screen.href}
                    </p>
                  </div>
                </button>
              ))}

              {results.length === 0 && (
                <div className="flex flex-col items-center justify-center px-6 py-8 text-center">
                  <div className="mb-3 flex size-14 items-center justify-center rounded-full border border-red-100 bg-red-50">
                    <FaSearch
                      size={20}
                      className="text-red-400"
                    />
                  </div>

                  <h3 className="text-sm font-semibold text-gray-900">
                    {query.trim()
                      ? "Nenhuma tela encontrada"
                      : "Nenhum favorito disponível"}
                  </h3>

                  <p className="mt-1 max-w-md text-sm text-gray-500">
                    Somente telas disponíveis para seu
                    perfil são exibidas.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <p className="mt-2 text-xs text-gray-500">
        * Essa busca navega entre as telas disponíveis
        conforme as permissões do usuário logado.
      </p>
    </div>
  );
}