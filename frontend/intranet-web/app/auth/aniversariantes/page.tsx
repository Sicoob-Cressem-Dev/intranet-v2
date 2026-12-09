import type { Metadata } from "next";
import { FaBirthdayCake } from "react-icons/fa";
import { PageHeader } from "@/src/components/ui/page-header";
import { AniversariantesForm } from "@/src/components/aniversariantes/aniversariantes.form";

export const metadata: Metadata = {
  title: "Aniversariantes V2",
  description: "Consulte os aniversariantes por mês, nome, setor ou ramal.",
};

export default function AniversariantesPage() {
  return (
    <div className="p-6 lg:p-8">
      <PageHeader
        title="Aniversariantes V2"
        description="Consulte os aniversariantes por mês, nome, setor ou ramal."
        icon={<FaBirthdayCake size={16} />}
        backHref="/auth/home"
      />
      <div className="mt-6">
        <AniversariantesForm />
      </div>
    </div>
  );
}
