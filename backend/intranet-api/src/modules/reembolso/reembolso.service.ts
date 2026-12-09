import { createHash } from "node:crypto";
import { AD_GROUPS } from "../../config/ad-groups";
import { env } from "../../config/env";
import { AppError } from "../../shared/errors/app-error";
import type { AuthTokenPayload } from "../auth/auth.types";
import {
  definirResultadoDecisao,
  etapaDaSolicitacao,
  opcoesDeDecisao,
} from "./reembolso.decisao.service";
import { publicarNotificacaoReembolso } from "./reembolso.notificacoes.service";
import {
  reembolsoRepository,
  type ReembolsoContexto,
} from "./reembolso.repository";
import {
  calcularDespesas,
  normalizarTextoReembolso,
  REEMBOLSO_RULES,
  resolverAprovadores,
  usuarioAbriuSolicitacao,
} from "./reembolso.rules";
import { cpfValido } from "./reembolso.schema";
import {
  dataHoraAberturaReembolso,
  nomeComprovante,
  reembolsoStorage,
  validarComprovante,
} from "./reembolso.storage";
import type {
  ConsultaReembolso,
  DecisaoReembolsoInput,
  DespesaReenvioPreparada,
  EscopoConsultaReembolso,
  FuncionarioReembolso,
  ReembolsoInput,
  ReenvioReembolsoInput,
  VinculoReembolso,
} from "./reembolso.types";

function loginAutenticado(user: AuthTokenPayload) {
  const login = user.sub.trim().toUpperCase();
  if (!login) throw new AppError(401, "Usuário não autenticado.");
  return login;
}

async function obterVinculo(
  ctx: ReembolsoContexto,
  login: string,
): Promise<VinculoReembolso> {
  const funcionario = await ctx.buscarFuncionarioPorLogin(login);
  const secretaria = env.REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS;
  const cpf = String(funcionario?.NR_CPF ?? "").replace(/\D/g, "");
  return {
    tipo: "vinculado",
    login,
    idFuncionario: funcionario?.ID_FUNCIONARIO ?? null,
    cpfFuncionario: cpf.length === 11 ? cpf : null,
    nomeLegado: funcionario?.NM_FUNCIONARIO?.trim().toUpperCase() || null,
    loginsSecretaria: secretaria.includes(login) ? secretaria : [],
  };
}

async function obterEscopo(
  ctx: ReembolsoContexto,
  user: AuthTokenPayload,
): Promise<EscopoConsultaReembolso> {
  const login = loginAutenticado(user);
  return user.grupos.includes(AD_GROUPS.FINANCEIRO) ||
    user.grupos.includes(AD_GROUPS.SUPORTE)
    ? { tipo: "geral" }
    : obterVinculo(ctx, login);
}

async function opcoesCadastro(ctx: ReembolsoContexto) {
  return {
    ...(await ctx.opcoes()),
    valorKm: REEMBOLSO_RULES.valorKmCentavos / 100,
    banco: REEMBOLSO_RULES.banco,
    agencia: REEMBOLSO_RULES.agencia,
    maxComprovanteBytes: REEMBOLSO_RULES.maxComprovanteBytes,
    maxDespesas: REEMBOLSO_RULES.maxDespesas,
  };
}

function validarDatas({
  dataIda,
  dataVolta,
}: Pick<ReembolsoInput, "dataIda" | "dataVolta">) {
  const hoje = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
  }).format(new Date());
  if (dataIda > hoje || dataVolta > hoje)
    throw new AppError(
      400,
      "As datas de ida e volta não podem estar no futuro.",
    );
}

function totalEmCentavos(despesas: { valor: number }[]) {
  const total = despesas.reduce(
    (soma, despesa) => soma + Math.round(despesa.valor * 100),
    0,
  );
  if (!Number.isSafeInteger(total)) {
    throw new AppError(
      400,
      "O total das despesas excede a precisão monetária permitida.",
    );
  }
  return total;
}

