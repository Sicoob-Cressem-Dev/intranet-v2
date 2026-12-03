
"use client";

import Image from "next/image";
import Link from "next/link";

import { FaBars } from "react-icons/fa";
import { ChevronRight } from "lucide-react";

import {
  HOME_NAVIGATION,
  AVAILABLE_ROUTES,
} from "@/src/config/navigation.config";

interface SidebarHeaderProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export function SidebarHeader({
  isOpen,
  onToggle,
  onClose,
}: SidebarHeaderProps) {
  const homeAvailable = AVAILABLE_ROUTES.has(
    HOME_NAVIGATION.href,
  );

  const logoClassName = isOpen
    ? "flex min-w-0 flex-1 items-center"
    : "flex items-center justify-center";

  const logo = isOpen ? (
    <div className="relative h-[10vh] w-full">
      <Image
        src="/logo.png"
        alt="Sicoob Cressem"
        fill
        sizes="220px"
        className="object-contain"
        priority
      />
    </div>
  ) : (
    <Image
      src="/logo-icon.png"
      alt="Sicoob Cressem"
      width={48}
      height={48}
      className="h-12 w-12 object-contain"
    />
  );

  const logoContent = homeAvailable ? (
    <Link
      href={HOME_NAVIGATION.href}
      onClick={onClose}
      className={logoClassName}
      title="Ir para a Home"
    >
      {logo}
    </Link>
  ) : (
    <div className={logoClassName}>
      {logo}
    </div>
  );

  return (
    <div className="border-b border-white/10">
      <div
        className={`flex items-center ${
          isOpen
            ? "justify-between px-5 py-5"
            : "justify-center px-3 py-5"
        }`}
      >
        {isOpen ? (
          <>
            {logoContent}

            <button
              type="button"
              onClick={onToggle}
              aria-label="Recolher menu"
              aria-expanded={isOpen}
              title="Recolher menu"
              className="ml-3 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <ChevronRight
                size={18}
                className="rotate-180 text-slate-200"
                aria-hidden="true"
              />
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center gap-6">
            {logoContent}

            <button
              type="button"
              onClick={onToggle}
              aria-label="Expandir menu"
              aria-expanded={isOpen}
              title="Expandir menu"
              className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <FaBars
                size={18}
                className="text-slate-200"
                aria-hidden="true"
              />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
