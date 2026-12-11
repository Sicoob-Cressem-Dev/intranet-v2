import type { Metadata } from "next";
import { FaImages } from "react-icons/fa";
import { PageHeader } from "@/src/components/ui/page-header";
import { BancoImagensForm } from "@/src/components/banco-imagens/banco-imagens.form";

export const metadata: Metadata = {
  title: "Banco de Imagens",
  description:
    "Consulte, visualize e faça download das imagens oficiais da Cressem.",
};

export default function BancoImagensPage() {
  return (
    <div className="p-6 lg:p-8">
      <PageHeader
        title="Banco de Imagens"
        description="Consulte, visualize e faça download das imagens oficiais da Cressem."
        icon={<FaImages size={16} />}
        backHref="/auth/home"
      />
      <div className="mt-6">
        <BancoImagensForm admin={false} />
      </div>
    </div>
  );
}
