import {
  FaFileInvoiceDollar,
  FaDesktop,
  FaFolderOpen,
  FaHandshake,
  FaPhone,
} from "react-icons/fa";
import { getAvailableScreens } from "@/src/utils/navigation.utils";

const QUICK_ACTIONS = [
  {
    href: "/auth/solicitacao_reembolso",
    title: "Solicitação de Reembolso",
    desc: "Abra ou acompanhe solicitações de despesas e viagens.",
    icon: FaFileInvoiceDollar,
    badge: "mais usado",
  },
  {
    href: "/auth/links_uteis",
    title: "Consultar telas",
    desc: "Encontre rapidamente todas as telas da intranet em um só lugar.",
    icon: FaDesktop,
  },
  {
    href: "/auth/conversor_arquivos",
    title: "Gerenciar arquivos",
    desc: "Converter, juntar PDFs e aplicar marca d’água.",
    icon: FaFolderOpen,
  },
  {
    href: "/auth/gerenciamento_convenio_odonto",
    title: "Consultar convênios",
    desc: "Acesse as opções de convênio e gerenciamento disponível.",
    icon: FaHandshake,
  },
  {
    href: "/auth/ramais",
    title: "Consultar ramais",
    desc: "Encontre os contatos internos dos funcionários.",
    icon: FaPhone,
  },
] as const;

export function getQuickActions(userGroups: readonly string[]) {
  const available = new Set(
    getAvailableScreens(userGroups).map((screen) => screen.href),
  );
  return QUICK_ACTIONS.filter((action) => available.has(action.href));
}
