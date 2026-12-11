import type { Metadata } from "next";
import { FaImages } from "react-icons/fa";
import { PageHeader } from "@/src/components/ui/page-header";
import { BancoImagensForm } from "@/src/components/banco-imagens/banco-imagens.form";

export const metadata: Metadata = {
  title: "Gerenciar Banco de Imagens",
  description: "Cadastre, edite, destaque, ative ou desative os materiais.",
};

export default function BancoImagensAdministracaoPage() {
  return (
    <div className="p-6 lg:p-8">
      <PageHeader
        title="Gerenciar Banco de Imagens"
        description="Cadastre, edite, destaque, ative ou desative os materiais."
        icon={<FaImages size={16} />}
        backHref="/auth/home"
      />
      <div className="mt-6">
        <BancoImagensForm admin={true} />
      </div>
    </div>
  );
}
