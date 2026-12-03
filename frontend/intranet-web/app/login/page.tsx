
import type { Metadata } from "next";

import { LoginForm } from "@/src/components/auth/login-form";
import { LoginCarousel } from "@/src/components/auth/login-carousel";

export const metadata: Metadata = {
  title: "Login V2",
  description:
    "Acesse a plataforma Intranet do Sicoob Cressem.",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-screen bg-white">
      <LoginForm />
      <LoginCarousel />
    </main>
  );
}
