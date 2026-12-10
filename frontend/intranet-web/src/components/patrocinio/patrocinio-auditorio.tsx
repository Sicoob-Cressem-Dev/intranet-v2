import { useContext, useState } from "react";
import { TextInput } from "@/src/components/ui/text-input";
import {
  AreaTextoPatrocinio,
  ContextoValoresPatrocinio,
  SelectPatrocinio,
  opcoesSimNao,
} from "./patrocinio-campos";

const plataformas = ["YouTube", "Zoom", "Teams"];

const limiteObservacoes = 300;

const codificador = new TextEncoder();

export function PatrocinioAuditorio({
  oculto,
  plataformasAtivas,
}: {
  oculto: boolean;
  plataformasAtivas?: string[];
}) {
  const valores = useContext(ContextoValoresPatrocinio);
  const [usaMicrofone, definirUsoMicrofone] = useState(
    valores.usaMicrofone === "1",
  );
  const [usaProjetor, definirUsoProjetor] = useState(
    valores.usaProjetor === "1",
  );
  const [transmiteAoVivo, definirTransmissao] = useState(
    valores.transmiteAoVivo === "1",
  );
  const [usaInternetDedicada, definirInternetDedicada] = useState(
    valores.usaInternetDedicada === "1",
  );

  return (
    <fieldset
      hidden={oculto}
      disabled={oculto}
      className="min-w-0 space-y-4 rounded-2xl border border-slate-200 p-4"
    >
      <legend className="px-1 text-sm font-semibold text-slate-700">
        Auditório da Sede
      </legend>

      <div className="grid gap-4 md:grid-cols-2">
        <TextInput
          label="Estimativa de convidados"
          name="estimativaConvidados"
          defaultValue={valores.estimativaConvidados}
          type="number"
          min={1}
          step={1}
          required
        />
        <SelectPatrocinio
          label="Uso de microfone?"
          name="usaMicrofone"
          options={opcoesSimNao}
          onChange={(valor) => definirUsoMicrofone(valor === "1")}
        />

        <fieldset hidden={!usaMicrofone} disabled={!usaMicrofone}>
          <TextInput
            label="Quantidade de microfones"
            name="quantidadeMicrofones"
            defaultValue={valores.quantidadeMicrofones}
            type="number"
            min={1}
            step={1}
            required
          />
        </fieldset>

        <SelectPatrocinio
          label="Uso de projeção?"
          name="usaProjetor"
          options={opcoesSimNao}
          onChange={(valor) => definirUsoProjetor(valor === "1")}
        />

        <fieldset hidden={!usaProjetor} disabled={!usaProjetor}>
          <SelectPatrocinio
            label="Apresentação via"
            name="tipoApresentacao"
            options={[
              { value: "POSSUI NOTEBOOK PROPRIO", label: "Notebook próprio" },
              {
                value: "PRECISA DE NOTEBOOK DO TI",
                label: "Notebook da TI",
              },
            ]}
          />
        </fieldset>

        <SelectPatrocinio
          label="Uso de áudio externo?"
          name="usaAudioExterno"
          options={opcoesSimNao}
        />
        <SelectPatrocinio
          label="Tem operador de som ou apresentação?"
          name="temOperador"
          options={opcoesSimNao}
        />
        <SelectPatrocinio
          label="Haverá transmissão ao vivo?"
          name="transmiteAoVivo"
          options={opcoesSimNao}
          onChange={(valor) => definirTransmissao(valor === "1")}
        />

        <fieldset
          hidden={!transmiteAoVivo}
          disabled={!transmiteAoVivo}
          className="min-w-0"
        >
          <legend className="text-xs font-semibold text-slate-600">
            Plataformas de transmissão
          </legend>

          <div className="mt-2 flex flex-wrap gap-4">
            {plataformas.map((plataforma) => (
              <label
                key={plataforma}
                className="flex items-center gap-2 text-sm text-slate-700"
              >
                <input
                  type="checkbox"
                  name="plataformas"
                  value={plataforma}
                  defaultChecked={plataformasAtivas?.includes(plataforma)}
                  className="size-4 accent-primary"
                />
                {plataforma}
              </label>
            ))}
          </div>
        </fieldset>

        <SelectPatrocinio
          label="Precisa de internet dedicada?"
          name="usaInternetDedicada"
          options={opcoesSimNao}
          onChange={(valor) => definirInternetDedicada(valor === "1")}
        />

        <fieldset hidden={!usaInternetDedicada} disabled={!usaInternetDedicada}>
          <TextInput
            label="Justificativa da internet dedicada"
            name="justificativaInternet"
            defaultValue={valores.justificativaInternet}
            required
          />
        </fieldset>
      </div>

      <AreaTextoPatrocinio
        label={`Observações adicionais (até ${limiteObservacoes} caracteres)`}
        name="observacoesAuditorio"
        maxLength={limiteObservacoes}
        onInput={({ currentTarget }) => {
          const texto = currentTarget.value.trim().toUpperCase();
          const excedeu = codificador.encode(texto).length > limiteObservacoes;
          currentTarget.setCustomValidity(
            excedeu
              ? "Reduza o texto. Acentos e símbolos podem ocupar mais espaço."
              : "",
          );
        }}
        required
      />
    </fieldset>
  );
}
