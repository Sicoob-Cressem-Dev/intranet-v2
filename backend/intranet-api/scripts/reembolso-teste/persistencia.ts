import type { ReembolsoContexto } from "../../src/modules/reembolso/reembolso.repository";
import type {
  DespesaPreparada,
  EscopoConsultaReembolso,
  EtapaDecisaoReembolso,
  FuncionarioReembolso,
  ReembolsoInput,
  SolicitacaoParaDecisao,
} from "../../src/modules/reembolso/reembolso.types";

function funcionarioTeste(
  id: number,
  perfil: string,
  nivel: string,
  superior: number | null = null,
  cpf = String(id).padStart(11, "0"),
) {
  return {
    ID_FUNCIONARIO: id,
    NM_FUNCIONARIO: `${perfil} TESTE`,
    NR_CPF: cpf,
    NR_CONTA_CORRENTE: "123-4",
    CD_GERENCIA: superior,
    NM_NIVEL: nivel,
    NM_LOGIN: `${perfil}.TESTE`,
    EMAIL: `${perfil.toLowerCase()}@empresa.example`,
  } satisfies FuncionarioReembolso;
}

export const perfis = {
  solicitante: funcionarioTeste(
    10,
    "SOLICITANTE",
    "FUNCIONARIO",
    20,
    "52998224725",
  ),
  financeiro: funcionarioTeste(50, "FINANCEIRO", "FUNCIONARIO"),
  gerencia: funcionarioTeste(20, "GERENTE", "GERENCIA", 30),
  gerenciaSuperior: funcionarioTeste(30, "SUPERIOR", "GERENCIA SUPERIOR", 40),
  diretoria: funcionarioTeste(40, "DIRETOR", "DIRETORIA"),
};

export const cadastro = {
  cpfFuncionario: perfis.solicitante.NR_CPF,
  dataIda: "2025-05-12",
  dataVolta: "2025-05-13",
  justificativa: "Viagem inicial",
  cidade: "CIDADE TESTE",
  contaCorrente: "123-4",
  despesas: [{ tipo: "ALIMENTACAO", descricao: "Refeição", valor: 20 }],
} satisfies ReembolsoInput;

export type Perfil = keyof typeof perfis;

type Pareceres = Record<EtapaDecisaoReembolso, string | null>;

type RegistroSimulado = {
  nome: string;
  dataHoraAbertura: string;
  atual: SolicitacaoParaDecisao;
  dados: Pick<
    ReembolsoInput,
    "dataIda" | "dataVolta" | "cidade" | "justificativa" | "contaCorrente"
  >;
  despesas: (DespesaPreparada & { id: number })[];
  pareceres: Pareceres;
  responsaveisParecer: Pareceres;
};

