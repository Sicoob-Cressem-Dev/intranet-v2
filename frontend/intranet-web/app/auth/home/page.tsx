import type { Metadata } from "next";
import { Home } from "@/src/components/home/home";

export const metadata: Metadata = {
  title: "Home V2",
  description: "Central de acesso aos módulos da Intranet Cressem.",
};

export default function HomePage() {
  return <Home />;
}
