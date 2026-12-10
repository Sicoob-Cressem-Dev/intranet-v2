import { randomBytes } from "node:crypto";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import jwt from "jsonwebtoken";
import oracledb from "oracledb";
import { AD_GROUPS } from "../../src/config/ad-groups";
import { contextoHomologacaoPatrocinio } from "../../src/modules/patrocinio/patrocinio.homologacao";
import { lerConfiguracaoHomologacao } from "../reembolso-teste/homologacao";

const host = "127.0.0.1";

const porta = 3193;

const frontend = `http://${host}:3192`;

const cookieTeste = "patrocinio_teste";

const perfis = [
  { id: "solicitante", rotulo: "Solicitante", login: "SOLICITANTE.TESTE" },
  { id: "gerencia", rotulo: "Gerência", login: "GERENTE.TESTE" },
  { id: "marketing", rotulo: "Marketing", login: "FINANCEIRO.TESTE" },
  { id: "diretoria", rotulo: "Diretoria", login: "DIRETOR.TESTE" },
  { id: "conselho", rotulo: "Conselho", login: "SUPERIOR.TESTE" },
] as const;

type Funcionario = {
  login: string;
  nome: string;
  id: number;
  gerencia: number | null;
  nivel: string | null;
};

async function carregarFuncionarios() {
  const conexao = await oracledb.getPool().getConnection();

  try {
    const resultado = await conexao.execute<Funcionario>(
      `SELECT UPPER(TRIM(f.NM_LOGIN)) AS "login", TRIM(f.NM_FUNCIONARIO) AS "nome",
              f.ID_FUNCIONARIO AS "id", f.CD_GERENCIA AS "gerencia",
              UPPER(TRIM(c.NM_NIVEL)) AS "nivel"
         FROM DBACRESSEM.FUNCIONARIOS_SICOOB_CRESSEM f
         LEFT JOIN DBACRESSEM.CARGO_GERENTES_SICOOB_CRESSEM c ON c.ID_CARGO = f.ID_CARGO
        WHERE f.SN_ATIVO = 1 AND INSTR(:logins, ',' || UPPER(TRIM(f.NM_LOGIN)) || ',') > 0`,
      { logins: "," + perfis.map(({ login }) => login).join(",") + "," },
      { outFormat: oracledb.OUT_FORMAT_OBJECT },
    );
    const cadastros = perfis.map(({ login }) => {
      const perfil = login.split(".")[0];
      const encontrados = (resultado.rows ?? []).filter(
        (linha) => linha.login === login,
      );
      if (
        encontrados.length !== 1 ||
        encontrados[0].nome?.toUpperCase() !== "TESTE REEMBOLSO " + perfil
      ) {
        throw new Error(
          `Confira o cadastro ativo de ${login} feito pelo script de teste do Reembolso.`,
        );
      }

      return encontrados[0];
    });
    const [solicitante, gerente, , diretor] = cadastros;
    if (solicitante.gerencia !== gerente.id || diretor.nivel !== "DIRETORIA") {
      throw new Error(
        "Confira o vínculo de SOLICITANTE.TESTE com GERENTE.TESTE e o cargo de DIRETOR.TESTE.",
      );
    }

    return new Map(cadastros.map((cadastro) => [cadastro.login, cadastro]));
  } finally {
    await conexao.close();
  }
}

