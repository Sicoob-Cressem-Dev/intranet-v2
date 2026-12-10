import type { Metadata } from "next";
import { FaBullhorn } from "react-icons/fa";
import { PainelPatrocinioTeste } from "@/src/components/patrocinio/patrocinio-modo-teste";
import { SolicitacaoPatrocinioForm } from "@/src/components/patrocinio/solicitacao-patrocinio.form";
import { PageHeader } from "@/src/components/ui/page-header";

export const metadata: Metadata = {
  title: "Solicitação de Patrocínio",
  description: "Preencha os dados do evento e do apoio solicitado.",
};

export default function SolicitacaoPatrocinioPage() {
  return (
    <div className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Solicitação de Patrocínio"
        description="Informe os dados do evento, o apoio solicitado e os anexos."
        icon={<FaBullhorn size={16} />}
        backHref="/auth/home"
      />

      <PainelPatrocinioTeste />
      <SolicitacaoPatrocinioForm />
    </div>
  );
}