type EdicaoGravada = NonNullable<
  Awaited<ReturnType<ReembolsoContexto["consultarEdicao"]>>
>;

function versaoEdicao(atual: EdicaoGravada) {
  return createHash("sha256").update(JSON.stringify(atual)).digest("hex");
}

async function buscarFuncionarioAtivoPorCpf(
  ctx: ReembolsoContexto,
  cpf: string,
) {
  const funcionario = await ctx.buscarFuncionarioPorCpf(cpf);
  if (!funcionario)
    throw new AppError(404, "Funcionário ativo não encontrado.");

  return funcionario;
}

async function buscarBeneficiarioEditavel(
  ctx: ReembolsoContexto,
  atual: EdicaoGravada,
  cpf: string,
  vinculo: VinculoReembolso,
) {
  const funcionario = await buscarFuncionarioAtivoPorCpf(ctx, cpf);

  if (
    cpf !== atual.cpf &&
    !atual.proprioBeneficiario &&
    funcionario.NM_NIVEL?.trim().toUpperCase() !== "DIRETORIA"
  ) {
    const login = funcionario.NM_LOGIN?.trim().toUpperCase();
    if (
      !login ||
      !vinculo.loginsSecretaria.includes(login) ||
      (await ctx.buscarFuncionarioPorLogin(login))?.ID_FUNCIONARIO !==
        funcionario.ID_FUNCIONARIO
    ) {
      throw new AppError(
        403,
        "O beneficiário informado está fora do escopo da Secretaria da Diretoria.",
      );
    }
  }

  return funcionario;
}

function dadosFuncionario(
  funcionario: FuncionarioReembolso,
  podeVerConta: boolean,
) {
  return {
    id: funcionario.ID_FUNCIONARIO,
    nome: funcionario.NM_FUNCIONARIO,
    cpf: String(funcionario.NR_CPF).replace(/\D/g, ""),
    contaCorrente: podeVerConta
      ? String(funcionario.NR_CONTA_CORRENTE ?? "").trim()
      : null,
  };
}

async function identificarFuncionarioDaSessao(
  ctx: ReembolsoContexto,
  user: AuthTokenPayload,
) {
  const login = loginAutenticado(user);
  const email = user.email.trim();

  try {
    let funcionario = await ctx.buscarFuncionarioPorLogin(login);
    if (!funcionario && email) {
      const porEmail = await ctx.buscarFuncionarioPorEmail(email);
      if (
        porEmail &&
        !porEmail.NM_LOGIN?.trim() &&
        normalizarTextoReembolso(porEmail.NM_FUNCIONARIO) ===
          normalizarTextoReembolso(user.nome_completo)
      ) {
        funcionario = porEmail;
      }
    }
    return funcionario;
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 409) return null;
    throw error;
  }
}

async function identificarSolicitante(
  ctx: ReembolsoContexto,
  user: AuthTokenPayload,
) {
  const funcionario = await identificarFuncionarioDaSessao(ctx, user);
  if (!funcionario) return null;

  const { cpf, nome, contaCorrente } = dadosFuncionario(funcionario, true);
  const nomeCadastrado = nome?.trim();
  return cpfValido(cpf) && nomeCadastrado
    ? { cpf, nome: nomeCadastrado, contaCorrente: contaCorrente ?? "" }
    : null;
}

async function dadosBeneficiarioConsultado(
  ctx: ReembolsoContexto,
  funcionario: FuncionarioReembolso,
  user: AuthTokenPayload,
  idFuncionarioSessao?: number | null,
) {
  const podeVerConta =
    user.grupos.includes(AD_GROUPS.FINANCEIRO) ||
    (idFuncionarioSessao ??
      (await identificarFuncionarioDaSessao(ctx, user))?.ID_FUNCIONARIO) ===
      funcionario.ID_FUNCIONARIO;
  return dadosFuncionario(funcionario, podeVerConta);
}

