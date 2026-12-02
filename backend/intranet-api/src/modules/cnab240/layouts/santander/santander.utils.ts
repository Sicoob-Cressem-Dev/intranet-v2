const TAMANHO_REGISTRO_CNAB = 240;

export function alpha(
  valor: string | number | null | undefined,
  tamanho: number
): string {
  const texto = String(valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, "");

  if (texto.length > tamanho) {
    throw new Error(
      `Campo alfanumérico excede ${tamanho} posições.`
    );
  }

  return texto.padEnd(tamanho, " ");
}

export function numeric(
  valor: string | number | null | undefined,
  tamanho: number
): string {
  const texto = String(valor ?? "");

  if (texto && !/^\d+$/.test(texto)) {
    throw new Error(
      "Campo numérico contém caracteres inválidos."
    );
  }

  if (texto.length > tamanho) {
    throw new Error(
      `Campo numérico excede ${tamanho} posições.`
    );
  }

  return texto.padStart(tamanho, "0");
}

export function money(
  valor: number,
  tamanho: number
): string {
  if (
    !Number.isFinite(valor) ||
    valor < 0 ||
    Math.round(valor * 100) !== valor * 100
  ) {
    throw new Error("Valor monetário inválido.");
  }

  const centavos = Math.round(valor * 100);

  if (!Number.isSafeInteger(centavos)) {
    throw new Error("Valor monetário excede o limite seguro.");
  }

  return numeric(String(centavos), tamanho);
}

export function spaces(tamanho: number): string {
  return " ".repeat(tamanho);
}

export function zeros(tamanho: number): string {
  return "0".repeat(tamanho);
}

export function assert240(
  linha: string,
  identificacao: string
): string {
  if (linha.length !== TAMANHO_REGISTRO_CNAB) {
    throw new Error(
      `${identificacao}: esperado 240 posições, ` +
      `recebido ${linha.length}.`
    );
  }

  if (/[^\x20-\x7E]/.test(linha)) {
    throw new Error(
      `${identificacao}: contém caracteres inválidos.`
    );
  }

  return linha;
}
