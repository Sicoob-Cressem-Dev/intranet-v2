
import axios, { AxiosError } from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_URL) {
  throw new Error(
    "A variável NEXT_PUBLIC_API_URL não foi configurada.",
  );
}

type UnauthorizedListener = () => void;

const unauthorizedListeners =
  new Set<UnauthorizedListener>();

export function subscribeToUnauthorized(
  listener: UnauthorizedListener,
): () => void {
  unauthorizedListeners.add(listener);

  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifyUnauthorized(): void {
  unauthorizedListeners.forEach((listener) => {
    listener();
  });
}

function isAuthenticationEndpoint(
  url?: string,
): boolean {
  if (!url) return false;

  const pathname = url
    .split(/[?#]/)[0]
    .replace(/\/+$/, "");

  return (
    pathname.endsWith("/v1/auth/login") ||
    pathname.endsWith("/v1/auth/me") ||
    pathname.endsWith("/v1/auth/logout")
  );
}

export const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  withCredentials: true,

  headers: {
    Accept: "application/json",
  },
});

api.interceptors.response.use(
  (response) => response,

  (error: AxiosError) => {
    const isUnauthorized =
      error.response?.status === 401;

    const isAuthRequest =
      isAuthenticationEndpoint(error.config?.url);

    if (isUnauthorized && !isAuthRequest) {
      notifyUnauthorized();
    }

    return Promise.reject(error);
  },
);