export function criarPersistenciaSimulada(
  nomeComprovante: (caminho: string) => string,
) {
  let proximoId = 1;
  let proximaDespesa = 1;
  const registros = new Map<number, RegistroSimulado>();

  function obterRegistro(id: number) {
    const registro = registros.get(id);
    if (!registro)
      throw new Error("O teste ainda não cadastrou a solicitação.");
    return registro;
  }

  function obterVisivel(id: number, escopo: EscopoConsultaReembolso) {
    const registro = registros.get(id);
    if (!registro) return null;
    const { atual } = registro;
    return escopo.tipo === "geral" ||
      escopo.login === atual.loginAbertura ||
      (escopo.idFuncionario !== null &&
        [
          atual.idSolicitante,
          atual.idGerencia,
          atual.idGerenciaSuperior,
          atual.idDiretoria,
        ].includes(escopo.idFuncionario))
      ? registro
      : null;
  }

  function editarRegistro(
    id: number,
    vinculo: Parameters<ReembolsoContexto["verificarEdicao"]>[1],
  ) {
    const pedido = obterVisivel(id, vinculo);
    return pedido?.atual.status === "Pendente Funcionario" &&
      pedido.atual.idSolicitante === vinculo.idFuncionario
      ? pedido
      : null;
  }

  function avancarVersao(atual: SolicitacaoParaDecisao) {
    atual.versao = String(Number(atual.versao) + 1);
  }

  function resumir(id: number, registro: RegistroSimulado) {
    const { atual, dados, dataHoraAbertura, nome } = registro;
    return {
      id,
      nome,
      cpfFinal: atual.cpf?.slice(-4) ?? null,
      cidade: dados.cidade,
      dataAbertura: dataHoraAbertura.slice(0, 10),
      dataIda: dados.dataIda,
      dataVolta: dados.dataVolta,
      status: atual.status,
      concluido: atual.concluido === 1,
    };
  }

  const equipe = Object.values(perfis);

  return {
    buscarFuncionarioPorCpf: async (cpf) =>
      equipe.find((pessoa) => pessoa.NR_CPF === cpf) ?? null,

    buscarFuncionarioPorId: async (id) =>
      equipe.find((pessoa) => pessoa.ID_FUNCIONARIO === id) ?? null,

    buscarFuncionarioPorLogin: async (login) =>
      equipe.find((pessoa) => pessoa.NM_LOGIN === login) ?? null,

    buscarFuncionarioPorEmail: async (email) =>
      equipe.find(
        (pessoa) => pessoa.EMAIL.toUpperCase() === email.toUpperCase(),
      ) ?? null,

    opcoes: async () => ({
      cidades: [cadastro.cidade],
      tiposDespesa: ["ALIMENTACAO", "KMS"],
    }),

    inserir: async ({
      aprovadores,
      autor,
      dados,
      dataHoraAbertura,
      despesas,
      funcionario,
    }) => {
      const pareceres = {
        financeiro: null,
        gerencia: null,
        gerenciaSuperior: null,
        diretoria: null,
      };
      const id = proximoId++;
      const registro = {
        nome: funcionario.NM_FUNCIONARIO,
        dataHoraAbertura,
        atual: {
          ...aprovadores,
          cpf: dados.cpfFuncionario,
          loginAbertura: autor.login,
          nomeAbertura: autor.nome,
          status: "Pendente Financeiro",
          concluido: 0,
          versao: "1",
        },
        dados,
        despesas: despesas.map((despesa) => ({
          ...despesa,
          id: proximaDespesa++,
        })),
        pareceres,
        responsaveisParecer: { ...pareceres },
      } satisfies RegistroSimulado;
      registros.set(id, registro);
      return {
        id,
        status: "Pendente Financeiro",
        total: despesas.reduce((soma, despesa) => soma + despesa.valor, 0),
        despesas: registro.despesas.map(({ id, comprovante }) => ({
          id,
          nomeComprovante: nomeComprovante(comprovante),
        })),
      };
    },

    detalhar: async (id, escopo, leitor) => {
      const pedido = obterVisivel(id, escopo);
      if (!pedido || (leitor.imprimir && pedido.atual.status !== "Aprovado"))
        return null;
      const { atual, dados, despesas, pareceres, responsaveisParecer } = pedido;
      return {
        ...resumir(id, pedido),
        versao: atual.versao,
        cpfCompleto: leitor.imprimir ? atual.cpf : null,
        dataConclusao: atual.concluido ? "2025-05-14" : null,
        autor: atual.nomeAbertura,
        justificativa: dados.justificativa,
        dadosBancarios:
          leitor.financeiro || leitor.login === atual.loginAbertura
            ? { banco: "756", agencia: "4317", conta: dados.contaCorrente }
            : null,
        pareceres,
        responsaveisParecer,
        despesas: despesas.map(({ comprovante, ...despesa }) => ({
          ...despesa,
          temComprovante: Boolean(comprovante),
        })),
        total: despesas.reduce((soma, despesa) => soma + despesa.valor, 0),
      };
    },

    consultarDecisao: async (id, escopo) =>
      obterVisivel(id, escopo)?.atual ?? null,

    gravarDecisao: async ({
      id,
      vinculos,
      status,
      etapa,
      parecer,
      responsavel,
    }) => {
      const pedido = obterRegistro(id);
      Object.assign(pedido.atual, vinculos, { status });
      pedido.pareceres[etapa] = parecer;
      pedido.responsaveisParecer[etapa] = responsavel;
      avancarVersao(pedido.atual);
    },

    verificarEdicao: async (id, vinculo) =>
      Boolean(editarRegistro(id, vinculo)),

    consultarEdicao: async (id, vinculo) => {
      const pedido = editarRegistro(id, vinculo);
      if (!pedido) return null;
      const { atual, dados, despesas, pareceres } = pedido;
      return {
        id,
        idBeneficiario: atual.idSolicitante,
        nome: pedido.nome,
        cpf: atual.cpf ?? "",
        dataHoraAbertura: pedido.dataHoraAbertura,
        proprioBeneficiario: true,
        banco: null,
        agencia: null,
        parecerFinanceiro: pareceres.financeiro,
        dados,
        despesas,
      };
    },

    atualizarSolicitacao: async (id, dados, beneficiario) => {
      const pedido = obterRegistro(id);
      pedido.dados = dados;
      if (beneficiario) {
        pedido.nome = beneficiario.funcionario.NM_FUNCIONARIO;
        Object.assign(pedido.atual, beneficiario.aprovadores, {
          cpf: dados.cpfFuncionario,
        });
      }
      pedido.atual.status = "Pendente Financeiro";
      pedido.pareceres.financeiro = null;
      pedido.responsaveisParecer.financeiro = null;
      avancarVersao(pedido.atual);
    },

    corrigirDespesas: async (id, despesas) => {
      obterRegistro(id).despesas = despesas.map((despesa) => ({
        ...despesa,
        id: despesa.id ?? proximaDespesa++,
      }));
    },

    aprovadorEmFerias: async () => false,

    registrarConclusao: async (id) => {
      const { atual } = obterRegistro(id);
      atual.concluido = 1;
      avancarVersao(atual);
    },

    buscarComprovante: async (id, despesaId, escopo) =>
      obterVisivel(id, escopo)?.despesas.find(
        (despesa) => despesa.id === despesaId,
      )?.comprovante ?? null,

    listar: async ({ pesquisa, cpf, cidade, status, page, limit }, escopo) => {
      const visiveis = [...registros.entries()]
        .filter(([id]) => obterVisivel(id, escopo))
        .reverse();
      const porStatus = new Map<string | null, number>();
      for (const [, registro] of visiveis) {
        const andamento = registro.atual.status;
        porStatus.set(andamento, (porStatus.get(andamento) ?? 0) + 1);
      }

      const filtradas = visiveis.filter(([, { atual, nome, dados }]) => {
        const texto = [nome, atual.cpf, dados.cidade, atual.status]
          .join(" ")
          .toUpperCase();
        return (
          (!pesquisa || texto.includes(pesquisa.toUpperCase())) &&
          (!cpf || atual.cpf === cpf) &&
          (!cidade ||
            dados.cidade.toUpperCase().includes(cidade.toUpperCase())) &&
          (!status || atual.status?.toUpperCase() === status.toUpperCase())
        );
      });
      const inicio = (page - 1) * limit;
      return {
        items: filtradas
          .slice(inicio, inicio + limit)
          .map(([id, registro]) => resumir(id, registro)),
        page,
        limit,
        total: filtradas.length,
        totalPages: Math.max(1, Math.ceil(filtradas.length / limit)),
        indicadores: {
          total: visiveis.length,
          porStatus: [...porStatus].map(([status, quantidade]) => ({
            status,
            quantidade,
          })),
        },
      };
    },

    listarPendentesEmFerias: async () => [],

    atualizarEtapaPorFerias: async () => {
      throw new Error("Férias fora da simulação.");
    },
  } satisfies ReembolsoContexto;
}
