export function normalizarCpf(valor: string): string {
  return valor.replace(/\D/g, "").slice(0, 11);
}

export function formatarCpf(valor: string): string {
  return normalizarCpf(valor)
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3}\.\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3}\.\d{3}\.\d{3})(\d)/, "$1-$2");
}

export function formatarCpfOuCnpj(texto: string): string {
  const valor = texto
    .replace(/[^A-Z0-9]/gi, "")
    .toUpperCase()
    .slice(0, 14);

  if (!/[A-Z]/.test(valor) && valor.length <= 11) {
    return formatarCpf(valor);
  }

  return valor
    .replace(/^(.{2})(.)/, "$1.$2")
    .replace(/^(.{2}\..{3})(.)/, "$1.$2")
    .replace(/^(.{2}\..{3}\..{3})(.)/, "$1/$2")
    .replace(/^(.{2}\..{3}\..{3}\/.{4})(.)/, "$1-$2");
}