export const reembolsoService = {
  async listar(consulta: ConsultaReembolso, user: AuthTokenPayload) {
    return reembolsoRepository.consultar(async (ctx) =>
      ctx.listar(consulta, await obterEscopo(ctx, user)),
    );
  },

  async detalhar(id: number, user: AuthTokenPayload) {
    return reembolsoRepository.consultar(async (ctx) => {
      const escopo = await obterEscopo(ctx, user);
      const financeiro = user.grupos.includes(AD_GROUPS.FINANCEIRO);
      const registro = await ctx.detalhar(id, escopo, {
        financeiro,
        login: user.sub.trim().toUpperCase(),
      });
      if (!registro) throw new AppError(404, "Solicitação não encontrada.");
      const { versao, cpfCompleto: _cpfCompleto, ...detalhe } = registro;
      const podeImprimir =
        financeiro && detalhe.status?.trim().toUpperCase() === "APROVADO";
      const podeEditar =
        !detalhe.concluido &&
        detalhe.status?.trim().toUpperCase() === "PENDENTE FUNCIONARIO" &&
        (await ctx.verificarEdicao(
          id,
          escopo.tipo === "vinculado"
            ? escopo
            : await obterVinculo(ctx, loginAutenticado(user)),
        ));
      const etapa = etapaDaSolicitacao(detalhe.status);
      const atual =
        !detalhe.concluido &&
        ((etapa && (etapa !== "financeiro" || financeiro)) || podeImprimir)
          ? await ctx.consultarDecisao(id, escopo)
          : null;
      const mesmoRegistro = atual && atual.versao === versao;
      const decisao = mesmoRegistro
        ? await opcoesDeDecisao(ctx, atual, escopo, user)
        : null;
      const conclusao =
        mesmoRegistro &&
        financeiro &&
        atual.status?.trim().toUpperCase() === "APROVADO" &&
        atual.concluido !== 1 &&
        !usuarioAbriuSolicitacao(atual, user)
          ? { versao }
          : null;
      return { ...detalhe, podeEditar, decisao, conclusao, podeImprimir };
    });
  },

  async imprimir(id: number, user: AuthTokenPayload) {
    const login = loginAutenticado(user);
    if (!user.grupos.includes(AD_GROUPS.FINANCEIRO))
      throw new AppError(
        403,
        "A impressão do relatório é restrita ao Financeiro.",
      );

    return reembolsoRepository.consultar(async (ctx) => {
      const registro = await ctx.detalhar(
        id,
        { tipo: "geral" },
        { login, financeiro: true, imprimir: true },
      );
      if (!registro)
        throw new AppError(
          404,
          "Relatório disponível somente para solicitações aprovadas.",
        );

      const { versao: _versao, ...dados } = registro;
      return dados;
    });
  },

  async decidir(
    id: number,
    dados: DecisaoReembolsoInput,
    user: AuthTokenPayload,
  ) {
    const { resultado, evento } = await reembolsoRepository.transacionar(
      async (ctx) => {
        const escopo = await obterEscopo(ctx, user);
        const atual = await ctx.consultarDecisao(id, escopo, true);
        if (!atual) throw new AppError(404, "Solicitação não encontrada.");
        if (
          !atual.status ||
          atual.versao !== dados.versao ||
          atual.concluido === 1 ||
          !etapaDaSolicitacao(atual.status)
        )
          throw new AppError(
            409,
            "A solicitação mudou. Atualize os detalhes antes de registrar o parecer.",
          );

        const opcoes = await opcoesDeDecisao(ctx, atual, escopo, user);
        if (!opcoes)
          throw new AppError(
            403,
            "A sessão não pode registrar parecer nesta etapa.",
          );
        if (!opcoes.acoes.includes(dados.acao))
          throw new AppError(400, "A ação não é permitida nesta etapa.");

        const { status, vinculos } = await definirResultadoDecisao(
          ctx,
          atual,
          opcoes.etapa,
          dados.acao,
        );
        const statusAnterior = atual.status;
        await ctx.gravarDecisao({
          id,
          etapa: opcoes.etapa,
          statusAnterior,
          status,
          parecer: dados.parecer,
          responsavel: user.nome_completo.trim(),
          vinculos,
        });
        return {
          resultado: { id, status },
          evento: {
            tipo: "decisao" as const,
            id,
            status,
            statusAnterior,
            acao: dados.acao,
            responsavel: user.nome_completo.trim(),
            etapa: opcoes.etapa,
            vinculos,
            cpf: atual.cpf,
          },
        };
      },
    );
    publicarNotificacaoReembolso(evento);
    return resultado;
  },

  async concluir(
    id: number,
    versao: string,
    user: AuthTokenPayload,
    ip: string | null,
  ) {
    const login = loginAutenticado(user);
    if (!user.grupos.includes(AD_GROUPS.FINANCEIRO)) {
      throw new AppError(
        403,
        "Apenas o Financeiro pode concluir solicitações.",
      );
    }

    const resultado = await reembolsoRepository.transacionar(
      async (ctx) => {
        const atual = await ctx.consultarDecisao(id, { tipo: "geral" }, true);
        if (!atual) throw new AppError(404, "Solicitação não encontrada.");
        if (usuarioAbriuSolicitacao(atual, user)) {
          throw new AppError(
            403,
            "Quem abriu a solicitação precisa de outro usuário do Financeiro para concluí-la.",
          );
        }
        if (atual.concluido === 1) {
          throw new AppError(409, "A solicitação já foi concluída.");
        }
        if (atual.status?.trim().toUpperCase() !== "APROVADO") {
          throw new AppError(
            409,
            "A conclusão financeira exige uma solicitação aprovada.",
          );
        }
        if (atual.versao !== versao) {
          throw new AppError(
            409,
            "A solicitação mudou. Atualize os detalhes antes de concluir.",
          );
        }

        await ctx.registrarConclusao(id);
        return { id, concluido: true as const };
      },
      { login, acao: "CONCLUIR_REEMBOLSO", ip },
    );
    publicarNotificacaoReembolso({ tipo: "conclusao", id: resultado.id });
    return resultado;
  },

  async opcoes(user: AuthTokenPayload) {
    return reembolsoRepository.consultar(async (ctx) => ({
      ...(await opcoesCadastro(ctx)),
      solicitante: await identificarSolicitante(ctx, user),
    }));
  },

  async carregarEdicao(id: number, user: AuthTokenPayload) {
    return reembolsoRepository.consultar(async (ctx) => {
      const atual = await ctx.consultarEdicao(
        id,
        await obterVinculo(ctx, loginAutenticado(user)),
      );
      if (!atual)
        throw new AppError(404, "Solicitação indisponível para edição.");

      const opcoes = await opcoesCadastro(ctx);
      return {
        id,
        versao: versaoEdicao(atual),
        beneficiario: {
          id: atual.idBeneficiario,
          nome: atual.nome,
          cpf: atual.cpf,
        },
        dados: atual.dados,
        opcoes: {
          ...opcoes,
          banco: atual.banco ?? opcoes.banco,
          agencia: atual.agencia ?? opcoes.agencia,
        },
        parecerFinanceiro: atual.parecerFinanceiro,
        despesas: atual.despesas.map(({ comprovante, ...despesa }) => ({
          ...despesa,
          temComprovante: Boolean(comprovante),
        })),
      };
    });
  },

  async funcionarioEdicao(id: number, cpf: string, user: AuthTokenPayload) {
    return reembolsoRepository.consultar(async (ctx) => {
      const vinculo = await obterVinculo(ctx, loginAutenticado(user));
      const atual = await ctx.consultarEdicao(id, vinculo);
      if (!atual)
        throw new AppError(404, "Solicitação indisponível para edição.");

      const funcionario = await buscarBeneficiarioEditavel(
        ctx,
        atual,
        cpf,
        vinculo,
      );
      return dadosBeneficiarioConsultado(
        ctx,
        funcionario,
        user,
        vinculo.idFuncionario,
      );
    });
  },

  async reenviar(
    id: number,
    dados: ReenvioReembolsoInput,
    files: Express.Multer.File[],
    user: AuthTokenPayload,
  ) {
    if (
      files.length !==
      dados.despesas.filter(({ novoComprovante }) => novoComprovante).length
    )
      throw new AppError(
        400,
        "Anexe os novos comprovantes na mesma ordem das despesas indicadas.",
      );

    files.forEach(validarComprovante);
    validarDatas(dados);
    const arquivosNovos: string[] = [];
    let prontoParaCommit = false;
    try {
      const resultado = await reembolsoRepository.transacionar(async (ctx) => {
        const vinculo = await obterVinculo(ctx, loginAutenticado(user));
        if (!(await ctx.verificarEdicao(id, vinculo, true)))
          throw new AppError(404, "Solicitação indisponível para edição.");

        const atual = await ctx.consultarEdicao(id, vinculo);
        if (!atual || versaoEdicao(atual) !== dados.versao)
          throw new AppError(
            409,
            "A solicitação mudou. Reabra a edição para atualizar os dados.",
          );

        const funcionario =
          dados.cpfFuncionario === atual.cpf
            ? null
            : await buscarBeneficiarioEditavel(
                ctx,
                atual,
                dados.cpfFuncionario,
                vinculo,
              );
        const beneficiario = funcionario
          ? {
              funcionario,
              aprovadores: await resolverAprovadores(
                funcionario,
                ctx.buscarFuncionarioPorId,
              ),
            }
          : undefined;
        const opcoes = await ctx.opcoes();
        if (
          dados.cidade !== atual.dados.cidade &&
          !opcoes.cidades.includes(dados.cidade)
        )
          throw new AppError(400, "Selecione uma cidade cadastrada.");

        const anteriores = new Map(
          atual.despesas.map((despesa) => [despesa.id, despesa]),
        );
        const nomeFuncionario = funcionario?.NM_FUNCIONARIO ?? atual.nome;
        const abertura = atual.dataHoraAbertura ?? dataHoraAberturaReembolso();
        const preparadas: DespesaReenvioPreparada[] = [];
        let indiceArquivo = 0;

        for (const despesa of dados.despesas) {
          const anterior =
            despesa.id === undefined ? undefined : anteriores.get(despesa.id);
          if (despesa.id !== undefined && !anterior)
            throw new AppError(
              400,
              "A despesa indicada não pertence a esta solicitação.",
            );

          const item = despesa.dados
            ? calcularDespesas([despesa.dados])[0]
            : anterior;
          if (
            !item ||
            !item.tipo ||
            !item.descricao.trim() ||
            !Number.isFinite(item.valor) ||
            item.valor <= 0
          )
            throw new AppError(
              400,
              "Revise os dados e o valor das despesas antes de reenviar.",
            );
          if (
            item.tipo !== anterior?.tipo &&
            !opcoes.tiposDespesa.includes(item.tipo)
          )
            throw new AppError(400, "Selecione tipos de despesa cadastrados.");

          let comprovante = anterior?.comprovante;
          if (despesa.novoComprovante) {
            comprovante = await reembolsoStorage.salvar(
              files[indiceArquivo++],
              nomeFuncionario,
              abertura,
            );
            arquivosNovos.push(comprovante);
          } else {
            if (!comprovante)
              throw new AppError(
                400,
                "Anexe um comprovante PDF para cada despesa.",
              );
            await reembolsoStorage.localizar(comprovante).catch(() => {
              throw new AppError(
                400,
                "Um comprovante anterior está indisponível. Substitua-o por um PDF.",
              );
            });
          }

          preparadas.push({
            id: despesa.id,
            tipo: item.tipo,
            descricao: item.descricao,
            valor: item.valor,
            comprovante,
          });
        }

        const total = totalEmCentavos(preparadas) / 100;
        await ctx.atualizarSolicitacao(id, dados, beneficiario);
        await ctx.corrigirDespesas(id, preparadas, [...anteriores.keys()]);
        prontoParaCommit = true;
        return { id, status: "Pendente Financeiro" as const, total };
      });
      publicarNotificacaoReembolso({ tipo: "reenvio", id: resultado.id });
      return resultado;
    } catch (error) {
      // Se o Oracle perder a conexão durante o commit, o resultado pode ser incerto.
      if (!prontoParaCommit) await reembolsoStorage.remover(arquivosNovos);
      throw error;
    }
  },

  async funcionario(cpf: string, user: AuthTokenPayload) {
    return reembolsoRepository.consultar(async (ctx) => {
      const funcionario = await buscarFuncionarioAtivoPorCpf(ctx, cpf);
      return dadosBeneficiarioConsultado(ctx, funcionario, user);
    });
  },

  async cadastrar(
    dados: ReembolsoInput,
    files: Express.Multer.File[],
    user: AuthTokenPayload,
  ) {
    if (files.length !== dados.despesas.length)
      throw new AppError(
        400,
        "Anexe exatamente um comprovante para cada despesa, na mesma ordem.",
      );
    files.forEach(validarComprovante);
    validarDatas(dados);
    const despesas = calcularDespesas(dados.despesas);
    totalEmCentavos(despesas);
    const arquivos: string[] = [];
    const abertura = dataHoraAberturaReembolso();
    let prontoParaCommit = false;
    try {
      const resultado = await reembolsoRepository.transacionar(async (ctx) => {
        const opcoes = await ctx.opcoes();
        if (!opcoes.cidades.includes(dados.cidade))
          throw new AppError(400, "Selecione uma cidade cadastrada.");
        if (despesas.some((d) => !opcoes.tiposDespesa.includes(d.tipo)))
          throw new AppError(400, "Selecione tipos de despesa cadastrados.");
        const funcionario = await buscarFuncionarioAtivoPorCpf(
          ctx,
          dados.cpfFuncionario,
        );
        const aprovadores = await resolverAprovadores(
          funcionario,
          ctx.buscarFuncionarioPorId,
        );
        for (const file of files) {
          arquivos.push(
            await reembolsoStorage.salvar(
              file,
              funcionario.NM_FUNCIONARIO,
              abertura,
            ),
          );
        }
        const cadastro = await ctx.inserir({
          dados,
          dataHoraAbertura: abertura,
          funcionario,
          aprovadores,
          autor: { login: user.sub, nome: user.nome_completo },
          despesas: despesas.map((despesa, index) => ({
            ...despesa,
            comprovante: arquivos[index],
          })),
        });
        prontoParaCommit = true;
        return cadastro;
      });
      publicarNotificacaoReembolso({ tipo: "cadastro", id: resultado.id });
      return resultado;
    } catch (error) {
      // A perda da conexão durante o commit pode deixar o resultado incerto.
      if (!prontoParaCommit) await reembolsoStorage.remover(arquivos);
      throw error;
    }
  },

  async comprovante(id: number, despesaId: number, user: AuthTokenPayload) {
    const file = await reembolsoRepository.consultar(async (ctx) =>
      ctx.buscarComprovante(id, despesaId, await obterEscopo(ctx, user)),
    );
    if (!file) throw new AppError(404, "Comprovante não encontrado.");
    const comprovante = await reembolsoStorage.localizar(file);
    return typeof comprovante === "string"
      ? { caminho: comprovante, nome: nomeComprovante(comprovante) }
      : { conteudo: comprovante, nome: nomeComprovante(file) };
  },
};
