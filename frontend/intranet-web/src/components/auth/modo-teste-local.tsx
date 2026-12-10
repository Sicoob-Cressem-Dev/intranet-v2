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

type ConfiguracaoTeste = {
  ambiente: string;
  titulo: string;
  origem: string;
  paginas: readonly string[];
  rotaSessao: string;
  exemplo?: { caminho: string; rotulo: string };
  navegacao?: readonly { caminho: string; rotulo: string }[];
};

type SessaoTeste = {
  ambiente: string;
  persistencia: "memoria" | "oracle";
  perfil: string | null;
  perfis: { id: string; rotulo: string }[];
  cpf?: string;
};

const TesteLocalContext = createContext<ReactNode>(null);

function SeletorPerfilTeste({ config }: { config: ConfiguracaoTeste }) {
  const [sessao, definirSessao] = useState<SessaoTeste>();
  const [erro, definirErro] = useState("");
  const [tentativa, definirTentativa] = useState(0);
  const [perfilEmTroca, definirPerfilEmTroca] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();

    async function carregarSessao() {
      try {
        const { data } = await api.get<SessaoTeste>(config.rotaSessao, {
          signal: controller.signal,
        });

        if (data?.ambiente !== config.ambiente || !Array.isArray(data.perfis)) {
          throw new Error("Resposta inválida da API de teste.");
        }

        definirSessao(data);
      } catch {
        if (!controller.signal.aborted) {
          definirErro(
            "Não foi possível carregar os perfis. Confira se a API de teste está rodando.",
          );
        }
      }
    }

    void carregarSessao();
    return () => controller.abort();
  }, [config.ambiente, config.rotaSessao, tentativa]);

  async function trocarPerfil(perfil: string) {
    definirErro("");
    definirPerfilEmTroca(perfil);

    try {
      await api.post(config.rotaSessao, { perfil });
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
      title={config.titulo}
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
            {(sessao.cpf || config.exemplo) && (
              <p className="text-sm text-slate-600">
                {sessao.cpf && (
                  <>
                    CPF para cadastrar <strong>{sessao.cpf}</strong>
                  </>
                )}
                {sessao.cpf && config.exemplo && (
                  <span className="mx-2" aria-hidden="true">
                    ·
                  </span>
                )}
                {config.exemplo && (
                  <a
                    className="font-medium text-primary underline"
                    href={config.origem + config.exemplo.caminho}
                  >
                    {config.exemplo.rotulo}
                  </a>
                )}
              </p>
            )}
            {config.navegacao && (
              <nav
                aria-label="Páginas de teste"
                className="flex flex-wrap gap-3 text-sm"
              >
                {config.navegacao.map(({ caminho, rotulo }) => (
                  <a
                    key={caminho}
                    href={caminho}
                    className="font-medium text-primary underline"
                  >
                    {rotulo}
                  </a>
                ))}
              </nav>
            )}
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

type TesteProps = { children: ReactNode; config: ConfiguracaoTeste };

function SessaoTesteLocal({ children, config }: TesteProps) {
  const { isAuthenticated } = useMe();

  if (!isAuthenticated) {
    return (
      <main className="mx-auto max-w-4xl p-4 sm:p-8">
        <SeletorPerfilTeste config={config} />
      </main>
    );
  }

  return (
    <TesteLocalContext.Provider value={<SeletorPerfilTeste config={config} />}>
      {children}
    </TesteLocalContext.Provider>
  );
}

function RotasTesteLocal({ children, config }: TesteProps) {
  const pathname = usePathname();

  if (!config.paginas.includes(pathname)) return <>{children}</>;

  return <SessaoTesteLocal config={config}>{children}</SessaoTesteLocal>;
}

export function ModoTesteLocal({ children, config }: TesteProps) {
  if (process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") !== config.origem) {
    return <>{children}</>;
  }

  return <RotasTesteLocal config={config}>{children}</RotasTesteLocal>;
}

export function PainelTesteLocal() {
  const painel = useContext(TesteLocalContext);

  return painel && <div className="mt-6">{painel}</div>;
}
