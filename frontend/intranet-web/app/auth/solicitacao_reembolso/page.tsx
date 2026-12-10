import type { Metadata } from "next";
import { FaFileInvoiceDollar } from "react-icons/fa";
import { PageHeader } from "@/src/components/ui/page-header";
import { CadastroReembolsoForm } from "@/src/components/reembolso/cadastro-reembolso.form";
import { PainelReembolsoTeste } from "@/src/components/reembolso/reembolso-modo-teste";

export const metadata: Metadata = {
  title: "Solicitação de Reembolso V2",
  description: "Cadastre uma solicitação de reembolso de despesas.",
};

export default function CadastroReembolsoPage() {
  return (
    <div className="min-w-0 p-4 sm:p-6 lg:p-8">
      <PageHeader
        title="Solicitação de Reembolso V2"
        description="Informe o beneficiário, o período e as despesas com seus comprovantes."
        icon={<FaFileInvoiceDollar size={16} />}
        backHref="/auth/home"
      />

      <PainelReembolsoTeste />

      <div className="mt-6">
        <CadastroReembolsoForm />
      </div>
    </div>
  );
}
