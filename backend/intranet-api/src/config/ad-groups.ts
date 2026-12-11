export const AD_GROUPS = {
  MARKETING: "GG_USERS_MKT",
  SUPORTE: "GG_USERS_SUPORTE",
  FINANCEIRO: "GG_USERS_FIN",
  TODO_MUNDO: "GG_INTRANET_FULL",
  CNAB240: "GG_INTRANET_CNAB240",
} as const;

export type AdGroup =
  (typeof AD_GROUPS)[keyof typeof AD_GROUPS];
