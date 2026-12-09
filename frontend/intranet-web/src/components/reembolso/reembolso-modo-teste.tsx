"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Alert } from "@/src/components/ui/alert";
import { Button } from "@/src/components/ui/button";
import { SectionCard } from "@/src/components/ui/section-card";
import { useMe } from "@/src/hooks/use-me";
import { api } from "@/src/services/api.service";

const origemApiTeste = "http://127.0.0.1:3191";

const rotaSessaoTeste = "/v1/reembolso-teste/sessao";

const paginasReembolso = new Set([
  "/auth/solicitacao_reembolso",
  "/auth/gerenciamento_reembolso",
]);

type SessaoTeste = {
  ambiente: "reembolso-teste";
  persistencia: "memoria" | "oracle";
  perfil: string | null;
  perfis: { id: string; rotulo: string }[];
  cpf: string;
};

const ReembolsoTesteContext = createContext<ReactNode>(null);

function SeletorPerfilTeste() {
  const [sessao, definirSessao] = useState<SessaoTeste>();
  const [erro, definirErro] = useState("");
  const [tentativa, definirTentativa] = useState(0);
  const [perfilEmTroca, definirPerfilEmTroca] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();

    async function carregarSessao() {
      try {
        const { data } = await api.get<SessaoTeste>(rotaSessaoTeste, {
          signal: controller.signal,
        });

        if (
          data?.ambiente !== "reembolso-teste" ||
          !Array.isArray(data.perfis)
        ) {
          throw new Error("Resposta inválida da API de teste do Reembolso.");
        }

        definirSessao(data);
      } catch {
        if (!controller.signal.aborted) {
          definirErro(
            "Não foi possível carregar os perfis. Confira se a API de teste do Reembolso está rodando com a versão atual.",
          );
        }
      }
    }

    void carregarSessao();
    return () => controller.abort();
  }, [tentativa]);

  async function trocarPerfil(perfil: string) {
    definirErro("");
    definirPerfilEmTroca(perfil);

    try {
      await api.post(rotaSessaoTeste, { perfil });
      window.location.reload();
    } catch {
      definirErro("Não foi possível trocar de perfil. Tente novamente.");
      definirPerfilEmTroca(undefined);
    }
  }

  function recarregarPerfis() {
    definirErro("");
    definirTentativa((atual) => atual + 1);
  }

  const perfilAtivo = sessao?.perfis.find(({ id }) => id === sessao.perfil);

  return (
    <SectionCard
      title="Modo de teste do Reembolso"
      description="Escolha um perfil fictício para testar esta página."
    >
      <div className="space-y-3">
        {erro && <Alert variant="error">{erro}</Alert>}

        {sessao ? (
          <>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label="Perfis fictícios"
            >
              {sessao.perfis.map(({ id, rotulo }) => (
                <Button
                  key={id}
                  size="sm"
                  variant={sessao.perfil === id ? "secondary" : "outline"}
                  aria-pressed={sessao.perfil === id}
                  disabled={perfilEmTroca !== undefined}
                  loading={perfilEmTroca === id}
                  onClick={() => void trocarPerfil(id)}
                >
                  {rotulo}
                </Button>
              ))}
            </div>
            <p className="text-sm text-slate-600">
              Perfil atual <strong>{perfilAtivo?.rotulo ?? "Nenhum"}</strong>
              <span className="mx-2" aria-hidden="true">
                ·
              </span>
              {sessao.persistencia === "oracle"
                ? "Dados gravados no Oracle"
                : "Dados simulados em memória"}
            </p>
            <p className="text-sm text-slate-600">
              CPF para cadastrar <strong>{sessao.cpf}</strong>
              <span className="mx-2" aria-hidden="true">
                ·
              </span>
              <a
                className="font-medium text-primary underline"
                href={`${origemApiTeste}/comprovante-exemplo.pdf`}
              >
                Baixar PDF de exemplo
              </a>
            </p>
          </>
        ) : erro ? (
          <Button size="sm" variant="outline" onClick={recarregarPerfis}>
            Tentar novamente
          </Button>
        ) : (
          <p role="status" className="text-sm text-slate-600">
            Carregando perfis de teste...
          </p>
        )}
      </div>
    </SectionCard>
  );
}

function SessaoReembolsoTeste({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useMe();

  if (!isAuthenticated) {
    return (
      <main className="mx-auto max-w-4xl p-4 sm:p-8">
        <SeletorPerfilTeste />
      </main>
    );
  }

  return (
    <ReembolsoTesteContext.Provider value={<SeletorPerfilTeste />}>
      {children}
    </ReembolsoTesteContext.Provider>
  );
}

function RotasReembolsoTeste({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (!paginasReembolso.has(pathname)) return <>{children}</>;

  return <SessaoReembolsoTeste>{children}</SessaoReembolsoTeste>;
}

export function ReembolsoModoTeste({ children }: { children: ReactNode }) {
  if (process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") !== origemApiTeste) {
    return <>{children}</>;
  }

  return <RotasReembolsoTeste>{children}</RotasReembolsoTeste>;
}

export function PainelReembolsoTeste() {
  const painel = useContext(ReembolsoTesteContext);

  return painel && <div className="mt-6">{painel}</div>;
}
