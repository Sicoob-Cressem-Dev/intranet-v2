import type { Ramal } from "@/src/services/ramais.service";
import type { DataTableColumn } from "../ui/data-table";
import { Badge } from "../ui/badge";

const pending = (label: string) => <Badge variant="danger">{label}</Badge>;

export const ramaisColumns: DataTableColumn<Ramal>[] = [
  {
    key: "ramal",
    header: "Ramal",
    className: "font-bold text-primary",
    render: (item) => item.RAMAL ?? pending("Sem ramal"),
  },
  {
    key: "nome",
    header: "Nome",
    className: "font-semibold text-slate-800",
    render: (item) => item.NOME || "Sem nome",
  },
  {
    key: "departamento",
    header: "Departamento",
    render: (item) => item.DEPARTAMENTO || pending("Sem departamento"),
  },
  {
    key: "email",
    header: "E-mail",
    render: (item) =>
      item.EMAIL_STATUS === "invalid" ? (
        pending("E-mail inválido")
      ) : item.EMAIL && /^[a-z0-9._%+-]+@sicoob\.com\.br$/i.test(item.EMAIL) ? (
        <a
          className="break-all text-primary hover:underline"
          href={`mailto:${item.EMAIL}`}
        >
          {item.EMAIL}
        </a>
      ) : (
        pending(item.EMAIL ? "E-mail inválido" : "Sem e-mail")
      ),
  },
  {
    key: "login",
    header: "Login SISBR",
    render: (item) => item.LOGIN?.toUpperCase() || pending("Sem login"),
  },
];
