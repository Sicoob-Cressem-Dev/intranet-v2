import { describe, expect, it } from "vitest";
import {
  definirResultadoDecisao,
  etapaDaSolicitacao,
  idAprovadorDaEtapa,
} from "./reembolso.decisao.service";
import type { ReembolsoContexto } from "./reembolso.repository";
import { cpfValido, reembolsoSchema } from "./reembolso.schema";
import { calcularDespesas, resolverAprovadores } from "./reembolso.rules";
import { validarComprovante } from "./reembolso.storage";
import type {
  FuncionarioReembolso,
  SolicitacaoParaDecisao,
} from "./reembolso.types";

export const entradaValida = {
  cpfFuncionario: "52998224725",
  dataIda: "2026-01-02",
  dataVolta: "2026-01-03",
  justificativa: "Visita técnica de teste",
  cidade: "CIDADE TESTE",
  contaCorrente: "12345-6",
  despesas: [
    { tipo: "ALIMENTACAO", descricao: "Despesa fictícia", valor: 20.5 },
  ],
};

const funcionario: FuncionarioReembolso = {
  ID_FUNCIONARIO: 1,
  NM_FUNCIONARIO: "BENEFICIARIO TESTE",
  NR_CPF: "52998224725",
  NR_CONTA_CORRENTE: "12345-6",
  CD_GERENCIA: 2,
  NM_NIVEL: "FUNCIONARIO",
};

describe("Validação do cadastro de reembolso", () => {
  it("aceita solicitação válida", () =>
    expect(reembolsoSchema.safeParse(entradaValida).success).toBe(true));

  it.each(["00000000000", "11111111111", "12345678900", "123"])(
    "rejeita CPF inválido %s",
    (cpf) => expect(cpfValido(cpf)).toBe(false),
  );

  it.each([
    { despesas: [] },
    { dataIda: "2026-02-30" },
    { dataVolta: "2026-01-01" },
    { DESC_ANDAMENTO: "Aprovado" },
    { NM_USUARIO_ABERTURA: "OUTRO" },
    { despesas: [{ tipo: "ALIMENTACAO", descricao: "Teste", valor: -1 }] },
    { despesas: [{ tipo: "ALIMENTACAO", descricao: "Teste", valor: 1.001 }] },
    { despesas: [{ tipo: "KMS", descricao: "Teste", valor: 100 }] },
    { despesas: Array.from({ length: 21 }, () => entradaValida.despesas[0]) },
  ])(
    "rejeita dados inconsistentes ou campos de controle do servidor: %j",
    (changes) => {
      expect(
        reembolsoSchema.safeParse({ ...entradaValida, ...changes }).success,
      ).toBe(false);
    },
  );

  it("recalcula KMS no servidor e ignora total informado pelo cliente", () => {
    const [despesa] = calcularDespesas([
      { tipo: "KMS", descricao: "Percurso", quilometros: 10, valor: 999 },
    ]);
    expect(despesa.valor).toBe(7.7);
    expect(despesa.descricao).toContain("10 KM's x 0.77");
  });

  it("arredonda centavos da quilometragem uma única vez", () => {
    expect(
      calcularDespesas([
        { tipo: "KMS", descricao: "Percurso", quilometros: 1.5 },
      ])[0].valor,
    ).toBe(1.16);
  });

  it("recusa valor arredondado para zero", () => {
    expect(() =>
      calcularDespesas([
        { tipo: "KMS", descricao: "Percurso", quilometros: 0.001 },
      ]),
    ).toThrow();
  });
});

