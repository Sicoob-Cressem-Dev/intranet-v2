import oracledb from "oracledb";
import { env } from "./env";

export async function initOraclePool() {
  await oracledb.createPool({
    user: env.ORACLE_USER,
    password: env.ORACLE_PASSWORD,
    connectString: env.ORACLE_CONNECT_STRING,
    poolMin: 1,
    poolMax: 5,
    poolIncrement: 1,
  });

  console.log("Pool Oracle inicializado com sucesso.");
}

export async function closeOraclePool() {
  await oracledb.getPool().close(10);
}