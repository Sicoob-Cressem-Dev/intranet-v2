import {
  createContext,
  useContext,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import {
  FilterSelect,
  type FilterOption,
} from "@/src/components/ui/filter-select";
import { TextInput } from "@/src/components/ui/text-input";
import { ModalSection } from "@/src/components/ui/modal";
import { SectionCard } from "@/src/components/ui/section-card";
import type { ValoresPatrocinio } from "@/src/types/patrocinio.types";
import { formatarCpfOuCnpj } from "@/src/utils/cpf.utils";

export const ContextoValoresPatrocinio = createContext<ValoresPatrocinio>({});

export function SecaoFormularioPatrocinio({
  emModal,
  title,
  description,
  actions,
  destaque,
  children,
}: {
  emModal?: boolean;
  title: string;
  description?: string;
  actions?: ReactNode;
  destaque?: boolean;
  children: ReactNode;
}) {
  if (!emModal) {
    return (
      <SectionCard title={title} description={description} actions={actions}>
        {children}
      </SectionCard>
    );
  }

  return (
    <ModalSection title={title} tone={destaque ? "accent" : "neutral"}>
      {description && <p className="text-sm text-slate-600">{description}</p>}
      {actions && (
        <div className="flex flex-wrap justify-end gap-2">{actions}</div>
      )}
      {children}
    </ModalSection>
  );
}

export const opcoesSimNao: FilterOption[] = [
  { value: "1", label: "Sim" },
  { value: "0", label: "Não" },
];

const rotuloCampo = "text-xs font-semibold text-slate-600";

type SelectPatrocinioProps = {
  name: string;
  label: string;
  options: FilterOption[];
  defaultValue?: string;
  placeholder?: string;
  disabled?: boolean;
  onChange?: (value: string) => void;
};

export function SelectPatrocinio({
  name,
  label,
  options,
  defaultValue = "",
  placeholder = "Selecione",
  disabled,
  onChange,
}: SelectPatrocinioProps) {
  const inicial = useContext(ContextoValoresPatrocinio)[name] ?? defaultValue;
  const [valor, definirValor] = useState(inicial);

  return (
    <label className="block space-y-1">
      <span className={rotuloCampo}>{label}</span>
      <FilterSelect
        label={label}
        value={valor}
        options={
          inicial ? options : [{ value: "", label: placeholder }, ...options]
        }
        disabled={disabled}
        onChange={(novoValor) => {
          definirValor(novoValor);
          onChange?.(novoValor);
        }}
      />
      <input type="hidden" name={name} value={valor} disabled={disabled} />
    </label>
  );
}

export function AreaTextoPatrocinio({
  label,
  rows = 3,
  ...props
}: ComponentPropsWithoutRef<"textarea"> & { label: string }) {
  const valores = useContext(ContextoValoresPatrocinio);

  return (
    <label className="block space-y-1">
      <span className={rotuloCampo}>{label}</span>
      <textarea
        {...props}
        defaultValue={props.defaultValue ?? valores[props.name ?? ""]}
        rows={rows}
        className="block w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
      />
    </label>
  );
}

export function CampoMoedaPatrocinio({
  label,
  name,
}: {
  label: string;
  name: string;
}) {
  const inicial = useContext(ContextoValoresPatrocinio)[name] ?? "";
  const [valor, definirValor] = useState(inicial);

  function atualizarValor(texto: string) {
    const digitos = texto.replace(/\D/g, "").slice(0, 20);

    if (!digitos) {
      definirValor("");
      return;
    }

    const valorCompleto = digitos.padStart(3, "0");
    const reais = BigInt(valorCompleto.slice(0, -2)).toLocaleString("pt-BR");
    const centavos = valorCompleto.slice(-2);

    definirValor("R$ " + reais + "," + centavos);
  }

  return (
    <TextInput
      label={label}
      name={name}
      value={valor}
      placeholder="R$ 0,00"
      inputMode="numeric"
      className="text-right tabular-nums"
      onChange={(event) => atualizarValor(event.currentTarget.value)}
      required
    />
  );
}

export function CampoDocumentoPatrocinio({
  label,
  name,
  value,
  onChange,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <TextInput
      label={label}
      name={name}
      value={formatarCpfOuCnpj(value)}
      placeholder="CPF ou CNPJ"
      maxLength={18}
      onChange={(event) =>
        onChange(formatarCpfOuCnpj(event.currentTarget.value))
      }
      required
    />
  );
}

export function CampoPdfPatrocinio({
  label,
  name,
  existente,
}: {
  label: string;
  name: string;
  existente?: string;
}) {
  return (
    <div className="min-w-0 space-y-1">
      <TextInput
        label={label}
        name={name}
        type="file"
        accept=".pdf,application/pdf"
        required={!existente}
        className="h-auto py-2 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-1 file:font-semibold file:text-slate-700"
      />
      {existente && (
        <p className="wrap-break-word text-xs text-slate-600">
          Arquivo atual: {existente}
        </p>
      )}
    </div>
  );
}
