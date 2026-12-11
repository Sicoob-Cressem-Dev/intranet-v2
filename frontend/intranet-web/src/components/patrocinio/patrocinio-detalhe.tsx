import { useEffect, useState, type ReactNode } from "react";
import { FaDownload } from "react-icons/fa";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import { Modal, ModalSection } from "@/src/components/ui/modal";
import {
  baixarAnexoPatrocinio,
  baixarPdfPatrocinio,
  consultarDetalhePatrocinio,
  consultarEdicaoPatrocinio,
  mensagemConsultaPatrocinio,
} from "@/src/services/patrocinio.service";
import type {
  AnexoPatrocinio,
  DetalhePatrocinio,
  EdicaoPatrocinio,
} from "@/src/types/patrocinio.types";
import { useDownloadPatrocinio } from "./hooks/use-download-patrocinio";
import {
  documentoPatrocinio,
  formatarDataPatrocinio,
  StatusPatrocinioBadge,
} from "./patrocinio-apresentacao";
import { PatrocinioParecer } from "./patrocinio-parecer";
import { CamposSolicitacaoPatrocinio } from "./solicitacao-patrocinio.form";

const nomesAnexos = {
  oficio: "Ofício",
  painelSisbr: "Painel SISBR",
  declaracao: "Declaração de utilidade pública",
} as const;

const nomesAcoes: Readonly<Record<string, string>> = {
  CADASTRO: "Cadastro",
  PARECER: "Parecer",
  DEVOLUCAO: "Devolução",
  REENVIO: "Reenvio",
  APROVACAO: "Aprovação",
  REPROVACAO: "Reprovação",
  ENCAMINHAMENTO_AUTOMATICO: "Encaminhamento automático",
};

const nomesEtapas: Readonly<Record<string, string>> = {
  SOLICITANTE: "Solicitante",
  GERENCIA: "Gerência",
  MARKETING: "Marketing",
  DIRETORIA: "Diretoria",
  CONSELHO: "Conselho",
  SISTEMA: "Sistema",
};

type Estado =
  | { status: "carregando" }
  | { status: "erro"; mensagem: string }
  | { status: "pronto"; detalhe: DetalhePatrocinio };

function CampoDetalhe({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-slate-600">{label}</dt>
      <dd className="mt-1 wrap-break-word whitespace-pre-line text-sm text-slate-900">
        {children ?? "—"}
      </dd>
    </div>
  );
}

function simNao(valor: number | null) {
  if (valor === null) return "—";

  return valor === 1 ? "Sim" : "Não";
}

