import { existsSync, readFileSync } from "node:fs";
import { parse } from "dotenv";
import oracledb from "oracledb";
import { z } from "zod";
import type { ReembolsoContexto } from "../../src/modules/reembolso/reembolso.repository";
import { resolverAprovadores } from "../../src/modules/reembolso/reembolso.rules";
import { cpfValido } from "../../src/modules/reembolso/reembolso.schema";
import type { FuncionarioReembolso } from "../../src/modules/reembolso/reembolso.types";
import { AppError } from "../../src/shared/errors/app-error";
import { perfis, type Perfil } from "./persistencia";

const arquivoHomologacao = ".env.reembolso-homologacao";

const camposOracle = z.object({
  ORACLE_USER: z.string().trim().min(1),
  ORACLE_PASSWORD: z.string().min(1),
  ORACLE_CONNECT_STRING: z.string().trim().min(1),
});

type CredenciaisOracle = z.infer<typeof camposOracle>;

export function lerConfiguracaoHomologacao(mesmoBanco = false) {
  if (!mesmoBanco && !existsSync(arquivoHomologacao)) {
    throw new Error(
      `Crie ${arquivoHomologacao} com a conexão do Oracle de homologação.`,
    );
  }
  const homologacao = mesmoBanco ? {} : parse(readFileSync(arquivoHomologacao));
  const local = existsSync(".env") ? parse(readFileSync(".env")) : {};
  const oracle = camposOracle.safeParse(mesmoBanco ? local : homologacao);
  const identidade = mesmoBanco
    ? null
    : homologacao.REEMBOLSO_HOMOLOGACAO_ORACLE_IDENTIDADE?.trim().toUpperCase();
  if (!oracle.success || (!mesmoBanco && !identidade)) {
    throw new Error(
      mesmoBanco
        ? "Informe as credenciais Oracle da API em .env."
        : "Informe as credenciais e a identidade Oracle de homologação em .env.reembolso-homologacao.",
    );
  }
  const principal = camposOracle.safeParse(local);
  if (
    !mesmoBanco &&
    principal.success &&
    principal.data.ORACLE_CONNECT_STRING.toUpperCase() ===
      oracle.data.ORACLE_CONNECT_STRING.toUpperCase()
  ) {
    throw new Error(
      "A conexão de homologação coincide com a conexão da API normal.",
    );
  }

  const configuracao = { ...local, ...homologacao };
  const destino = z
    .email()
    .safeParse(configuracao.EMAIL_DESTINO_TESTE?.trim().toLowerCase());
  if (!destino.success)
    throw new Error("Informe um único e-mail válido em EMAIL_DESTINO_TESTE.");

  return {
    configuracao,
    oracle: oracle.data,
    identidade,
    principal: principal.success ? principal.data : null,
    destino: destino.data,
    mesmoBanco,
  };
}

async function identificarBanco(credenciais: CredenciaisOracle) {
  const conexao = await oracledb.getConnection({
    user: credenciais.ORACLE_USER,
    password: credenciais.ORACLE_PASSWORD,
    connectString: credenciais.ORACLE_CONNECT_STRING,
  });
  try {
    const resultado = await conexao.execute<[string, string | null]>(
      `SELECT SYS_CONTEXT('USERENV', 'DB_UNIQUE_NAME'), SYS_CONTEXT('USERENV', 'CON_NAME') FROM DUAL`,
      [],
      { outFormat: oracledb.OUT_FORMAT_ARRAY },
    );
    const [banco, container] = resultado.rows?.[0] ?? [];
    if (!banco) throw new Error("O Oracle não retornou a identidade do banco.");
    return `${banco}/${container ?? "NONCDB"}`.toUpperCase();
  } finally {
    await conexao.close();
  }
}

export async function validarBancoHomologacao(
  config: ReturnType<typeof lerConfiguracaoHomologacao>,
) {
  const alvo = await identificarBanco(config.oracle);
  if (config.mesmoBanco) return;
  if (alvo !== config.identidade)
    throw new Error(
      "O Oracle conectado diverge da identidade de homologação configurada.",
    );
  if (config.principal && (await identificarBanco(config.principal)) === alvo) {
    throw new Error(
      "A homologação e a API normal apontam para o mesmo banco e container Oracle.",
    );
  }
}

