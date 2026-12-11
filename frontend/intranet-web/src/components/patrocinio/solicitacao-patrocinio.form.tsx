"use client";

import { useRouter } from "next/navigation";
import {
  useContext,
  useEffect,
  useRef,
  useState,
  type SubmitEvent,
} from "react";
import { FaPaperPlane } from "react-icons/fa";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import { TextInput } from "@/src/components/ui/text-input";
import { AD_GROUPS } from "@/src/config/ad-groups";
import { useMe } from "@/src/hooks/use-me";
import {
  enviarSolicitacaoPatrocinio,
  consultarOpcoesCadastroPatrocinio,
  type PatrocinioCriado,
} from "@/src/services/patrocinio.service";
import { hasAnyGroup } from "@/src/utils/access-control";
import type { EdicaoPatrocinio } from "@/src/types/patrocinio.types";
import { PatrocinioAgenda } from "./patrocinio-agenda";
import { PatrocinioApoio } from "./patrocinio-apoio";
import { rotulosStatusPatrocinio } from "./patrocinio-apresentacao";
import {
  AreaTextoPatrocinio,
  CampoDocumentoPatrocinio,
  CampoPdfPatrocinio,
  ContextoValoresPatrocinio,
  SecaoFormularioPatrocinio,
  SelectPatrocinio,
  opcoesSimNao,
} from "./patrocinio-campos";
import { PatrocinioPagamento } from "./patrocinio-pagamento";

type EstadoCidades =
  | { status: "carregando" }
  | { status: "erro" }
  | { status: "pronto"; cidades: string[] };

function CampoCidadePatrocinio({
  onPodeRegistrarInformal,
}: {
  onPodeRegistrarInformal: (permitido: boolean) => void;
}) {
  const [estado, definirEstado] = useState<EstadoCidades>({
    status: "carregando",
  });
  const [tentativa, definirTentativa] = useState(0);
  const cidadeAtual = useContext(ContextoValoresPatrocinio).cidade;

  useEffect(() => {
    const controle = new AbortController();

    async function carregarCidades() {
      try {
        const { cidades, podeRegistrarInformal } =
          await consultarOpcoesCadastroPatrocinio(controle.signal);

        if (!controle.signal.aborted) {
          definirEstado({ status: "pronto", cidades });
          onPodeRegistrarInformal(podeRegistrarInformal === true);
        }
      } catch {
        if (!controle.signal.aborted) {
          definirEstado({ status: "erro" });
        }
      }
    }

    void carregarCidades();

    return () => controle.abort();
  }, [tentativa, onPodeRegistrarInformal]);

  function tentarNovamente() {
    definirEstado({ status: "carregando" });
    definirTentativa((anterior) => anterior + 1);
  }

  const cidades = estado.status === "pronto" ? estado.cidades : [];
  const opcoes =
    cidadeAtual && !cidades.includes(cidadeAtual)
      ? [cidadeAtual, ...cidades]
      : cidades;

  const placeholder = {
    carregando: "Carregando cidades…",
    erro: "Cidades indisponíveis",
    pronto: cidades.length
      ? "Selecione uma cidade"
      : "Nenhuma cidade disponível",
  }[estado.status];

  return (
    <div className="space-y-2">
      <SelectPatrocinio
        label="Cidade do evento"
        name="cidade"
        options={opcoes.map((cidade) => ({ value: cidade, label: cidade }))}
        placeholder={placeholder}
        disabled={!opcoes.length}
      />

      {estado.status === "erro" && (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>Não foi possível carregar as cidades.</span>

            <Button size="sm" variant="outline" onClick={tentarNovamente}>
              Tentar novamente
            </Button>
          </div>
        </Alert>
      )}
    </div>
  );
}