describe("Escala de aprovadores preservada", () => {
  it.each(["FUNCIONARIO", null])(
    "encontra os três aprovadores com nível %s",
    async (nivelSolicitante) => {
      const superiores = new Map<number, FuncionarioReembolso>([
        [
          2,
          {
            ...funcionario,
            ID_FUNCIONARIO: 2,
            CD_GERENCIA: 3,
            NM_NIVEL: "GERÊNCIA",
          },
        ],
        [
          3,
          {
            ...funcionario,
            ID_FUNCIONARIO: 3,
            CD_GERENCIA: 4,
            NM_NIVEL: "GERÊNCIA SUPERIOR",
          },
        ],
        [
          4,
          {
            ...funcionario,
            ID_FUNCIONARIO: 4,
            CD_GERENCIA: null,
            NM_NIVEL: "DIRETORIA",
          },
        ],
      ]);
      expect(
        await resolverAprovadores(
          { ...funcionario, NM_NIVEL: nivelSolicitante },
          async (id) => superiores.get(id) ?? null,
        ),
      ).toEqual({
        idSolicitante: 1,
        idGerencia: 2,
        idGerenciaSuperior: 3,
        idDiretoria: 4,
      });
    },
  );

  it.each([
    {
      caminho: "funcionário com Gerência e Gerência Superior",
      solicitante: funcionario,
      superiorDaGerencia: 3,
      etapas: [
        ["Pendente Gerencia", 2],
        ["Pendente Gerencia Superior", 3],
        ["Pendente Diretoria", 4],
      ],
    },
    {
      caminho: "funcionário com Gerência ligada diretamente à Diretoria",
      solicitante: funcionario,
      superiorDaGerencia: 4,
      etapas: [
        ["Pendente Gerencia", 2],
        ["Pendente Diretoria", 4],
      ],
    },
    {
      caminho: "gerente com Gerência Superior",
      solicitante: {
        ...funcionario,
        ID_FUNCIONARIO: 2,
        CD_GERENCIA: 3,
        NM_NIVEL: "GERÊNCIA",
      },
      superiorDaGerencia: 3,
      etapas: [
        ["Pendente Gerencia Superior", 3],
        ["Pendente Diretoria", 4],
      ],
    },
    {
      caminho: "funcionário ligado diretamente à Diretoria",
      solicitante: { ...funcionario, CD_GERENCIA: 4 },
      superiorDaGerencia: 3,
      etapas: [["Pendente Diretoria", 4]],
    },
  ])(
    "segue a escala de $caminho",
    async ({ solicitante, superiorDaGerencia, etapas }) => {
      const equipe: FuncionarioReembolso[] = [
        solicitante,
        {
          ...funcionario,
          ID_FUNCIONARIO: 2,
          CD_GERENCIA: superiorDaGerencia,
          NM_NIVEL: "GERÊNCIA",
        },
        {
          ...funcionario,
          ID_FUNCIONARIO: 3,
          CD_GERENCIA: 4,
          NM_NIVEL: "GERÊNCIA SUPERIOR",
        },
        {
          ...funcionario,
          ID_FUNCIONARIO: 4,
          CD_GERENCIA: null,
          NM_NIVEL: "DIRETORIA",
        },
      ];

      const buscarFuncionarioPorId = async (id: number) =>
        equipe.find((pessoa) => pessoa.ID_FUNCIONARIO === id) ?? null;

      const ctx = {
        buscarFuncionarioPorId,
        aprovadorEmFerias: async () => false,
      } as ReembolsoContexto;
      let atual: SolicitacaoParaDecisao = {
        ...(await resolverAprovadores(solicitante, buscarFuncionarioPorId)),
        status: "Pendente Financeiro",
        concluido: 0,
        versao: "1",
        cpf: solicitante.NR_CPF,
        loginAbertura: null,
        nomeAbertura: null,
      };

      for (const [status, aprovador] of [...etapas, ["Aprovado", null]]) {
        const etapa = etapaDaSolicitacao(atual.status);
        if (!etapa) throw new Error("Etapa de aprovação não encontrada.");

        const resultado = await definirResultadoDecisao(
          ctx,
          atual,
          etapa,
          "aprovar",
        );
        expect(resultado.status).toBe(status);
        expect(idAprovadorDaEtapa(resultado.status, resultado.vinculos)).toBe(
          aprovador,
        );
        atual = { ...atual, ...resultado.vinculos, status: resultado.status };
      }
    },
  );

  it("interrompe ciclo de hierarquia", async () => {
    const result = await resolverAprovadores(funcionario, async () => ({
      ...funcionario,
      ID_FUNCIONARIO: 2,
      CD_GERENCIA: 1,
    }));
    expect(result.idSolicitante).toBe(1);
  });

  it("não exige gerências para solicitante gerente", async () => {
    const result = await resolverAprovadores(
      { ...funcionario, NM_NIVEL: "GERENCIA" },
      async () => ({
        ...funcionario,
        ID_FUNCIONARIO: 2,
        CD_GERENCIA: null,
        NM_NIVEL: "DIRETORIA",
      }),
    );
    expect(result).toMatchObject({
      idGerencia: null,
      idGerenciaSuperior: null,
      idDiretoria: 2,
    });
  });
});

describe("Comprovantes", () => {
  it("aceita assinatura PDF compatível", () => {
    expect(() =>
      validarComprovante({
        buffer: Buffer.from("%PDF-1.7\nteste"),
        mimetype: "application/pdf",
      } as Express.Multer.File),
    ).not.toThrow();
  });

  it.each([
    {
      buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      mimetype: "image/png",
    },
    { buffer: Buffer.from([255, 216, 255]), mimetype: "image/jpeg" },
    { buffer: Buffer.from("RIFF1234WEBP"), mimetype: "image/webp" },
  ])("recusa comprovante em $mimetype", (file) => {
    expect(() => validarComprovante(file as Express.Multer.File)).toThrow(
      expect.objectContaining({ statusCode: 415 }),
    );
  });

  it.each([
    { buffer: Buffer.alloc(0), mimetype: "application/pdf" },
    {
      buffer: Buffer.from("<script>teste</script>"),
      mimetype: "application/pdf",
    },
    { buffer: Buffer.from("%PDF-1.7"), mimetype: "text/html" },
    { buffer: Buffer.alloc(5 * 1024 * 1024 + 1), mimetype: "application/pdf" },
  ])("recusa arquivo vazio, incompatível ou excessivo", (file) => {
    expect(() => validarComprovante(file as Express.Multer.File)).toThrow();
  });
});