export async function carregarPerfisHomologacao(ctx: ReembolsoContexto) {
  const cadastrados = {} as Record<Perfil, FuncionarioReembolso>;
  for (const perfil of Object.keys(perfis) as Perfil[]) {
    const login = perfis[perfil].NM_LOGIN;
    const funcionario = await ctx.buscarFuncionarioPorLogin(login);
    if (!funcionario)
      throw new Error(
        `Perfil fictício ausente no cadastro de homologação (${login}).`,
      );
    cadastrados[perfil] = funcionario;
  }
  const ids = Object.values(cadastrados).map(
    (funcionario) => funcionario.ID_FUNCIONARIO,
  );
  if (new Set(ids).size !== ids.length)
    throw new Error("Os perfis de teste precisam de cadastros distintos.");

  const cpf = String(cadastrados.solicitante.NR_CPF ?? "").replace(/\D/g, "");
  if (!cpfValido(cpf))
    throw new Error("O CPF do perfil solicitante de homologação é inválido.");
  const beneficiario = await ctx.buscarFuncionarioPorCpf(cpf);
  if (beneficiario?.ID_FUNCIONARIO !== cadastrados.solicitante.ID_FUNCIONARIO)
    throw new Error("O CPF de teste deve identificar o solicitante fictício.");

  const cadeia = await resolverAprovadores(
    cadastrados.solicitante,
    ctx.buscarFuncionarioPorId,
  );
  if (
    cadeia.idGerencia !== cadastrados.gerencia.ID_FUNCIONARIO ||
    cadeia.idGerenciaSuperior !== cadastrados.gerenciaSuperior.ID_FUNCIONARIO ||
    cadeia.idDiretoria !== cadastrados.diretoria.ID_FUNCIONARIO
  ) {
    throw new Error(
      "Vincule o solicitante de teste à gerência, à gerência superior e à diretoria fictícias.",
    );
  }
  return { cadastrados, cpf };
}

export function restringirContextoHomologacao(
  ctx: ReembolsoContexto,
  cpf: string,
  idBeneficiario: number,
): ReembolsoContexto {
  const restricaoSolicitacao = {
    idBeneficiario,
    loginAbertura: perfis.solicitante.NM_LOGIN.toUpperCase(),
  };
  return {
    ...ctx,
    inserir: async (pedido) => {
      if (
        pedido.autor.login.trim().toUpperCase() !==
          restricaoSolicitacao.loginAbertura ||
        pedido.aprovadores.idSolicitante !== restricaoSolicitacao.idBeneficiario
      ) {
        throw new AppError(
          403,
          "Cadastre com o perfil Solicitante e o CPF fictício do painel.",
        );
      }
      return ctx.inserir(pedido);
    },

    buscarFuncionarioPorCpf: async (valor) =>
      valor === cpf ? ctx.buscarFuncionarioPorCpf(valor) : null,

    buscarFuncionarioPorEmail: async () => null,

    listar: (consulta, escopo) =>
      ctx.listar(consulta, { ...escopo, restricaoSolicitacao }),

    detalhar: (id, escopo, leitor) =>
      ctx.detalhar(id, { ...escopo, restricaoSolicitacao }, leitor),

    buscarComprovante: (id, despesaId, escopo) =>
      ctx.buscarComprovante(id, despesaId, {
        ...escopo,
        restricaoSolicitacao,
      }),

    consultarDecisao: (id, escopo, bloquear) =>
      ctx.consultarDecisao(id, { ...escopo, restricaoSolicitacao }, bloquear),

    verificarEdicao: (id, escopo, bloquear) =>
      ctx.verificarEdicao(id, { ...escopo, restricaoSolicitacao }, bloquear),

    consultarEdicao: (id, escopo) =>
      ctx.consultarEdicao(id, { ...escopo, restricaoSolicitacao }),
  };
}
