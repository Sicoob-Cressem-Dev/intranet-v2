import { Badge } from "@/src/components/ui/badge";
import type { DataTableColumn } from "@/src/components/ui/data-table";
import type { ReembolsoResumo } from "@/src/types/reembolso.types";
import { formatarDataReembolso } from "./reembolso.utils";

export const statusReembolso = [
  {
    value: "Pendente Funcionario",
    label: "Pendente do funcionário",
    variant: "warning",
  },
  {
    value: "Pendente Financeiro",
    label: "Pendente do Financeiro",
    variant: "warning",
  },
  {
    value: "Pendente Gerencia",
    label: "Pendente da Gerência",
    variant: "info",
  },
  {
    value: "Pendente Gerencia Superior",
    label: "Pendente da Gerência Superior",
    variant: "info",
  },
  {
    value: "Pendente Diretoria",
    label: "Pendente da Diretoria",
    variant: "info",
  },
  { value: "Aprovado", label: "Aprovado", variant: "success" },
  { value: "Reprovado", label: "Reprovado", variant: "danger" },
] as const;

export function chaveStatus(status: string | null): string {
  return status?.trim().toUpperCase() ?? "";
}

export function CpfReembolso({ final }: { final: string | null }) {
  if (!final) return "—";

  return (
    <>
      <span aria-hidden="true">
        ***.***.*{final.slice(0, 2)}-{final.slice(2)}
      </span>
      <span className="sr-only">CPF termina em {final}</span>
    </>
  );
}

export function StatusReembolso({
  status,
  concluido,
}: Pick<ReembolsoResumo, "status" | "concluido">) {
  const situacao = statusReembolso.find(
    ({ value }) => chaveStatus(value) === chaveStatus(status),
  );

  return (
    <div className="flex min-w-32 flex-wrap gap-1">
      <Badge variant={situacao?.variant}>
        {situacao?.label ?? (status || "Sem status")}
      </Badge>
      {concluido && <Badge>Concluído</Badge>}
    </div>
  );
}

export const colunasReembolso: DataTableColumn<ReembolsoResumo>[] = [
  {
    key: "nome",
    header: "Funcionário",
    render: ({ id, nome }) => (
      <div className="min-w-32">
        <span className="block font-semibold text-slate-900">
          {nome || "—"}
        </span>
        <span className="text-xs text-slate-500">Nº {id}</span>
      </div>
    ),
  },
  {
    key: "cpf",
    header: "CPF",
    className: "whitespace-nowrap",
    render: ({ cpfFinal }) => <CpfReembolso final={cpfFinal} />,
  },
  { key: "cidade", header: "Cidade", render: ({ cidade }) => cidade || "—" },
  {
    key: "abertura",
    header: "Abertura",
    className: "whitespace-nowrap",
    render: ({ dataAbertura }) => formatarDataReembolso(dataAbertura),
  },
  {
    key: "ida",
    header: "Ida",
    className: "whitespace-nowrap",
    render: ({ dataIda }) => formatarDataReembolso(dataIda),
  },
  {
    key: "volta",
    header: "Volta",
    className: "whitespace-nowrap",
    render: ({ dataVolta }) => formatarDataReembolso(dataVolta),
  },
  {
    key: "status",
    header: "Status",
    render: ({ status, concluido }) => (
      <StatusReembolso status={status} concluido={concluido} />
    ),
  },
];
