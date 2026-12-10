export function formatarCpfOuCnpj(valor: string | null) {
  if (!valor) return null;

  return valor
    .replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/u, "$1.$2.$3-$4")
    .replace(
      /^([A-Z0-9]{2})([A-Z0-9]{3})([A-Z0-9]{3})([A-Z0-9]{4})([A-Z0-9]{2})$/u,
      "$1.$2.$3/$4-$5",
    );
}
