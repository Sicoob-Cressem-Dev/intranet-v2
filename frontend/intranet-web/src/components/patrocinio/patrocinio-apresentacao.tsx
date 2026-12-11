import { Badge } from "@/src/components/ui/badge";
import type { StatusPatrocinio } from "@/src/types/patrocinio.types";
import { formatarCpfOuCnpj } from "@/src/utils/cpf.utils";

export const rotulosStatusPatrocinio: Record<StatusPatrocinio, string> = {
  gerencia: "Pendente da Gerência",
  marketing: "Pendente do Marketing",
  diretoria: "Pendente da Diretoria",
  conselho: "Pendente do Conselho",
  correcao: "Em correção",
  aprovado: "Aprovado",
  reprovado: "Reprovado",
  outros: "Outros status",
};

const variantes = {
  gerencia: "warning",
  marketing: "warning",
  diretoria: "warning",
  conselho: "warning",
  correcao: "info",
  aprovado: "success",
  reprovado: "danger",
  outros: "neutral",
} as const;

export function StatusPatrocinioBadge({
  status,
  andamento,
}: {
  status: StatusPatrocinio;
  andamento: string | null;
}) {
  const rotulo =
    status === "outros"
      ? andamento || "Sem status"
      : rotulosStatusPatrocinio[status];

  return <Badge variant={variantes[status]}>{rotulo}</Badge>;
}

export function formatarDataPatrocinio(valor: string | null) {
  if (!valor) return "—";

  const [data, hora] = valor.split("T");
  const [ano, mes, dia] = data.split("-");
  const formatada = dia + "/" + mes + "/" + ano;

  return hora ? formatada + " às " + hora.slice(0, 5) : formatada;
}

export function documentoPatrocinio(documento: string | null) {
  return documento ? formatarCpfOuCnpj(documento) : "—";
}
