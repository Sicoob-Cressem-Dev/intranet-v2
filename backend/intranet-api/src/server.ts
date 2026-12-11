import { env } from "./config/env";
import { app } from "./app";
import { initOraclePool, closeOraclePool } from "./config/oracle";
import { iniciarEncaminhamentoFeriasPatrocinio } from "./modules/patrocinio/patrocinio.ferias.service";
import { aguardarNotificacoesPatrocinio } from "./modules/patrocinio/patrocinio.notificacoes.service";
import { iniciarEncaminhamentoPorFerias } from "./modules/reembolso/reembolso.ferias.service";
import { aguardarNotificacoesReembolso } from "./modules/reembolso/reembolso.notificacoes.service";

async function bootstrap() {
  await initOraclePool();
  const pararRotinaFerias = iniciarEncaminhamentoPorFerias();
  const pararRotinaFeriasPatrocinio = iniciarEncaminhamentoFeriasPatrocinio();

  const server = app.listen(env.PORT, () => {
    console.log(`API iniciada em http://localhost:${env.PORT}`);
    console.log(`Documentação em http://localhost:${env.PORT}/docs`);
  });

  async function shutdown() {
    server.close(async () => {
      await Promise.all([pararRotinaFerias(), pararRotinaFeriasPatrocinio()]);
      await Promise.all([
        aguardarNotificacoesReembolso(),
        aguardarNotificacoesPatrocinio(),
      ]);
      await closeOraclePool();
      process.exit(0);
    });
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

bootstrap().catch((error) => {
  console.error("Erro ao iniciar a API:", error);
  process.exit(1);
});
