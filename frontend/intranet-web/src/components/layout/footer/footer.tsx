
import Image from "next/image";
import { FaCode, FaCopyright } from "react-icons/fa";

export function Footer() {
  return (
    <footer className="relative mt-10 overflow-hidden border-t border-white/10 bg-linear-to-br from-white via-[#f8fffd] to-[#f3fdf8] shadow-[0_-4px_20px_rgba(0,0,0,0.04)]">
      <div
        aria-hidden="true"
        className="h-1 w-full bg-linear-to-r from-primary via-secondary to-third"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-24 w-72 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
      />

      <div className="relative flex flex-col items-center justify-center gap-3 px-4 py-4 text-center">
        <div className="flex flex-col items-center gap-2">
          <div className="rounded-2xl border border-gray-100 bg-white p-2 shadow-md">
            <Image
              src="/logo-icon.png"
              alt="Sicoob Cressem"
              width={32}
              height={32}
            />
          </div>

          <div className="text-center">
            <h2 className="text-base font-bold text-gray-800">
              Sicoob Cressem
            </h2>

            <div className="mt-1 flex items-center justify-center gap-1 text-xs text-gray-500">
              <FaCode
                className="text-primary"
                aria-hidden="true"
              />

              <span>
                Desenvolvido pelo Departamento de Tecnologia
              </span>
            </div>
          </div>
        </div>

        <div className="text-xs text-gray-400">
          <FaCopyright className="inline-block" aria-label="Copyright" /> 2026 Sicoob Cressem • Versão 2.0
        </div>
      </div>
    </footer>
  );
}
