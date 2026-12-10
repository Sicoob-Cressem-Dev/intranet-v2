"use client";

import { Suspense, type ReactNode } from "react";
import { configTesteReembolso } from "@/src/components/reembolso/reembolso-modo-teste";
import { EmptyState } from "@/src/components/ui/empty-state";
import { ModoTesteLocal } from "./modo-teste-local";

const origem = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");

const config =
  origem === configTesteReembolso.origem ? configTesteReembolso : undefined;

export function EntradaTesteLocal({ children }: { children: ReactNode }) {
  if (!config) return <>{children}</>;

  return (
    <Suspense fallback={<EmptyState title="Validando sessão..." />}>
      <ModoTesteLocal config={config}>{children}</ModoTesteLocal>
    </Suspense>
  );
}
