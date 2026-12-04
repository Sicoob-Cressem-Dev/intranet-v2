"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { LogOut, Triangle, UserRound } from "lucide-react";
import { useMe } from "@/src/hooks/use-me";
import { UserProfile } from "./user-profile";

export function UserInfo() {
  const { me, isAuthenticated, signOut } = useMe();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const logoutRef = useRef(false);
  const menuId = useId();

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target)
      )
        setMenuOpen(false);
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  async function handleLogout() {
    if (logoutRef.current) return;
    logoutRef.current = true;
    setLoggingOut(true);
    setLogoutError(false);
    try {
      await signOut();
      // AuthGuard redireciona somente quando a sessão está encerrada.
    } catch {
      // AuthGuard apresenta o estado de erro e permite nova tentativa.
      setLogoutError(true);
    } finally {
      logoutRef.current = false;
      setLoggingOut(false);
    }
  }

  if (!isAuthenticated || !me) return null;
  const displayName = me.nome_completo.trim() || me.username;

  return (
    <>
      <div
        ref={menuRef}
        className="relative flex min-w-0 items-center gap-3 text-left"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setMenuOpen(false);
        }}
      >
        <div className="hidden min-w-0 sm:block">
          <p className="wrap-break-word text-sm font-semibold text-slate-900">
            {displayName}
          </p>
          <p className="text-xs text-slate-500">{me.username}</p>
          <Image src="/logo-icon.png" alt="Sicoob" width={30} height={30} />
        </div>
        <Image
          src="/user-default.png"
          alt=""
          width={44}
          height={44}
          className="size-11 shrink-0 rounded-full object-cover"
        />
        <button
          ref={triggerRef}
          type="button"
          aria-label="Menu do usuário"
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? menuId : undefined}
          onClick={() => setMenuOpen((previous) => !previous)}
          className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Triangle
            aria-hidden="true"
            fill="currentColor"
            className={`size-3 text-slate-900 transition-transform motion-reduce:transition-none ${menuOpen ? "" : "rotate-180"}`}
          />
        </button>
        {menuOpen && (
          <div
            id={menuId}
            className="absolute right-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="border-b border-slate-100 px-4 py-3">
              <p className="wrap-break-word text-sm font-semibold text-slate-900">
                {displayName}
              </p>
              <p className="wrap-break-word text-xs text-slate-500">
                {me.username}
              </p>
            </div>
            <div className="py-2">
              <button
                type="button"
                onClick={() => {
                  triggerRef.current?.focus();
                  setMenuOpen(false);
                  setProfileOpen(true);
                }}
                className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-sm text-slate-700 hover:bg-secondary/15 focus-visible:bg-secondary/15 focus-visible:outline-none"
              >
                <UserRound aria-hidden="true" className="size-4" /> Perfil do
                usuário
              </button>
              <button
                type="button"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
                className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-sm text-red-600 hover:bg-red-50 focus-visible:bg-red-50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              >
                <LogOut aria-hidden="true" className="size-4" />{" "}
                {loggingOut ? "Saindo..." : "Sair"}
              </button>
              {logoutError && (
                <p role="alert" className="px-4 py-2 text-xs text-red-700">
                  Não foi possível encerrar a sessão. Tente novamente.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
      <UserProfile
        user={me}
        open={profileOpen}
        onClose={() => {
          setProfileOpen(false);
        }}
      />
    </>
  );
}

export default UserInfo;
