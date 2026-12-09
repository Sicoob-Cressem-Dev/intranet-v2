import { useEffect, useRef, useState, type ReactNode } from "react";
import { isAxiosError } from "axios";
import { FaDownload } from "react-icons/fa";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import { DataTable } from "@/src/components/ui/data-table";
import { EmptyState } from "@/src/components/ui/empty-state";
import {
  baixarComprovanteReembolso,
  carregarRelatorioReembolso,
  detalharReembolso,
} from "@/src/services/reembolso.service";
import {
  etapasParecerReembolso,
  type EtapaParecerReembolso,
  type ReembolsoDetalhe,
} from "@/src/types/reembolso.types";
import {
  chaveStatus,
  CpfReembolso,
  statusReembolso,
  StatusReembolso,
} from "./gerenciamento-reembolso.columns";
import { ReembolsoConclusao } from "./reembolso-conclusao";
import { ReembolsoDecisaoForm } from "./reembolso-decisao";
import { ReembolsoEdicaoConteudo } from "./reembolso-edicao";
import {
  formatarDataReembolso,
  formatarReais,
  mensagemReembolso,
} from "./reembolso.utils";

const etapas = Object.keys(etapasParecerReembolso) as EtapaParecerReembolso[];

type ResultadoDetalhe = { detalhe: ReembolsoDetalhe } | { erro: string };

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
      <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-900">
        {children ?? "—"}
      </dd>
    </div>
  );
}

export function ReembolsoDetalheConteudo({
  id,
  onAtualizarLista,
}: {
  id: number;
  onAtualizarLista: () => void;
}) {
  const [editando, setEditando] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [resultado, setResultado] = useState<ResultadoDetalhe | null>(null);
  const [confirmacao, setConfirmacao] = useState("");
  const [baixandoRelatorio, setBaixandoRelatorio] = useState(false);
  const [erroRelatorio, setErroRelatorio] = useState("");
  const downloadRelatorio = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function carregar() {
      try {
        const detalhe = await detalharReembolso(id, controller.signal);
        if (!controller.signal.aborted) setResultado({ detalhe });
      } catch (error) {
        if (!controller.signal.aborted) {
          setResultado({ erro: mensagemReembolso(error) });
        }
      }
    }

    void carregar();
    return () => controller.abort();
  }, [id, tentativa]);

  useEffect(() => () => downloadRelatorio.current?.abort(), []);

  async function baixarRelatorio() {
    if (downloadRelatorio.current) return;

    const controller = new AbortController();
    downloadRelatorio.current = controller;
    setBaixandoRelatorio(true);
    setErroRelatorio("");
    try {
      const [relatorio, { salvarPdfReembolso }] = await Promise.all([
        carregarRelatorioReembolso(id, controller.signal),
        import("./reembolso-pdf"),
      ]);
      await salvarPdfReembolso(relatorio, controller.signal);
    } catch (error) {
      if (!controller.signal.aborted)
        setErroRelatorio(mensagemReembolso(error));
    } finally {
      downloadRelatorio.current = null;
      if (!controller.signal.aborted) setBaixandoRelatorio(false);
    }
  }

  function atualizarDetalhe() {
    setResultado(null);
    setTentativa((atual) => atual + 1);
  }

  function voltarAoDetalhe() {
    setEditando(false);
    atualizarDetalhe();
  }

  function atualizarSolicitacoes() {
    atualizarDetalhe();
    onAtualizarLista();
  }

  function registrarConfirmacao(mensagem: string) {
    setConfirmacao(mensagem);
    atualizarSolicitacoes();
  }

  function decisaoRegistrada(status: string) {
    const label =
      statusReembolso.find(
        ({ value }) => chaveStatus(value) === chaveStatus(status),
      )?.label ?? status;
    registrarConfirmacao(`Decisão registrada. Situação atual: ${label}.`);
  }

  if (editando) {
    return (
      <ReembolsoEdicaoConteudo
        id={id}
        onCancelar={voltarAoDetalhe}
        onReenviado={onAtualizarLista}
      />
    );
  }

  if (!resultado || "erro" in resultado) {
    return (
      <div className="space-y-3">
        {confirmacao && <Alert variant="success">{confirmacao}</Alert>}
        {!resultado ? (
          <EmptyState title="Carregando solicitação..." />
        ) : (
          <>
            <Alert variant="error">{resultado.erro}</Alert>
            <Button variant="outline" onClick={atualizarDetalhe}>
              Tentar novamente
            </Button>
          </>
        )}
      </div>
    );
  }

  const detalhe = resultado.detalhe;
  const botaoRelatorio = detalhe.podeImprimir && (
    <Button
      size="lg"
      icon={<FaDownload />}
      variant="outline"
      loading={baixandoRelatorio}
      loadingText="Gerando PDF..."
      onClick={() => void baixarRelatorio()}
    >
      Baixar PDF da solicitação
    </Button>
  );

  return (
    <div className="space-y-4">
      {confirmacao && <Alert variant="success">{confirmacao}</Alert>}
      {erroRelatorio && <Alert variant="error">{erroRelatorio}</Alert>}
      {detalhe.podeEditar && (
        <div className="flex justify-end">
          <Button size="lg" onClick={() => setEditando(true)}>
            Editar e reenviar
          </Button>
        </div>
      )}
      {detalhe.conclusao ? (
        <ReembolsoConclusao
          id={id}
          versao={detalhe.conclusao.versao}
          total={detalhe.total}
          acaoSecundaria={botaoRelatorio}
          onConcluido={() =>
            registrarConfirmacao("Solicitação concluída pelo Financeiro.")
          }
          onAtualizar={atualizarSolicitacoes}
        />
      ) : (
        botaoRelatorio && (
          <div className="flex justify-end">{botaoRelatorio}</div>
        )
      )}
      <DetalheSolicitacao detalhe={detalhe} />
      {detalhe.decisao && (
        <ReembolsoDecisaoForm
          key={detalhe.decisao.versao}
          id={id}
          opcoes={detalhe.decisao}
          onDecidido={decisaoRegistrada}
          onAtualizar={atualizarDetalhe}
        />
      )}
    </div>
  );
}

