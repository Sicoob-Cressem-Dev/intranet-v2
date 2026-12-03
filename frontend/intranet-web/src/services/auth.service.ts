
import { api } from "./api.service";

import type {
  AuthUser,
  LoginInput,
  LogoutResponse,
} from "@/src/types/auth.types";

const AUTH_BASE_URL = "/v1/auth";

export async function login(
  credentials: LoginInput,
): Promise<AuthUser> {
  const { data } = await api.post<AuthUser>(
    `${AUTH_BASE_URL}/login`,
    credentials,
  );

  return data;
}

export async function getMe(
  signal?: AbortSignal,
): Promise<AuthUser> {
  const { data } = await api.get<AuthUser>(
    `${AUTH_BASE_URL}/me`,
    { signal },
  );

  return data;
}

export async function logout(): Promise<LogoutResponse> {
  const { data } = await api.post<LogoutResponse>(
    `${AUTH_BASE_URL}/logout`,
  );

  return data;
}
