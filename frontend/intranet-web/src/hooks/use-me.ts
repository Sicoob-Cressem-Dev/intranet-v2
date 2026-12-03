
"use client";

import { useContext } from "react";

import { AuthContext } from "@/src/contexts/auth.context";

export function useMe() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useMe deve ser utilizado dentro de um AuthProvider.",
    );
  }

  return context;
}
