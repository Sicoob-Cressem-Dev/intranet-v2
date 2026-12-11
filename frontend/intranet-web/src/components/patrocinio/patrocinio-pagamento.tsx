import { useContext, useState } from "react";
import { TextInput } from "@/src/components/ui/text-input";
import {
  AreaTextoPatrocinio,
  CampoDocumentoPatrocinio,
  CampoMoedaPatrocinio,
  ContextoValoresPatrocinio,
  SecaoFormularioPatrocinio,
  SelectPatrocinio,
  opcoesSimNao,
} from "./patrocinio-campos";

export function PatrocinioPagamento({
  nomeFantasia,
  documento,
  temApoioFinanceiro,
  emModal,
}: {
  nomeFantasia: string;
  documento: string;
  temApoioFinanceiro: boolean;
  emModal?: boolean;
}) {
  const valores = useContext(ContextoValoresPatrocinio);
  const [contaCooperativa, definirContaCooperativa] = useState(
    valores.contaCooperativa ?? "",
  );
  const [documentoFavorecido, definirDocumentoFavorecido] = useState(
    valores.documentoFavorecido ?? "",
  );
  const recebeNaCooperativa = temApoioFinanceiro && contaCooperativa === "1";
  const recebeEmOutroBanco = temApoioFinanceiro && contaCooperativa === "0";

  return (
    <SecaoFormularioPatrocinio emModal={emModal} title="Vínculo e pagamento">
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <SelectPatrocinio
            label="Possui conta na cooperativa?"
            name="contaCooperativa"
            options={opcoesSimNao}
            onChange={definirContaCooperativa}
          />
          <AreaTextoPatrocinio
            label="Vínculo com a cooperativa"
            name="vinculo"
            rows={2}
            maxLength={190}
            required
          />
        </div>

        <fieldset
          hidden={contaCooperativa !== "1"}
          disabled={contaCooperativa !== "1"}
          className="space-y-4"
        >
          <AreaTextoPatrocinio
            label="Produtos e serviços utilizados"
            name="servicos"
            rows={2}
            maxLength={190}
            required
          />

          <div className="grid gap-4 md:grid-cols-2">
            <CampoMoedaPatrocinio
              label="Saldo médio da conta corrente"
              name="saldoMedio"
            />
            <CampoMoedaPatrocinio
              label="Rentabilidade da maquininha"
              name="rentabilidadeMaquininha"
            />
          </div>
        </fieldset>

        <fieldset
          hidden={!recebeNaCooperativa}
          disabled={!recebeNaCooperativa}
          className="min-w-0 space-y-4 rounded-2xl border border-slate-200 p-4"
        >
          <legend className="px-1 text-sm font-semibold text-slate-700">
            Dados para recebimento na cooperativa
          </legend>

          <div className="grid gap-4 md:grid-cols-2">
            <TextInput
              label="Favorecido"
              value={nomeFantasia}
              className="read-only:bg-slate-50"
              readOnly
            />
            <TextInput
              label="CPF/CNPJ do favorecido"
              value={documento}
              className="read-only:bg-slate-50"
              readOnly
            />
          </div>

          <div className="grid gap-4 md:grid-cols-[1fr_1fr_2fr]">
            <TextInput
              label="Número do banco"
              value="756"
              className="read-only:bg-slate-50"
              readOnly
            />
            <TextInput
              label="Agência"
              value="4317"
              className="read-only:bg-slate-50"
              readOnly
            />
            <TextInput
              label="Conta corrente para recebimento"
              name="contaCorrenteRecebimento"
              defaultValue={valores.contaCorrenteRecebimento}
              maxLength={30}
              required
            />
          </div>
        </fieldset>

        <fieldset
          hidden={!recebeEmOutroBanco}
          disabled={!recebeEmOutroBanco}
          className="min-w-0 space-y-4 rounded-2xl border border-slate-200 p-4"
        >
          <legend className="px-1 text-sm font-semibold text-slate-700">
            Dados para recebimento em outro banco
          </legend>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <TextInput
              label="Nome ou razão social do favorecido"
              name="nomeFavorecido"
              defaultValue={valores.nomeFavorecido}
              maxLength={255}
              required
            />
            <CampoDocumentoPatrocinio
              label="CPF/CNPJ do favorecido"
              name="documentoFavorecido"
              value={documentoFavorecido}
              onChange={definirDocumentoFavorecido}
            />
            <TextInput
              label="Banco"
              name="banco"
              defaultValue={valores.banco}
              maxLength={120}
              required
            />
            <TextInput
              label="Agência"
              name="agencia"
              defaultValue={valores.agencia}
              maxLength={20}
              required
            />
            <TextInput
              label="Conta"
              name="conta"
              defaultValue={valores.conta}
              maxLength={30}
              required
            />
            <SelectPatrocinio
              label="Tipo de conta"
              name="tipoConta"
              options={[
                { value: "CORRENTE", label: "Conta corrente" },
                { value: "POUPANCA", label: "Conta poupança" },
              ]}
            />
          </div>
        </fieldset>
      </div>
    </SecaoFormularioPatrocinio>
  );
}
