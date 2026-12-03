
export const AD_GROUPS = {
  SUPORTE: "GG_USERS_SUPORTE",
  TODO_MUNDO: "GG_INTRANET_FULL",
  CNAB240: "GG_INTRANET_CNAB240",
} as const;

export type AdGroup =
  (typeof AD_GROUPS)[keyof typeof AD_GROUPS];