export function CamposSolicitacaoPatrocinio({
  funcionario,
  onNovaSolicitacao,
  edicao,
  onCancelado,
  onReenviado,
}: {
  funcionario: string;
  onNovaSolicitacao?: () => void;
  edicao?: EdicaoPatrocinio;
  onCancelado?: () => void;
  onReenviado?: () => void;
}) {
  const router = useRouter();
  const valores = edicao?.valores ?? {};
  const emModal = Boolean(edicao);
  const [nomeFantasia, definirNomeFantasia] = useState(
    valores.nomeFantasia ?? "",
  );
  const [documento, definirDocumento] = useState(valores.documento ?? "");
  const [podeRegistrarInformal, definirPermissaoInformal] = useState(false);
  const [registroInformal, definirRegistroInformal] = useState(false);
  const [semFinsLucrativos, definirSemFinsLucrativos] = useState(
    valores.semFinsLucrativos === "1",
  );
  const [teveEventoAnterior, definirEventoAnterior] = useState(
    valores.eventoAnterior === "1",
  );
  const [temApoioFinanceiro, definirApoioFinanceiro] = useState(
    valores.apoioFinanceiro === "1",
  );
  const [enviando, definirEnvio] = useState(false);
  const [erro, definirErro] = useState("");
  const [resultado, definirResultado] = useState<PatrocinioCriado | null>(null);
  const envioAtivo = useRef(false);
  const arquivosAtuais = new Map(
    edicao?.anexos.map(({ campo, nome }) => [campo, nome]),
  );

  async function cadastrar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();

    if (envioAtivo.current) return;

    const formulario = new FormData(evento.currentTarget);

    envioAtivo.current = true;
    definirEnvio(true);
    definirErro("");

    try {
      const solicitacao = await enviarSolicitacaoPatrocinio(formulario, edicao);
      if (edicao) onReenviado?.();
      else {
        definirResultado(solicitacao);
        window.scrollTo({ top: 0 });
      }
    } catch (falha) {
      definirErro(
        falha instanceof Error
          ? falha.message
          : "Não foi possível enviar a solicitação.",
      );
    } finally {
      envioAtivo.current = false;
      definirEnvio(false);
    }
  }

  if (resultado) {
    const andamento = {
      "Pendente Gerencia": rotulosStatusPatrocinio.gerencia,
      "Pendente Diretoria": rotulosStatusPatrocinio.diretoria,
      "Pendente Conselho": rotulosStatusPatrocinio.conselho,
    }[resultado.andamento];

    return (
      <div className="space-y-4">
        <Alert variant="success">
          Solicitação <strong>nº {resultado.id}</strong> cadastrada com sucesso.{" "}
          Situação: <strong>{andamento}</strong>.
        </Alert>

        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() =>
              router.push(
                `/auth/gerenciamento_patrocinio?solicitacao=${encodeURIComponent(resultado.id)}`,
              )
            }
          >
            Ver no Gerenciamento
          </Button>
          <Button variant="outline" onClick={onNovaSolicitacao}>
            Cadastrar outra solicitação
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ContextoValoresPatrocinio value={valores}>
      <form className="space-y-6" autoComplete="off" onSubmit={cadastrar}>
        {edicao?.motivo && (
          <Alert variant="warning">
            <strong>Motivo da devolução</strong>
            <p className="whitespace-pre-wrap wrap-break-word">
              {edicao.motivo}
            </p>
          </Alert>
        )}
        <SecaoFormularioPatrocinio emModal={emModal} title="Identificação">
          <p className="mb-4 text-sm text-slate-500">
            Aberta por: <strong>{funcionario}</strong>
          </p>

          {podeRegistrarInformal && !edicao && (
            <div className="mb-4 space-y-3">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  name="registroInformal"
                  checked={registroInformal}
                  onChange={(evento) =>
                    definirRegistroInformal(evento.currentTarget.checked)
                  }
                  className="size-4 accent-primary"
                />
                Registrar aprovação informal no Conselho
              </label>
              {registroInformal && (
                <AreaTextoPatrocinio
                  label="Relato da aprovação informal (opcional)"
                  name="relatoInformal"
                  maxLength={300}
                />
              )}
            </div>
          )}

          <div className="mb-4 grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
            <TextInput
              label="Nome fantasia"
              name="nomeFantasia"
              value={nomeFantasia}
              onChange={(event) =>
                definirNomeFantasia(event.currentTarget.value)
              }
              maxLength={100}
              required
            />
            <CampoDocumentoPatrocinio
              label="CPF/CNPJ"
              name="documento"
              value={documento}
              onChange={definirDocumento}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <SelectPatrocinio
              label="É uma entidade sem fins lucrativos?"
              name="semFinsLucrativos"
              options={opcoesSimNao}
              defaultValue="0"
              onChange={(valor) => definirSemFinsLucrativos(valor === "1")}
            />
          </div>
        </SecaoFormularioPatrocinio>

        <SecaoFormularioPatrocinio emModal={emModal} title="Dados do evento">
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <CampoCidadePatrocinio
                onPodeRegistrarInformal={definirPermissaoInformal}
              />
              <SelectPatrocinio
                label="Já realizou um evento com a cooperativa?"
                name="eventoAnterior"
                options={opcoesSimNao}
                defaultValue="0"
                onChange={(valor) => definirEventoAnterior(valor === "1")}
              />
            </div>

            <AreaTextoPatrocinio
              label="Descrição da solicitação"
              name="descricaoSolicitacao"
              maxLength={400}
              required
            />
            <AreaTextoPatrocinio
              label="Resumo do evento"
              name="resumoEvento"
              rows={4}
              maxLength={1900}
              required
            />

            <fieldset
              hidden={!teveEventoAnterior}
              disabled={!teveEventoAnterior}
            >
              <AreaTextoPatrocinio
                label="Retorno do último evento"
                name="retornoUltimoEvento"
                maxLength={285}
                required
              />
            </fieldset>
          </div>
        </SecaoFormularioPatrocinio>

        <PatrocinioAgenda iniciais={edicao?.dias} emModal={emModal} />

        <PatrocinioApoio
          emModal={emModal}
          temApoioFinanceiro={temApoioFinanceiro}
          onApoioFinanceiroChange={definirApoioFinanceiro}
          plataformasAtivas={edicao?.plataformas}
        />

        <PatrocinioPagamento
          emModal={emModal}
          nomeFantasia={nomeFantasia}
          documento={documento}
          temApoioFinanceiro={temApoioFinanceiro}
        />

        <SecaoFormularioPatrocinio
          emModal={emModal}
          destaque
          title="Anexos"
          description="Selecione os documentos em PDF, com até 100 MiB por arquivo."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <CampoPdfPatrocinio
              label="Ofício"
              name="oficio"
              existente={arquivosAtuais.get("oficio")}
            />
            <CampoPdfPatrocinio
              label="Painel SISBR"
              name="painelSisbr"
              existente={arquivosAtuais.get("painelSisbr")}
            />

            <fieldset hidden={!semFinsLucrativos} disabled={!semFinsLucrativos}>
              <CampoPdfPatrocinio
                label="Declaração de utilidade pública"
                name="declaracaoUtilidadePublica"
                existente={arquivosAtuais.get("declaracaoUtilidadePublica")}
              />
            </fieldset>
          </div>
        </SecaoFormularioPatrocinio>

        {edicao && (
          <SecaoFormularioPatrocinio emModal title="Reenvio" destaque>
            <AreaTextoPatrocinio
              label="O que foi corrigido"
              name="observacaoCorrecao"
              maxLength={1000}
              required
            />
          </SecaoFormularioPatrocinio>
        )}

        {erro && <Alert variant="error">{erro}</Alert>}

        <div className="flex flex-wrap justify-end gap-2">
          {edicao && (
            <Button
              variant="outline"
              size="lg"
              disabled={enviando}
              onClick={onCancelado}
            >
              Voltar aos detalhes
            </Button>
          )}
          <Button
            type="submit"
            size="lg"
            icon={<FaPaperPlane />}
            loading={enviando}
            loadingText="Enviando..."
          >
            {edicao ? "Reenviar solicitação" : "Enviar solicitação"}
          </Button>
        </div>
      </form>
    </ContextoValoresPatrocinio>
  );
}

export function SolicitacaoPatrocinioForm() {
  const { me } = useMe();
  const [numeroFormulario, definirNumeroFormulario] = useState(0);

  if (
    !me ||
    !hasAnyGroup(me.grupos, [AD_GROUPS.SUPORTE, AD_GROUPS.TODO_MUNDO])
  ) {
    return (
      <Alert variant="error">
        Seu usuário não tem acesso à solicitação de patrocínio.
      </Alert>
    );
  }

  return (
    <CamposSolicitacaoPatrocinio
      key={me.username + ":" + numeroFormulario}
      funcionario={me.nome_completo}
      onNovaSolicitacao={() => definirNumeroFormulario((atual) => atual + 1)}
    />
  );
}
