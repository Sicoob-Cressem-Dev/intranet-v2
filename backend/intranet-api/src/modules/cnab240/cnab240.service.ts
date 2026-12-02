
import { Buffer } from "node:buffer";
import { ZodError } from "zod";

import { parseCnabExcel } from "./parsers/excel.parser";
import { cnabExcelParseResultSchema } from "./cnab240.schema";

import type { CnabExcelValidado } from "./cnab240.schema";

export async function validarPlanilhaCnab(
  buffer: Buffer
): Promise<CnabExcelValidado> {
  if (!buffer.length) {
    throw new Error("O arquivo Excel está vazio.");
  }

  let resultado;

  try {
    resultado = await parseCnabExcel(buffer);
  } catch (error) {
    throw new Error(
      error instanceof Error
        ? `Não foi possível interpretar a planilha: ${error.message}`
        : "Não foi possível interpretar a planilha."
    );
  }

  try {
    return cnabExcelParseResultSchema.parse(resultado);
  } catch (error) {
    if (error instanceof ZodError) {
      const mensagens = error.issues.map((issue) => {
        const campo = issue.path.join(".");
        return campo ? `${campo}: ${issue.message}` : issue.message;
      });

      throw new Error(
        `A planilha contém dados inválidos: ${mensagens.join("; ")}`
      );
    }

    throw error;
  }
}
