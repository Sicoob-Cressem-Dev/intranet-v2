import { useRef, useState } from "react";
import { FaPlus, FaTrashAlt } from "react-icons/fa";
import { Button } from "@/src/components/ui/button";
import { TextInput } from "@/src/components/ui/text-input";
import type { EdicaoPatrocinio } from "@/src/types/patrocinio.types";
import { SecaoFormularioPatrocinio } from "./patrocinio-campos";

export function PatrocinioAgenda({
  iniciais = [],
  emModal,
}: {
  iniciais?: EdicaoPatrocinio["dias"];
  emModal?: boolean;
}) {
  const totalInicial = Math.max(1, iniciais.length);
  const [dias, definirDias] = useState(() =>
    Array.from({ length: totalInicial }, (_, indice) => indice + 1),
  );
  const proximoDia = useRef(totalInicial + 1);

  function adicionarDia() {
    const id = proximoDia.current++;

    definirDias((atuais) => [...atuais, id]);
  }

  function removerDia(id: number) {
    definirDias((atuais) => atuais.filter((dia) => dia !== id));
  }

  return (
    <SecaoFormularioPatrocinio
      emModal={emModal}
      title="Dias e horários"
      actions={
        <Button variant="outline" icon={<FaPlus />} onClick={adicionarDia}>
          Adicionar dia
        </Button>
      }
    >
      <div className="space-y-4">
        {dias.map((dia, indice) => (
          <fieldset
            key={dia}
            className="min-w-0 rounded-2xl border border-slate-200 p-4"
          >
            <legend className="px-1 text-sm font-semibold text-slate-700">
              Dia {indice + 1}
            </legend>

            <div className="grid items-end gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
              <TextInput
                label="Data"
                name="dataEvento"
                defaultValue={iniciais[dia - 1]?.data}
                type="date"
                className="min-w-0"
                required
              />
              <TextInput
                label="Horário de início"
                name="inicioEvento"
                defaultValue={iniciais[dia - 1]?.inicio}
                type="time"
                className="min-w-0"
                required
              />
              <TextInput
                label="Horário de fim"
                name="fimEvento"
                defaultValue={iniciais[dia - 1]?.fim}
                type="time"
                className="min-w-0"
                required
              />

              {dias.length > 1 && (
                <Button
                  variant="danger"
                  size="lg"
                  iconOnly
                  icon={<FaTrashAlt />}
                  aria-label={"Remover dia " + (indice + 1)}
                  onClick={() => removerDia(dia)}
                />
              )}
            </div>
          </fieldset>
        ))}
      </div>
    </SecaoFormularioPatrocinio>
  );
}
