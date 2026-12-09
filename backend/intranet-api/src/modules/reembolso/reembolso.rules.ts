import { AppError } from "../../shared/errors/app-error";
import type { AuthTokenPayload } from "../auth/auth.types";
import type {
  AprovadoresReembolso,
  FuncionarioReembolso,
  ReembolsoInput,
  SolicitacaoParaDecisao,
} from "./reembolso.types";

export const REEMBOLSO_RULES = {
  valorKmCentavos: 77,
  banco: "756",
  agencia: "4317",
  maxComprovanteBytes: 5 * 1024 * 1024,
  maxDespesas: 20,
  idDiretoriaPadrao: 94,
  idDiretoriaAlternativa: 93,
} as const;

export function normalizarTextoReembolso(texto: string | null | undefined) {
  return (
    texto
      ?.trim()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/\s+/g, " ")
      .toUpperCase() ?? ""
  );
}

export function usuarioAbriuSolicitacao(
  atual: Pick<SolicitacaoParaDecisao, "loginAbertura" | "nomeAbertura">,
  user: AuthTokenPayload,
) {
  const login = atual.loginAbertura?.trim().toUpperCase();
  if (login) return login === user.sub.trim().toUpperCase();

  const nome = normalizarTextoReembolso(atual.nomeAbertura);
  return Boolean(nome && nome === normalizarTextoReembolso(user.nome_completo));
}

export function calcularDespesas(despesas: ReembolsoInput["despesas"]) {
  return despesas.map((despesa) => {
    const centavos =
      despesa.tipo === "KMS"
        ? Number(
            (BigInt(Math.round(despesa.quilometros! * 100)) *
              BigInt(REEMBOLSO_RULES.valorKmCentavos) +
              50n) /
              100n,
          )
        : Math.round(despesa.valor! * 100);
    if (!Number.isSafeInteger(centavos) || centavos <= 0) {
      throw new AppError(400, "O valor calculado da despesa é inválido.");
    }
    const valor = centavos / 100;
    const descricao =
      despesa.tipo === "KMS"
        ? `${despesa.descricao}\n${despesa.quilometros} KM's x ${(REEMBOLSO_RULES.valorKmCentavos / 100).toFixed(2)} R$ = ${valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
        : despesa.descricao;
    if (descricao.length > 400)
      throw new AppError(
        400,
        "Reduza a descrição da despesa para incluir o cálculo de quilometragem.",
      );
    return { tipo: despesa.tipo, descricao, valor };
  });
}

function nivel(value: FuncionarioReembolso["NM_NIVEL"]): string {
  const text = normalizarTextoReembolso(value);
  if (text.includes("GERENCIA") && text.includes("SUPERIOR"))
    return "GERENCIA SUPERIOR";
  if (text.includes("GERENCIA")) return "GERENCIA";
  if (text.includes("DIRETOR")) return "DIRETORIA";
  return "FUNCIONARIO";
}

// Mantém a escala e os dois identificadores de diretoria da implementação atual.
export async function resolverAprovadores(
  funcionario: FuncionarioReembolso,
  buscarSuperior: (id: number) => Promise<FuncionarioReembolso | null>,
): Promise<AprovadoresReembolso> {
  const resultado: AprovadoresReembolso = {
    idSolicitante: funcionario.ID_FUNCIONARIO,
    idGerencia: null,
    idGerenciaSuperior: null,
    idDiretoria: null,
  };
  const nivelSolicitante = nivel(funcionario.NM_NIVEL);
  if (nivelSolicitante === "DIRETORIA") {
    resultado.idDiretoria =
      funcionario.ID_FUNCIONARIO === REEMBOLSO_RULES.idDiretoriaPadrao
        ? REEMBOLSO_RULES.idDiretoriaAlternativa
        : REEMBOLSO_RULES.idDiretoriaPadrao;
    return resultado;
  }
  let proximoId = funcionario.CD_GERENCIA;
  const visitados = new Set([funcionario.ID_FUNCIONARIO]);
  for (
    let passo = 1;
    proximoId && !visitados.has(proximoId) && passo <= 20;
    passo++
  ) {
    visitados.add(proximoId);
    const superior = await buscarSuperior(proximoId);
    if (!superior) break;
    const nivelSuperior = nivel(superior.NM_NIVEL);
    if (nivelSuperior === "DIRETORIA") {
      resultado.idDiretoria = superior.ID_FUNCIONARIO;
      break;
    }
    if (nivelSuperior.startsWith("GERENCIA")) {
      if (nivelSolicitante === "FUNCIONARIO" && passo === 1) {
        resultado.idGerencia = superior.ID_FUNCIONARIO;
      } else if (
        resultado.idGerenciaSuperior === null &&
        (nivelSolicitante === "GERENCIA" || resultado.idGerencia !== null)
      ) {
        resultado.idGerenciaSuperior = superior.ID_FUNCIONARIO;
      }
    }
    proximoId = superior.CD_GERENCIA;
  }
  return resultado;
}
