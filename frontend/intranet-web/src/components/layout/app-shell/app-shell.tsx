import type { ReactNode } from "react";

import { Sidebar } from "../sidebar/sidebar";
import { Footer } from "../footer/footer";

interface AppShellProps {
  children: ReactNode;
}

export function AppShell({
  children,
}: AppShellProps) {
  return (
    <div className="flex min-h-screen items-start bg-gray-100">
      <Sidebar />

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <main className="min-w-0 flex-1 overflow-x-auto">
          {children}
        </main>

        <Footer />
      </div>
    </div>
  );
}