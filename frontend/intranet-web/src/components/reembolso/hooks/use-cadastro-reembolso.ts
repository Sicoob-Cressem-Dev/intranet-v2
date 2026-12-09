"use client";

import { useEffect, useRef, useState } from "react";
import {
  buscarFuncionarioReembolso,
  cadastrarReembolso,
  carregarOpcoesReembolso,
  reenviarReembolso,
} from "@/src/services/reembolso.service";
import type {
  DadosReembolso,
  DespesaReembolso,
  FuncionarioReembolso,
  OpcoesCadastroReembolso,
  ReembolsoCriado,
  ReembolsoEdicao,
  ReembolsoReenviado,
} from "@/src/types/reembolso.types";
import { normalizarCpf } from "@/src/utils/cpf.utils";
import { mensagemReembolso, numeroDigitado } from "../reembolso.utils";

const dadosVazios: DadosReembolso = {
  dataIda: "",
  dataVolta: "",
  justificativa: "",
  cidade: "",
  contaCorrente: "",
};

const linhaCalculoKm =
  /(?:^|\r?\n)\s*([\d.,]+)\s*KM'?s?\s*x\s*0[.,]77\s*R\$\s*=\s*[^\r\n]+$/i;

function prepararDespesasEdicao(edicao?: ReembolsoEdicao): DespesaReembolso[] {
  return (edicao?.despesas ?? []).map((despesa) => {
    const calculo =
      despesa.tipo === "KMS" ? despesa.descricao.match(linhaCalculoKm) : null;
    const km = calculo ? numeroDigitado(calculo[1]) : NaN;

    return {
      ...despesa,
      id: String(despesa.id),
      idPersistido: despesa.id,
      descricao: calculo
        ? despesa.descricao.slice(0, calculo.index).trimEnd()
        : despesa.descricao,
      quilometros: Number.isFinite(km) && km > 0 ? km : undefined,
      comprovante: null,
      dadosGravados: true,
    };
  });
}

export function useCadastroReembolso(edicao?: ReembolsoEdicao) {
  const [cadastro, setCadastro] = useState<OpcoesCadastroReembolso | null>(
    null,
  );
  const [erroCarga, setErroCarga] = useState("");
  const [reload, setReload] = useState(0);
  const [cpf, setCpf] = useState(edicao?.beneficiario.cpf ?? "");
  const [funcionario, setFuncionario] = useState<
    | (Pick<FuncionarioReembolso, "cpf" | "nome"> & {
        contaCorrente?: FuncionarioReembolso["contaCorrente"];
      })
    | null
  >(edicao?.beneficiario.cpf.length === 11 ? edicao.beneficiario : null);
  const [buscando, setBuscando] = useState(false);
  const [dados, setDados] = useState(edicao?.dados ?? dadosVazios);
  const [despesas, setDespesas] = useState<DespesaReembolso[]>(() =>
    prepararDespesasEdicao(edicao),
  );
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [resultado, setResultado] = useState<
    ReembolsoCriado | ReembolsoReenviado | null
  >(null);
  const buscaRef = useRef<AbortController | null>(null);
  const salvandoRef = useRef(false);

  useEffect(() => {
    if (edicao) return;

    const controller = new AbortController();

    async function carregar() {
      setErroCarga("");
      try {
        const result = await carregarOpcoesReembolso(controller.signal);
        if (controller.signal.aborted) return;

        const { solicitante } = result;
        setCpf(solicitante?.cpf ?? "");
        setFuncionario(solicitante ?? null);
        setDados((previous) => ({
          ...previous,
          contaCorrente: solicitante?.contaCorrente ?? "",
        }));
        setCadastro(result);
      } catch (error) {
        if (!controller.signal.aborted) setErroCarga(mensagemReembolso(error));
      }
    }

    void carregar();
    return () => controller.abort();
  }, [edicao, reload]);

  useEffect(() => () => buscaRef.current?.abort(), []);

  function mudarCpf(value: string) {
    const novoCpf = normalizarCpf(value);
    if (novoCpf === cpf) return;

    buscaRef.current?.abort();
    setCpf(novoCpf);
    setFuncionario(null);
    setBuscando(false);
    setDados((previous) => ({ ...previous, contaCorrente: "" }));
  }

  async function buscarFuncionario() {
    if (cpf.length !== 11) {
      setErro("Informe os 11 dígitos do CPF.");
      return;
    }
    buscaRef.current?.abort();
    const controller = new AbortController();
    buscaRef.current = controller;
    setBuscando(true);
    setErro("");
    setFuncionario(null);
    try {
      const result = await buscarFuncionarioReembolso(
        cpf,
        controller.signal,
        edicao?.id,
      );
      if (!controller.signal.aborted) {
        setFuncionario(result);
        setDados((previous) => ({
          ...previous,
          contaCorrente: result.contaCorrente ?? "",
        }));
      }
    } catch (error) {
      if (!controller.signal.aborted) setErro(mensagemReembolso(error));
    } finally {
      if (!controller.signal.aborted) setBuscando(false);
    }
  }

  function atualizar<K extends keyof DadosReembolso>(
    key: K,
    value: DadosReembolso[K],
  ) {
    setDados((previous) => ({ ...previous, [key]: value }));
  }

  async function salvar() {
    if (salvandoRef.current) return false;
    if (!funcionario || !despesas.length) {
      setErro("Busque o funcionário e adicione ao menos uma despesa.");
      return false;
    }
    salvandoRef.current = true;
    setSalvando(true);
    setErro("");
    try {
      const salvo = edicao
        ? await reenviarReembolso(edicao, funcionario.cpf, dados, despesas)
        : await cadastrarReembolso(funcionario.cpf, dados, despesas);
      setResultado(salvo);
      return true;
    } catch (error) {
      setErro(mensagemReembolso(error));
      return false;
    } finally {
      salvandoRef.current = false;
      setSalvando(false);
    }
  }

  function novo() {
    const solicitante = cadastro?.solicitante;
    setCpf(solicitante?.cpf ?? "");
    setFuncionario(solicitante ?? null);
    setDados({
      ...dadosVazios,
      contaCorrente: solicitante?.contaCorrente ?? "",
    });
    setDespesas([]);
    setResultado(null);
    setErro("");
  }

  return {
    opcoes: edicao?.opcoes ?? cadastro,
    erroCarga,
    recarregar: () => setReload((n) => n + 1),
    cpf,
    mudarCpf,
    funcionario,
    buscando,
    buscarFuncionario,
    dados,
    atualizar,
    despesas,
    setDespesas,
    erro,
    setErro,
    salvando,
    salvar,
    resultado,
    novo,
    total:
      despesas.reduce((sum, d) => sum + Math.round(d.valor * 100), 0) / 100,
  };
}
