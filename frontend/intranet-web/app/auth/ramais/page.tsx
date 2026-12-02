import { FaPhoneAlt } from "react-icons/fa";
import { PageHeader } from "@/src/components/ui/page-header";
import { RamaisForm } from "@/src/components/ramais/ramais.form";

export default function RamaisPage() {
  return (
    <main className="p-6 lg:p-8">
      <PageHeader
        title="Ramais"
        description="Consulte os ramais e os contatos dos colaboradores."
        icon={<FaPhoneAlt size={16} />}
        backHref="/"
      />
      <div className="mt-6">
        <RamaisForm />
      </div>
    </main>
  );
}
