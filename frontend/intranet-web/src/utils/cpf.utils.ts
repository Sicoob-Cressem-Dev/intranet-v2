export function normalizarCpf(valor: string): string {
  return valor.replace(/\D/g, "").slice(0, 11);
}

export function formatarCpf(valor: string): string {
  return normalizarCpf(valor)
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3}\.\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, "$1-$2");
}
