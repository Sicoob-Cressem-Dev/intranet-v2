import { randomBytes } from "node:crypto";
import { mkdtemp, readdir, rmdir, unlink } from "node:fs/promises";
import { networkInterfaces, tmpdir } from "node:os";
import path from "node:path";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import { AD_GROUPS } from "../../src/config/ad-groups";
import type { FuncionarioReembolso } from "../../src/modules/reembolso/reembolso.types";
import { authMiddleware } from "../../src/shared/middleware/auth.middleware";
import { errorMiddleware } from "../../src/shared/middleware/error.middleware";
import {
  carregarPerfisHomologacao,
  lerConfiguracaoHomologacao,
  restringirContextoHomologacao,
  validarBancoHomologacao,
} from "./homologacao";
import {
  gerarComprovanteTeste,
  montarPainel,
  rotulosPerfil,
  type MensagemSimulada,
} from "./painel";
import {
  cadastro,
  criarPersistenciaSimulada,
  perfis,
  type Perfil,
} from "./persistencia";

const host = "127.0.0.1";

const porta = 3191;

const painel = `http://${host}:${porta}`;

const frontend = `http://${host}:3190`;

const nomeCookie = "reembolso_teste";

const remetente = "intranet@empresa.example";

function ehPerfil(valor: unknown): valor is Perfil {
  return typeof valor === "string" && Object.hasOwn(perfis, valor);
}

