import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  redirects() {
    return [
      {
        source: "/auth/solicitacao_participacao",
        destination: "/auth/solicitacao_patrocinio",
        permanent: true,
      },
      {
        source: "/auth/gerenciamento_participacao",
        destination: "/auth/gerenciamento_patrocinio",
        permanent: true,
      },
      {
        source: "/auth/cadastro_reembolso_despesa",
        destination: "/auth/solicitacao_reembolso",
        permanent: true,
      },
      {
        source: "/auth/gerenciamento_reembolso_despesa",
        destination: "/auth/gerenciamento_reembolso",
        permanent: true,
      },
      {
        source: "/auth/gerenciamento_reembolso_despesa/impressao/:id",
        destination: "/auth/gerenciamento_reembolso/impressao/:id",
        permanent: true,
      },
    ];
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