async function iniciar() {
  if (
    !process.argv.includes("--oracle") ||
    !process.argv.includes("--mesmo-banco")
  ) {
    throw new Error(
      "Execute com --oracle --mesmo-banco para usar o Oracle configurado no .env.",
    );
  }

  const { configuracao, destino } = lerConfiguracaoHomologacao(true);
  const segredo = randomBytes(32).toString("hex");
  const logins = perfis.map(({ login }) => login);
  const marketing = perfis[2].login;
  Object.assign(process.env, configuracao, {
    NODE_ENV: "test",
    JWT_SECRET: segredo,
    FRONTEND_URL: frontend,
    EMAIL_MODO_TESTE: "true",
    EMAIL_DESTINO_TESTE: destino,
    PATROCINIO_NOTIFICACOES_ATIVAS: "true",
    PATROCINIO_FERIAS_ATIVO: "false",
    PATROCINIO_CONSELHO_LOGINS: perfis[4].login,
  });

  const { initOraclePool, closeOraclePool } =
    await import("../../src/config/oracle.js");
  const { patrocinioRoutes } =
    await import("../../src/modules/patrocinio/patrocinio.routes.js");
  const { aguardarNotificacoesPatrocinio } =
    await import("../../src/modules/patrocinio/patrocinio.notificacoes.service.js");
  const { authMiddleware } =
    await import("../../src/shared/middleware/auth.middleware.js");
  const { csrfMiddleware } =
    await import("../../src/shared/middleware/csrf.middleware.js");
  const { errorMiddleware } =
    await import("../../src/shared/middleware/error.middleware.js");
  const { createAuthController } =
    await import("../../src/modules/auth/auth.controller.js");
  const auth = createAuthController({ authenticate: async () => null });
  const app = express();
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
  app.use("/v1", csrfMiddleware, (req, res, next) => {
    if (req.get("Origin") !== frontend) {
      res.sendStatus(403);
      return;
    }

    req.cookies.access_token = req.cookies[cookieTeste];
    next();
  });

  await initOraclePool();
  let funcionarios: Awaited<ReturnType<typeof carregarFuncionarios>>;
  try {
    funcionarios = await carregarFuncionarios();
  } catch (erro) {
    await closeOraclePool();
    throw erro;
  }

  app.get("/v1/patrocinio-teste/sessao", (req, res) => {
    const token = req.cookies[cookieTeste];
    let perfil: string | null = null;
    if (typeof token === "string") {
      try {
        const dados = jwt.verify(token, segredo, { algorithms: ["HS256"] });
        perfil =
          typeof dados === "string"
            ? null
            : (perfis.find(({ login }) => login === dados.sub)?.id ?? null);
      } catch {
        res.clearCookie(cookieTeste);
      }
    }

    res.json({
      ambiente: "patrocinio-teste",
      persistencia: "oracle",
      perfil,
      perfis: perfis.map(({ id, rotulo }) => ({ id, rotulo })),
    });
  });
  app.post("/v1/patrocinio-teste/sessao", (req, res) => {
    const perfil = perfis.find(({ id }) => id === req.body?.perfil);
    const funcionario = perfil && funcionarios.get(perfil.login);
    if (!funcionario) {
      res.sendStatus(400);
      return;
    }

    const token = jwt.sign(
      {
        sub: funcionario.login,
        nome_completo: funcionario.nome,
        department: "TESTE",
        physicalDeliveryOfficeName: "",
        email: "",
        ramal: "",
        grupos: [AD_GROUPS.TODO_MUNDO],
      },
      segredo,
      { algorithm: "HS256", expiresIn: "8h" },
    );
    res.cookie(cookieTeste, token, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 8 * 60 * 60 * 1000,
    });
    res.sendStatus(204);
  });
  app.get("/v1/auth/me", authMiddleware, auth.me);
  app.post("/v1/auth/logout", (_req, res) => {
    res
      .clearCookie(cookieTeste)
      .json({ message: "Sessão fictícia encerrada." });
  });
  app.get("/v1/dashboard/acessos", (_req, res) => res.json([]));
  app.use(
    "/v1/patrocinios",
    authMiddleware,
    (_req, _res, next) => {
      contextoHomologacaoPatrocinio.run({ logins, marketing }, next);
    },
    patrocinioRoutes,
  );
  app.use(errorMiddleware);

  const servidor = app.listen(porta, host, () => {
    console.log(`API de teste em http://${host}:${porta}`);
    console.log(`Abra ${frontend}/auth/solicitacao_patrocinio`);
  });
  servidor.once("error", (erro) => {
    console.error(erro.message);
    process.exitCode = 1;
    void closeOraclePool();
  });

  function encerrar() {
    servidor.close(() => {
      void aguardarNotificacoesPatrocinio().then(closeOraclePool);
    });
  }

  process.once("SIGINT", encerrar);
  process.once("SIGTERM", encerrar);
}

iniciar().catch((erro: unknown) => {
  console.error(
    erro instanceof Error
      ? erro.message
      : "Falha ao iniciar o teste do Patrocínio.",
  );
  process.exitCode = 1;
});