function DetalheSolicitacao({ detalhe }: { detalhe: ReembolsoDetalhe }) {
  const download = useRef<AbortController | null>(null);
  const [baixando, setBaixando] = useState<number | null>(null);
  const [erroDownload, setErroDownload] = useState<string | null>(null);

  useEffect(() => () => download.current?.abort(), []);

  async function baixar(despesaId: number) {
    if (download.current) return;

    const controller = new AbortController();
    download.current = controller;
    setBaixando(despesaId);
    setErroDownload(null);
    try {
      await baixarComprovanteReembolso(
        detalhe.id,
        {
          id: despesaId,
          nomeComprovante: `comprovante-${detalhe.id}-${despesaId}.pdf`,
        },
        controller.signal,
      );
    } catch (error) {
      if (!controller.signal.aborted) {
        setErroDownload(
          isAxiosError(error) && error.response?.status === 404
            ? "Comprovante indisponível para esta solicitação."
            : "Não foi possível baixar o comprovante. Tente novamente.",
        );
      }
    } finally {
      download.current = null;
      if (!controller.signal.aborted) setBaixando(null);
    }
  }

  const pareceresRegistrados = etapas.filter((etapa) =>
    detalhe.pareceres[etapa]?.trim(),
  );
  const dadosBancarios = detalhe.dadosBancarios;

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h3 className="font-semibold text-slate-900">Dados da solicitação</h3>
        <dl className="grid gap-4 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2 md:grid-cols-3">
          <CampoDetalhe label="Funcionário">{detalhe.nome}</CampoDetalhe>
          <CampoDetalhe label="CPF">
            <CpfReembolso final={detalhe.cpfFinal} />
          </CampoDetalhe>
          <CampoDetalhe label="Status">
            <StatusReembolso
              status={detalhe.status}
              concluido={detalhe.concluido}
            />
          </CampoDetalhe>
          <CampoDetalhe label="Aberta por">{detalhe.autor}</CampoDetalhe>
          <CampoDetalhe label="Abertura">
            {formatarDataReembolso(detalhe.dataAbertura)}
          </CampoDetalhe>
          {detalhe.concluido && (
            <CampoDetalhe label="Data da conclusão">
              {formatarDataReembolso(detalhe.dataConclusao)}
            </CampoDetalhe>
          )}
          <CampoDetalhe label="Cidade">{detalhe.cidade}</CampoDetalhe>
          <CampoDetalhe label="Ida">
            {formatarDataReembolso(detalhe.dataIda)}
          </CampoDetalhe>
          <CampoDetalhe label="Volta">
            {formatarDataReembolso(detalhe.dataVolta)}
          </CampoDetalhe>
          <div className="sm:col-span-2 md:col-span-3">
            <CampoDetalhe label="Justificativa">
              {detalhe.justificativa}
            </CampoDetalhe>
          </div>
        </dl>
      </section>

      {dadosBancarios && (
        <section className="space-y-3">
          <h3 className="font-semibold text-slate-900">Dados bancários</h3>
          <dl className="grid gap-4 rounded-2xl bg-slate-50 p-4 sm:grid-cols-3">
            <CampoDetalhe label="Banco">{dadosBancarios.banco}</CampoDetalhe>
            <CampoDetalhe label="Agência">
              {dadosBancarios.agencia}
            </CampoDetalhe>
            <CampoDetalhe label="Conta corrente">
              {dadosBancarios.conta}
            </CampoDetalhe>
          </dl>
        </section>
      )}

      <section className="space-y-3">
        <h3 className="font-semibold text-slate-900">Despesas</h3>
        {erroDownload && <Alert variant="error">{erroDownload}</Alert>}
        <DataTable
          data={detalhe.despesas}
          getRowKey={({ id }) => id}
          emptyMessage="Nenhuma despesa registrada."
          columns={[
            { key: "tipo", header: "Tipo", render: ({ tipo }) => tipo || "—" },
            {
              key: "descricao",
              header: "Descrição",
              render: ({ descricao }) => (
                <span className="whitespace-pre-wrap break-words">
                  {descricao || "—"}
                </span>
              ),
            },
            {
              key: "valor",
              header: "Valor",
              className: "whitespace-nowrap",
              render: ({ valor }) => formatarReais(valor),
            },
            {
              key: "comprovante",
              header: "Comprovante",
              render: ({ id, temComprovante }) =>
                temComprovante ? (
                  <Button
                    variant="outline"
                    size="sm"
                    icon={<FaDownload />}
                    loading={baixando === id}
                    loadingText="Baixando..."
                    disabled={baixando !== null}
                    aria-label={`Baixar PDF da despesa nº ${id}`}
                    onClick={() => void baixar(id)}
                  >
                    Baixar PDF
                  </Button>
                ) : (
                  "Sem comprovante"
                ),
            },
          ]}
        />
        <p className="text-right text-sm text-slate-700">
          Total das despesas <strong>{formatarReais(detalhe.total)}</strong>
        </p>
      </section>

      {pareceresRegistrados.length > 0 && (
        <section className="space-y-3">
          <h3 className="font-semibold text-slate-900">
            Pareceres registrados
          </h3>
          <dl className="space-y-4 rounded-2xl bg-slate-50 p-4">
            {pareceresRegistrados.map((etapa) => (
              <CampoDetalhe key={etapa} label={etapasParecerReembolso[etapa]}>
                {detalhe.pareceres[etapa]}
                {detalhe.responsaveisParecer[etapa] && (
                  <span className="mt-1 block text-xs text-slate-600">
                    Registrado por {detalhe.responsaveisParecer[etapa]}
                  </span>
                )}
              </CampoDetalhe>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
