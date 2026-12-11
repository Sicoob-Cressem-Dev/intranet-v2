import { useRef, useState, type SubmitEvent } from "react";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import { ModalSection } from "@/src/components/ui/modal";
import { TextInput } from "@/src/components/ui/text-input";
import {
  devolverSolicitacaoPatrocinio,
  mensagemConsultaPatrocinio,
  registrarParecerPatrocinio,
} from "@/src/services/patrocinio.service";
import type {
  AcaoParecerPatrocinio,
  DetalhePatrocinio,
  DestinoDevolucaoPatrocinio,
} from "@/src/types/patrocinio.types";
import { AreaTextoPatrocinio, SelectPatrocinio } from "./patrocinio-campos";

const encaminhamentos = {
  GERENCIA: { label: "Encaminhar ao Marketing", limite: 570 },
  MARKETING: { label: "Encaminhar à Diretoria", limite: 500 },
  DIRETORIA: { label: "Encaminhar ao Conselho", limite: 285 },
} as const;

const nomesDestinos: Record<DestinoDevolucaoPatrocinio, string> = {
  SOLICITANTE: "Solicitante",
  GERENCIA: "Gerência",
  MARKETING: "Marketing",
  DIRETORIA: "Diretoria",
};

type Acao = AcaoParecerPatrocinio | "devolver";

export function PatrocinioParecer({
  detalhe,
  onRegistrado,
  onAtualizar,
}: {
  detalhe: DetalhePatrocinio;
  onRegistrado: (mensagem: string) => void;
  onAtualizar: () => void;
}) {
  const { acoes, pareceres } = detalhe;
  const encaminhamento =
    acoes.etapa && acoes.etapa !== "CONSELHO"
      ? encaminhamentos[acoes.etapa]
      : null;
  const opcoes: { value: Acao; label: string }[] = [];

  if (acoes.encaminhar && encaminhamento)
    opcoes.push({ value: "encaminhar", label: encaminhamento.label });
  if (acoes.aprovar)
    opcoes.push({ value: "aprovar", label: "Aprovar solicitação" });
  if (acoes.reprovar)
    opcoes.push({ value: "reprovar", label: "Reprovar solicitação" });
  if (acoes.devolucoes.length)
    opcoes.push({ value: "devolver", label: "Devolver para correção" });

  const [acao, setAcao] = useState<Acao | "">(
    opcoes.length === 1 ? opcoes[0].value : "",
  );
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [destino, setDestino] = useState<DestinoDevolucaoPatrocinio | "">("");
  const envioAtivo = useRef(false);

  if (!opcoes.length) return null;

  const exigeEvento =
    acao === "encaminhar" &&
    (acoes.etapa === "GERENCIA" || acoes.etapa === "DIRETORIA");
  const editaEvento =
    exigeEvento ||
    ((acao === "aprovar" || acao === "reprovar") && acoes.editaEventoConselho);
  const anterior =
    editaEvento && acao !== "encaminhar"
      ? pareceres.find(({ etapa }) => etapa === "Conselho")?.texto
      : null;

  async function registrar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!acao || envioAtivo.current) return;

    const campos = new FormData(evento.currentTarget);
    const texto = String(campos.get("texto") ?? "");

    envioAtivo.current = true;
    setSalvando(true);
    setErro("");

    try {
      if (acao === "devolver") {
        if (!destino) return;

        await devolverSolicitacaoPatrocinio(detalhe.id, {
          versao: detalhe.versao,
          destino,
          motivo: String(campos.get("motivo") ?? ""),
        });
        onRegistrado("Solicitação devolvida para correção.");
        return;
      }

      await registrarParecerPatrocinio(detalhe.id, {
        acao,
        texto,
        versao: detalhe.versao,
        ...(acao === "encaminhar" &&
          acoes.emCorrecao && {
            observacao: String(campos.get("observacao") ?? ""),
          }),
        ...(editaEvento && {
          responsavelEvento: String(campos.get("responsavelEvento") ?? ""),
          sugestoesParticipantes: String(
            campos.get("sugestoesParticipantes") ?? "",
          ),
        }),
      });
      onRegistrado(
        acao === "encaminhar" && acoes.emCorrecao
          ? "Correção registrada e solicitação reenviada."
          : "Parecer registrado com sucesso.",
      );
    } catch (falha) {
      setErro(
        mensagemConsultaPatrocinio(
          falha,
          "Não foi possível confirmar a movimentação. Atualize os detalhes antes de tentar novamente.",
        ),
      );
    } finally {
      envioAtivo.current = false;
      setSalvando(false);
    }
  }

  return (
    <ModalSection title="Registrar parecer" tone="accent">
      <form className="space-y-3" onSubmit={registrar}>
        <fieldset className="space-y-3" disabled={salvando}>
          {opcoes.length > 1 && (
            <SelectPatrocinio
              label="Ação"
              name="acao"
              options={opcoes}
              onChange={(valor) =>
                setAcao(
                  opcoes.find(({ value }) => value === valor)?.value ?? "",
                )
              }
            />
          )}

          {acao === "devolver" && (
            <div className="space-y-3">
              <SelectPatrocinio
                label="Destino da devolução"
                name="destino"
                defaultValue={destino}
                options={acoes.devolucoes.map((value) => ({
                  value,
                  label: nomesDestinos[value],
                }))}
                onChange={(valor) =>
                  setDestino(
                    acoes.devolucoes.find((item) => item === valor) ?? "",
                  )
                }
              />
              <AreaTextoPatrocinio
                label="Motivo da devolução"
                name="motivo"
                maxLength={1000}
                required
              />
            </div>
          )}

          {acao && acao !== "devolver" && (
            <AreaTextoPatrocinio
              key={acao === "encaminhar" ? "encaminhar" : "decisao"}
              label="Parecer"
              name="texto"
              defaultValue={anterior ?? ""}
              maxLength={acao === "encaminhar" ? encaminhamento?.limite : 700}
              required
            />
          )}

          {acao === "encaminhar" && acoes.emCorrecao && (
            <AreaTextoPatrocinio
              label="O que foi corrigido"
              name="observacao"
              maxLength={1000}
              required
            />
          )}

          {acao && editaEvento && (
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput
                label="Responsável pelo evento"
                name="responsavelEvento"
                defaultValue={detalhe.responsavelEvento ?? ""}
                maxLength={190}
                required={exigeEvento}
              />
              <TextInput
                label="Sugestões de participantes"
                name="sugestoesParticipantes"
                defaultValue={detalhe.sugestoesParticipantes ?? ""}
                maxLength={285}
                required={exigeEvento}
              />
            </div>
          )}
        </fieldset>

        {erro && <Alert variant="error">{erro}</Alert>}

        <div className="flex flex-wrap justify-end gap-2">
          {erro && (
            <Button variant="outline" onClick={onAtualizar}>
              Atualizar detalhes
            </Button>
          )}
          <Button
            type="submit"
            variant={acao === "reprovar" ? "danger" : "primary"}
            loading={salvando}
            disabled={!acao || (acao === "devolver" && !destino)}
          >
            {opcoes.find(({ value }) => value === acao)?.label ??
              "Registrar parecer"}
          </Button>
        </div>
      </form>
    </ModalSection>
  );
}
