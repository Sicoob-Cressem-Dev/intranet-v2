import { useContext, useState } from "react";
import { PatrocinioAuditorio } from "./patrocinio-auditorio";
import {
  CampoMoedaPatrocinio,
  ContextoValoresPatrocinio,
  SecaoFormularioPatrocinio,
  SelectPatrocinio,
  opcoesSimNao,
} from "./patrocinio-campos";

export function PatrocinioApoio({
  temApoioFinanceiro,
  onApoioFinanceiroChange,
  plataformasAtivas,
  emModal,
}: {
  temApoioFinanceiro: boolean;
  onApoioFinanceiroChange: (valor: boolean) => void;
  plataformasAtivas?: string[];
  emModal?: boolean;
}) {
  const valores = useContext(ContextoValoresPatrocinio);
  const [precisaInsumos, definirInsumos] = useState(
    valores.precisaInsumos === "1",
  );
  const [precisaAuditorio, definirAuditorio] = useState(
    valores.precisaAuditorio === "1",
  );
  const [usaSede, definirUsoSede] = useState(valores.auditorioSede === "1");

  return (
    <SecaoFormularioPatrocinio emModal={emModal} title="Apoio solicitado">
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <SelectPatrocinio
            label="Precisa de apoio financeiro?"
            name="apoioFinanceiro"
            options={opcoesSimNao}
            defaultValue="0"
            onChange={(valor) => onApoioFinanceiroChange(valor === "1")}
          />

          <fieldset hidden={!temApoioFinanceiro} disabled={!temApoioFinanceiro}>
            <CampoMoedaPatrocinio
              label="Valor solicitado"
              name="valorSolicitado"
            />
          </fieldset>

          <SelectPatrocinio
            label="Precisa de insumos?"
            name="precisaInsumos"
            options={opcoesSimNao}
            defaultValue="0"
            onChange={(valor) => definirInsumos(valor === "1")}
          />

          <fieldset hidden={!precisaInsumos} disabled={!precisaInsumos}>
            <CampoMoedaPatrocinio
              label="Estimativa de valor dos insumos"
              name="estimativaInsumos"
            />
          </fieldset>

          <SelectPatrocinio
            label="Precisa de motorista?"
            name="precisaMotorista"
            options={opcoesSimNao}
            defaultValue="0"
          />
          <SelectPatrocinio
            label="Precisa de funcionários?"
            name="precisaFuncionarios"
            options={opcoesSimNao}
            defaultValue="0"
          />
          <SelectPatrocinio
            label="Precisa de auditório?"
            name="precisaAuditorio"
            options={opcoesSimNao}
            defaultValue="0"
            onChange={(valor) => definirAuditorio(valor === "1")}
          />

          <fieldset hidden={!precisaAuditorio} disabled={!precisaAuditorio}>
            <legend className="text-xs font-semibold text-slate-600">
              Local do auditório
            </legend>

            <div className="mt-2 flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  name="auditorioCentro"
                  defaultChecked={valores.auditorioCentro === "1"}
                  className="size-4 accent-primary"
                />
                Centro de Convivência
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  name="auditorioSede"
                  className="size-4 accent-primary"
                  checked={usaSede}
                  onChange={(event) =>
                    definirUsoSede(event.currentTarget.checked)
                  }
                />
                Sede
              </label>
            </div>
          </fieldset>
        </div>

        <PatrocinioAuditorio
          oculto={!precisaAuditorio || !usaSede}
          plataformasAtivas={plataformasAtivas}
        />
      </div>
    </SecaoFormularioPatrocinio>
  );
}