function capturarEnvios(mensagens: MensagemSimulada[], destino?: string) {
  const fetchOriginal = globalThis.fetch;
  const tokenUrl = `https://login.microsoftonline.com/${process.env.TENANTID?.trim()}/oauth2/v2.0/token`;
  const envioUrl = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(process.env.DEPARTAMENTBOX?.trim() ?? "")}/sendMail`;
  const estado = { autenticacao: "" };

  globalThis.fetch = async (entrada, opcoes) => {
    const url = entrada instanceof Request ? entrada.url : String(entrada);
    if (opcoes?.method === "POST" && url === tokenUrl) {
      if (!destino) return Response.json({ access_token: "token-ficticio" });
      try {
        const resposta = await fetchOriginal(entrada, opcoes);
        estado.autenticacao = resposta.ok
          ? ""
          : `O Microsoft Entra retornou HTTP ${resposta.status} ao autenticar.`;
        return resposta;
      } catch (erro) {
        estado.autenticacao = "Falha de conexão com o Microsoft Entra.";
        throw erro;
      }
    }
    if (
      opcoes?.method === "POST" &&
      url === envioUrl &&
      typeof opcoes.body === "string"
    ) {
      const mensagem = JSON.parse(opcoes.body) as MensagemSimulada;
      if (!destino) {
        mensagens.unshift(mensagem);
        return new Response(null, { status: 202 });
      }

      const destinatarios = mensagem.message?.toRecipients;
      if (
        destinatarios?.length !== 1 ||
        destinatarios[0]?.emailAddress?.address !== destino
      ) {
        throw new Error(
          "O envio de homologação exige o destinatário único configurado.",
        );
      }

      mensagens.unshift(mensagem);
      try {
        const resposta = await fetchOriginal(entrada, opcoes);
        mensagem.entrega =
          resposta.status === 202
            ? "Aceito pelo Graph"
            : `Graph recusou o envio (HTTP ${resposta.status})`;
        return resposta;
      } catch (erro) {
        mensagem.entrega = "Falha de conexão com o Graph";
        throw erro;
      }
    }
    throw new Error(
      "Requisição externa fora do escopo do painel de Reembolso.",
    );
  };
  return estado;
}

async function iniciar() {
  const usarOracle = process.argv.includes("--oracle");
  const mesmoBanco = process.argv.includes("--mesmo-banco");
  if (mesmoBanco && !usarOracle)
    throw new Error("Use --oracle junto com --mesmo-banco.");
  const homologacao = usarOracle
    ? lerConfiguracaoHomologacao(mesmoBanco)
    : null;
  if (homologacao) await validarBancoHomologacao(homologacao);

  const pasta = await mkdtemp(path.join(tmpdir(), "reembolso-manual-"));
  const segredo = randomBytes(32).toString("hex");
  const mensagens: MensagemSimulada[] = [];
  const ips = Object.values(networkInterfaces())
    .flatMap((interfaces) => interfaces ?? [])
    .filter(
      (interfaceRede) =>
        interfaceRede.family === "IPv4" && !interfaceRede.internal,
    )
    .map((interfaceRede) => interfaceRede.address);

  Object.assign(
    process.env,
    homologacao?.configuracao ?? {
      ORACLE_USER: "reembolso-teste",
      ORACLE_PASSWORD: "reembolso-teste",
      ORACLE_CONNECT_STRING: "reembolso-teste",
      EMAIL_ALLOWED_IPS: ips.join(","),
      TENANTID: "reembolso-teste",
      CLIENTID: "reembolso-teste",
      CLIENTSECRET: "reembolso-teste",
      DEPARTAMENTBOX: remetente,
    },
    {
      DOTENV_CONFIG_PATH: path.join(pasta, ".env"),
      NODE_ENV: "test",
      PORT: String(porta),
      FRONTEND_URL: frontend,
      JWT_SECRET: segredo,
      REEMBOLSO_COMPROVANTES_LEGADO_PATH: "",
      REEMBOLSO_COMPROVANTES_LEGADO_ORIGEM: "",
      REEMBOLSO_SECRETARIA_DIRETORIA_LOGINS: "",
      REEMBOLSO_NOTIFICACOES_ATIVAS: "true",
      REEMBOLSO_FERIAS_ATIVO: "false",
      REEMBOLSO_FINANCEIRO_EMAIL:
        homologacao?.destino ?? "financeiro@empresa.example",
      REEMBOLSO_DEBUG_EMAIL: "",
      EMAIL_MODO_TESTE: homologacao ? "true" : "false",
      EMAIL_DESTINO_TESTE: homologacao?.destino ?? "",
    },
  );
  if (homologacao) delete process.env.REEMBOLSO_COMPROVANTES_PATH;
  else process.env.REEMBOLSO_COMPROVANTES_PATH = pasta;

  const estadoEmail = capturarEnvios(mensagens, homologacao?.destino);

  const { reembolsoRepository } =
    await import("../../src/modules/reembolso/reembolso.repository.js");
  let equipe: Record<Perfil, FuncionarioReembolso> = perfis;
  let cpf = cadastro.cpfFuncionario;
  let fecharOracle: (() => Promise<void>) | undefined;
  if (homologacao) {
    const { initOraclePool, closeOraclePool } =
      await import("../../src/config/oracle.js");
    await initOraclePool();
    fecharOracle = closeOraclePool;
    try {
      const perfisOracle = await reembolsoRepository.consultar(
        carregarPerfisHomologacao,
      );
      equipe = perfisOracle.cadastrados;
      cpf = perfisOracle.cpf;
    } catch (erro) {
      await fecharOracle();
      throw erro;
    }

    const idBeneficiario = equipe.solicitante.ID_FUNCIONARIO;
    const { consultar, transacionar } = reembolsoRepository;
    reembolsoRepository.consultar = (acao) =>
      consultar((ctx) =>
        acao(restringirContextoHomologacao(ctx, cpf, idBeneficiario)),
      );
    reembolsoRepository.transacionar = (acao, auditoria) =>
      transacionar(
        (ctx) => acao(restringirContextoHomologacao(ctx, cpf, idBeneficiario)),
        auditoria,
      );
  } else {
    const { nomeComprovante } =
      await import("../../src/modules/reembolso/reembolso.storage.js");
    const contexto = criarPersistenciaSimulada(nomeComprovante);
    reembolsoRepository.consultar = async (acao) => acao(contexto);
    reembolsoRepository.transacionar = async (acao) => acao(contexto);
  }

  const { reembolsoRoutes } =
    await import("../../src/modules/reembolso/reembolso.routes.js");
  const { aguardarNotificacoesReembolso } =
    await import("../../src/modules/reembolso/reembolso.notificacoes.service.js");
  const { csrfMiddleware } =
    await import("../../src/shared/middleware/csrf.middleware.js");
  const { createAuthController } =
    await import("../../src/modules/auth/auth.controller.js");

  const app = express();
  const auth = createAuthController({ authenticate: async () => null });
  const pdfExemplo = gerarComprovanteTeste();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    if (req.get("Host") !== `${host}:${porta}`) {
      res.sendStatus(403);
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  app.use(cors({ origin: frontend, credentials: true }));
  app.use(cookieParser());
  app.use(express.json());

  function perfilDaSessao(req: Request, res: Response): Perfil | null {
    const sessao = req.cookies[nomeCookie];
    if (typeof sessao !== "string") return null;
    try {
      const dados = jwt.verify(sessao, segredo, { algorithms: ["HS256"] });
      if (typeof dados !== "string" && ehPerfil(dados.perfil))
        return dados.perfil;
    } catch {
      res.clearCookie(nomeCookie);
    }
    return null;
  }

  function criarSessaoTeste(res: Response, perfil: Perfil) {
    const funcionario = equipe[perfil];
    const token = jwt.sign(
      {
        perfil,
        sub: funcionario.NM_LOGIN ?? perfis[perfil].NM_LOGIN,
        nome_completo: funcionario.NM_FUNCIONARIO,
        department: "TESTE",
        physicalDeliveryOfficeName: "",
        email: homologacao?.destino ?? funcionario.EMAIL ?? "",
        ramal: "",
        grupos:
          perfil === "financeiro"
            ? [AD_GROUPS.FINANCEIRO, AD_GROUPS.TODO_MUNDO]
            : [AD_GROUPS.TODO_MUNDO],
      },
      segredo,
      { algorithm: "HS256", expiresIn: "8h" },
    );
    res.cookie(nomeCookie, token, { httpOnly: true, sameSite: "lax" });
  }

  app.get("/", async (req, res) => {
    await aguardarNotificacoesReembolso();
    res.type("html").send(
      montarPainel({
        frontend,
        cpf,
        perfil: perfilDaSessao(req, res) ?? undefined,
        mensagens,
        destinatarioHomologacao: homologacao?.destino,
        mesmoBanco,
        erroAutenticacaoEmail: estadoEmail.autenticacao,
      }),
    );
  });

  app.get("/comprovante-exemplo.pdf", (_req, res) => {
    res.attachment("comprovante-exemplo.pdf").send(pdfExemplo);
  });

  app.post("/sessao", express.urlencoded({ extended: false }), (req, res) => {
    const perfil: unknown = req.body?.perfil;
    if (req.get("Origin") !== painel || !ehPerfil(perfil)) {
      res.sendStatus(403);
      return;
    }
    criarSessaoTeste(res, perfil);
    res.redirect(303, "/");
  });

  app.use("/v1", csrfMiddleware, (req, _res, next) => {
    req.cookies.access_token = req.cookies[nomeCookie];
    next();
  });
  app.get("/v1/reembolso-teste/sessao", (req, res) => {
    if (req.get("Origin") !== frontend) {
      res.sendStatus(403);
      return;
    }

    res.json({
      ambiente: "reembolso-teste",
      persistencia: homologacao ? "oracle" : "memoria",
      perfil: perfilDaSessao(req, res),
      perfis: Object.entries(rotulosPerfil).map(([id, rotulo]) => ({
        id,
        rotulo,
      })),
      cpf,
    });
  });
  app.post("/v1/reembolso-teste/sessao", (req, res) => {
    const perfil: unknown = req.body?.perfil;
    if (req.get("Origin") !== frontend || !ehPerfil(perfil)) {
      res.sendStatus(403);
      return;
    }

    criarSessaoTeste(res, perfil);
    res.sendStatus(204);
  });
  app.get("/v1/auth/me", authMiddleware, auth.me);
  app.post("/v1/auth/logout", (_req, res) => {
    res.clearCookie(nomeCookie).json({ message: "Sessão fictícia encerrada." });
  });
  app.use("/v1/reembolsos", authMiddleware, reembolsoRoutes);
  app.use(errorMiddleware);

  const servidor = app.listen(porta, host, () => {
    console.log(
      homologacao
        ? `Painel com Oracle ${mesmoBanco ? "da API normal" : "de homologação"} em ${painel}`
        : `Painel e prévia dos e-mails em ${painel}`,
    );
    console.log(`Frontend de teste em ${frontend}`);
  });

  async function encerrar() {
    servidor.close();
    servidor.closeAllConnections();
    await aguardarNotificacoesReembolso();
    await fecharOracle?.();
    for (const arquivo of await readdir(pasta))
      await unlink(path.join(pasta, arquivo));
    await rmdir(pasta);
    process.exitCode = 0;
  }

  process.once("SIGINT", () => void encerrar());
  process.once("SIGTERM", () => void encerrar());
}

iniciar().catch((erro: unknown) => {
  console.error(erro);
  process.exitCode = 1;
});
