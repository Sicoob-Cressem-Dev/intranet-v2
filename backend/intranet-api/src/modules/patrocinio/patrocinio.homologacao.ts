import { AsyncLocalStorage } from "node:async_hooks";

type HomologacaoPatrocinio = {
  logins: string[];
  marketing: string;
};

export const contextoHomologacaoPatrocinio =
  new AsyncLocalStorage<HomologacaoPatrocinio>();