function emReais(valor: number | null) {
  return valor === null
    ? "—"
    : valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function HistoricoPatrocinio({
  eventos,
}: {
  eventos: DetalhePatrocinio["historico"];
}) {
  return (
    <ModalSection title="Histórico">
      {eventos.length ? (
        <ol className="space-y-3">
          {eventos.map((evento) => (
            <li
              key={evento.versao}
              className="space-y-1 rounded-2xl border border-slate-200 bg-white p-4 text-sm"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <strong>{nomesAcoes[evento.acao] ?? evento.acao}</strong>
                <span className="text-xs text-slate-500">
                  {formatarDataPatrocinio(evento.data)}
                </span>
              </div>
              <p className="text-slate-600">
                {evento.autor} · {nomesEtapas[evento.etapa] ?? evento.etapa}
              </p>
              <p>
                {evento.anterior ? evento.anterior + " → " : ""}
                {evento.situacao}
              </p>
              {evento.destino && (
                <p>
                  Destino {nomesEtapas[evento.destino] ?? evento.destino}
                  {evento.responsavel && " · " + evento.responsavel}
                </p>
              )}
              {evento.motivo && (
                <p className="whitespace-pre-line">
                  <strong>Motivo</strong> {evento.motivo}
                </p>
              )}
              {evento.observacao && (
                <p className="whitespace-pre-line">
                  <strong>Observação</strong> {evento.observacao}
                </p>
              )}
              {evento.pareceresAnteriores.length > 0 && (
                <details className="pt-2">
                  <summary className="cursor-pointer font-semibold text-slate-700">
                    Pareceres anteriores
                  </summary>
                  <ul className="mt-2 space-y-2 pl-4">
                    {evento.pareceresAnteriores.map((parecer) => (
                      <li key={parecer.etapa} className="whitespace-pre-line">
                        <strong>{parecer.etapa}</strong> {parecer.texto}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-slate-600">
          Nenhuma movimentação registrada.
        </p>
      )}
    </ModalSection>
  );
}

function AnexosPatrocinio({
  id,
  anexos,
}: {
  id: number;
  anexos: AnexoPatrocinio[];
}) {
  const { baixar, baixando, erro } =
    useDownloadPatrocinio<AnexoPatrocinio["tipo"]>();

  return (
    <ModalSection title="Anexos" tone="accent">
      {erro && <Alert variant="error">{erro}</Alert>}
      {anexos.length ? (
        <ul className="space-y-2">
          {anexos.map((anexo) => (
            <li
              key={anexo.tipo}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
            >
              <div className="min-w-0">
                <strong className="block">{nomesAnexos[anexo.tipo]}</strong>
                <span className="break-all text-xs text-slate-600">
                  {anexo.nome}
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                icon={<FaDownload />}
                aria-label={"Baixar " + nomesAnexos[anexo.tipo]}
                onClick={() => {
                  void baixar(
                    anexo.tipo,
                    (signal) => baixarAnexoPatrocinio(id, anexo.tipo, signal),
                    anexo.nome || nomesAnexos[anexo.tipo] + ".pdf",
                    "Não foi possível baixar o PDF.",
                  );
                }}
                disabled={baixando !== null}
                loading={baixando === anexo.tipo}
              >
                Baixar PDF
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-600">Nenhum anexo cadastrado.</p>
      )}
    </ModalSection>
  );
}

const grade = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";

function AcoesDetalhePatrocinio({
  detalhe,
  onEditar,
}: {
  detalhe: DetalhePatrocinio;
  onEditar: () => void;
}) {
  const { baixar, baixando, erro } = useDownloadPatrocinio<"completo">();

  if (!detalhe.podeBaixarPdfCompleto && !detalhe.acoes.corrigirCadastro)
    return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-end gap-2">
        {detalhe.podeBaixarPdfCompleto && (
          <Button
            variant="outline"
            icon={<FaDownload />}
            disabled={baixando !== null}
            loading={baixando !== null}
            onClick={() => {
              void baixar(
                "completo",
                (signal) => baixarPdfPatrocinio(detalhe.id, "completo", signal),
                `patrocinio-${detalhe.id}-completo.pdf`,
                "Não foi possível baixar o relatório.",
              );
            }}
          >
            Baixar solicitação com anexos
          </Button>
        )}
        {detalhe.acoes.corrigirCadastro && (
          <Button onClick={onEditar}>Corrigir e reenviar</Button>
        )}
      </div>
      {erro && <Alert variant="error">{erro}</Alert>}
    </div>
  );
}

function ConteudoDetalhe({ detalhe }: { detalhe: DetalhePatrocinio }) {
  const { pagamento, auditorio } = detalhe;

  return (
    <div className="space-y-6">
      <ModalSection title="Dados da solicitação">
        <dl className={grade}>
          <CampoDetalhe label="Nome fantasia">
            {detalhe.nomeFantasia}
          </CampoDetalhe>
          <CampoDetalhe label="CPF/CNPJ">
            {documentoPatrocinio(detalhe.documentoCompleto)}
          </CampoDetalhe>
          <CampoDetalhe label="Status">
            <StatusPatrocinioBadge
              status={detalhe.status}
              andamento={detalhe.andamento}
            />
          </CampoDetalhe>
          <CampoDetalhe label="Aberta por">{detalhe.funcionario}</CampoDetalhe>
          <CampoDetalhe label="Abertura">
            {formatarDataPatrocinio(detalhe.abertura)}
          </CampoDetalhe>
          <CampoDetalhe label="Cidade">{detalhe.cidade}</CampoDetalhe>
          <CampoDetalhe label="Entidade sem fins lucrativos">
            {simNao(detalhe.semFins)}
          </CampoDetalhe>
          <CampoDetalhe label="Vínculo">{detalhe.vinculo}</CampoDetalhe>
          {detalhe.servicos && (
            <CampoDetalhe label="Produtos e serviços">
              {detalhe.servicos}
            </CampoDetalhe>
          )}
          {detalhe.saldoMedio !== null && (
            <CampoDetalhe label="Saldo médio">
              {emReais(detalhe.saldoMedio)}
            </CampoDetalhe>
          )}
          {detalhe.rentabilidade !== null && (
            <CampoDetalhe label="Rentabilidade da maquininha">
              {emReais(detalhe.rentabilidade)}
            </CampoDetalhe>
          )}
        </dl>
        <dl className="space-y-3">
          <CampoDetalhe label="Descrição">{detalhe.descricao}</CampoDetalhe>
          <CampoDetalhe label="Resumo do evento">{detalhe.resumo}</CampoDetalhe>
          {detalhe.retornoAnterior && (
            <CampoDetalhe label="Retorno do último evento">
              {detalhe.retornoAnterior}
            </CampoDetalhe>
          )}
        </dl>
      </ModalSection>

      <ModalSection title="Dias e horários">
        {detalhe.agenda.length ? (
          <ul className="space-y-2 text-sm text-slate-700">
            {detalhe.agenda.map(({ data, inicio, fim }, indice) => (
              <li
                key={indice}
                className="flex flex-wrap gap-x-4 rounded-xl bg-slate-50 px-4 py-2"
              >
                <strong>{formatarDataPatrocinio(data)}</strong>
                <span>
                  {inicio || "—"} até {fim || "—"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-600">Nenhum horário cadastrado.</p>
        )}
      </ModalSection>

      <ModalSection title="Apoio solicitado">
        <dl className={grade}>
          <CampoDetalhe label="Apoio financeiro">
            {detalhe.apoioFinanceiro === 1
              ? emReais(detalhe.valor)
              : simNao(detalhe.apoioFinanceiro)}
          </CampoDetalhe>
          <CampoDetalhe label="Insumos">
            {detalhe.insumos === 1
              ? emReais(detalhe.estimativaInsumos)
              : simNao(detalhe.insumos)}
          </CampoDetalhe>
          <CampoDetalhe label="Motorista">
            {simNao(detalhe.motorista)}
          </CampoDetalhe>
          <CampoDetalhe label="Funcionários">
            {simNao(detalhe.funcionarios)}
          </CampoDetalhe>
          <CampoDetalhe label="Auditório">
            {[
              detalhe.auditorioCentro === 1 && "Centro de Convivência",
              detalhe.auditorioSede === 1 && "Sede",
            ]
              .filter(Boolean)
              .join(" · ") || "—"}
          </CampoDetalhe>
        </dl>
      </ModalSection>

      {auditorio && (
        <ModalSection title="Auditório da Sede">
          <dl className={grade}>
            <CampoDetalhe label="Convidados">
              {auditorio.convidados}
            </CampoDetalhe>
            <CampoDetalhe label="Microfones">
              {auditorio.usaMicrofone === 1
                ? auditorio.microfones
                : simNao(auditorio.usaMicrofone)}
            </CampoDetalhe>
            <CampoDetalhe label="Projeção">
              {auditorio.projetor === 1
                ? auditorio.apresentacao
                : simNao(auditorio.projetor)}
            </CampoDetalhe>
            <CampoDetalhe label="Áudio externo">
              {simNao(auditorio.audioExterno)}
            </CampoDetalhe>
            <CampoDetalhe label="Operador">
              {simNao(auditorio.operador)}
            </CampoDetalhe>
            <CampoDetalhe label="Transmissão">
              {auditorio.aoVivo === 1
                ? auditorio.plataformas
                : simNao(auditorio.aoVivo)}
            </CampoDetalhe>
            <CampoDetalhe label="Internet dedicada">
              {auditorio.internet === 1
                ? auditorio.justificativa
                : simNao(auditorio.internet)}
            </CampoDetalhe>
            <CampoDetalhe label="Observações">
              {auditorio.observacoes}
            </CampoDetalhe>
          </dl>
        </ModalSection>
      )}

      {pagamento && (
        <ModalSection title="Dados para recebimento" tone="accent">
          <dl className={grade}>
            <CampoDetalhe label="Favorecido">
              {pagamento.favorecido}
            </CampoDetalhe>
            <CampoDetalhe label="CPF/CNPJ do favorecido">
              {documentoPatrocinio(pagamento.documentoCompleto)}
            </CampoDetalhe>
            <CampoDetalhe label="Banco">{pagamento.banco}</CampoDetalhe>
            <CampoDetalhe label="Agência">{pagamento.agencia}</CampoDetalhe>
            <CampoDetalhe label="Conta">{pagamento.conta}</CampoDetalhe>
            <CampoDetalhe label="Tipo de conta">
              {pagamento.tipo === "POUPANCA"
                ? "Poupança"
                : pagamento.tipo === "CORRENTE"
                  ? "Corrente"
                  : pagamento.tipo}
            </CampoDetalhe>
          </dl>
        </ModalSection>
      )}

      <AnexosPatrocinio id={detalhe.id} anexos={detalhe.anexos} />

      {(detalhe.responsavelEvento || detalhe.sugestoesParticipantes) && (
        <ModalSection title="Equipe do evento">
          <dl className="grid gap-3 sm:grid-cols-2">
            <CampoDetalhe label="Responsável pelo evento">
              {detalhe.responsavelEvento}
            </CampoDetalhe>
            <CampoDetalhe label="Sugestões de participantes">
              {detalhe.sugestoesParticipantes}
            </CampoDetalhe>
          </dl>
        </ModalSection>
      )}

      {detalhe.pareceres.length > 0 && (
        <ModalSection title="Pareceres registrados">
          <ul className="space-y-3">
            {detalhe.pareceres.map((parecer) => (
              <li
                key={parecer.etapa}
                className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-sm"
              >
                <strong>{parecer.etapa}</strong>
                <p className="text-slate-600">
                  {parecer.autor || "—"} ·{" "}
                  {formatarDataPatrocinio(parecer.data)}
                </p>
                {parecer.texto && (
                  <p className="whitespace-pre-line">{parecer.texto}</p>
                )}
              </li>
            ))}
          </ul>
        </ModalSection>
      )}

      <HistoricoPatrocinio eventos={detalhe.historico} />
    </div>
  );
}

function CorrecaoPatrocinio({
  id,
  onCancelado,
  onReenviado,
}: {
  id: number;
  onCancelado: () => void;
  onReenviado: () => void;
}) {
  const [edicao, setEdicao] = useState<EdicaoPatrocinio | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void consultarEdicaoPatrocinio(id, controller.signal)
      .then((dados) => {
        if (!controller.signal.aborted) setEdicao(dados);
      })
      .catch((falha: unknown) => {
        if (!controller.signal.aborted)
          setErro(
            mensagemConsultaPatrocinio(
              falha,
              "Não foi possível abrir a correção.",
            ),
          );
      });

    return () => controller.abort();
  }, [id]);

  if (erro)
    return (
      <div className="space-y-3">
        <Alert variant="error">{erro}</Alert>
        <Button variant="outline" onClick={onCancelado}>
          Voltar aos detalhes
        </Button>
      </div>
    );
  if (!edicao) return <p role="status">Carregando dados da correção…</p>;

  return (
    <CamposSolicitacaoPatrocinio
      funcionario={edicao.funcionario ?? "—"}
      edicao={edicao}
      onCancelado={onCancelado}
      onReenviado={onReenviado}
    />
  );
}

export function ModalDetalhePatrocinio({
  id,
  onClose,
  onMovimentado,
}: {
  id: number;
  onClose: () => void;
  onMovimentado: () => void;
}) {
  const [estado, setEstado] = useState<Estado>({ status: "carregando" });
  const [tentativa, setTentativa] = useState(0);
  const [confirmacao, setConfirmacao] = useState("");
  const [editando, setEditando] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function carregar() {
      try {
        const detalhe = await consultarDetalhePatrocinio(id, controller.signal);
        if (!controller.signal.aborted)
          setEstado({ status: "pronto", detalhe });
      } catch (erro) {
        if (!controller.signal.aborted) {
          setEstado({
            status: "erro",
            mensagem: mensagemConsultaPatrocinio(
              erro,
              "Não foi possível abrir a solicitação.",
            ),
          });
        }
      }
    }

    void carregar();
    return () => controller.abort();
  }, [id, tentativa]);

  function recarregar() {
    setEstado({ status: "carregando" });
    setTentativa((anterior) => anterior + 1);
  }

  function recarregarAposMovimentacao(mensagem: string) {
    setConfirmacao(mensagem);
    setEditando(false);
    onMovimentado();
    recarregar();
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      appearance="intranet"
      eyebrow="Patrocínio"
      title={(editando ? "Corrigir solicitação nº " : "Solicitação nº ") + id}
    >
      {editando && (
        <CorrecaoPatrocinio
          id={id}
          onCancelado={() => {
            setEditando(false);
            recarregar();
          }}
          onReenviado={() =>
            recarregarAposMovimentacao("Solicitação corrigida e reenviada.")
          }
        />
      )}
      {!editando && estado.status === "carregando" && (
        <p role="status" className="text-sm text-slate-600">
          Carregando detalhes…
        </p>
      )}
      {!editando && estado.status === "erro" && (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {estado.mensagem}
            <Button variant="outline" size="sm" onClick={recarregar}>
              Tentar novamente
            </Button>
          </div>
        </Alert>
      )}
      {!editando && estado.status === "pronto" && (
        <div className="space-y-6">
          {confirmacao && <Alert variant="success">{confirmacao}</Alert>}
          {estado.detalhe.motivoCorrecao && (
            <Alert variant="warning">
              <strong>Motivo da devolução</strong>
              <p className="whitespace-pre-wrap wrap-break-word">
                {estado.detalhe.motivoCorrecao}
              </p>
            </Alert>
          )}
          <AcoesDetalhePatrocinio
            detalhe={estado.detalhe}
            onEditar={() => setEditando(true)}
          />
          <ConteudoDetalhe detalhe={estado.detalhe} />
          <PatrocinioParecer
            detalhe={estado.detalhe}
            onRegistrado={recarregarAposMovimentacao}
            onAtualizar={recarregar}
          />
        </div>
      )}
    </Modal>
  );
}
