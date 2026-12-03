
"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import axios from "axios";

import {
  getMe,
  logout,
} from "@/src/services/auth.service";

import {
  subscribeToUnauthorized,
} from "@/src/services/api.service";

import type { AuthUser } from "@/src/types/auth.types";

const SESSION_CHECK_INTERVAL_MS = 60_000;

export type AuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";

interface AuthContextValue {
  me: AuthUser | null;
  status: AuthStatus;
  loading: boolean;
  isAuthenticated: boolean;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

interface AuthProviderProps {
  children: ReactNode;
}

interface SessionRequest {
  controller: AbortController;
  promise: Promise<void>;
}

export const AuthContext =
  createContext<AuthContextValue | null>(null);

function isUnauthorized(error: unknown): boolean {
  return (
    axios.isAxiosError(error) &&
    error.response?.status === 401
  );
}

export function AuthProvider({
  children,
}: AuthProviderProps) {
  const [me, setMe] = useState<AuthUser | null>(null);

  const [status, setStatus] =
    useState<AuthStatus>("loading");

  const requestRef = useRef<SessionRequest | null>(null);

  const signingOutRef = useRef(false);

  const sessionEndedRef = useRef(false);

  const logoutFailedRef = useRef(false);

  const clearSession = useCallback(
    (
      nextStatus: Exclude<AuthStatus, "authenticated">,
    ) => {
      setMe(null);
      setStatus(nextStatus);
    },
    [],
  );

  const cancelSessionRequest = useCallback(() => {
    const request = requestRef.current;

    requestRef.current = null;

    request?.controller.abort();
  }, []);

  const invalidateSession = useCallback(() => {
    if (sessionEndedRef.current) {
      return;
    }

    sessionEndedRef.current = true;

    cancelSessionRequest();

    clearSession("unauthenticated");
  }, [cancelSessionRequest, clearSession]);

  const signOut = useCallback(async () => {
    if (signingOutRef.current) {
      return;
    }

    signingOutRef.current = true;
    sessionEndedRef.current = true;
    logoutFailedRef.current = false;

    cancelSessionRequest();

    clearSession("loading");

    try {
      await logout();

      clearSession("unauthenticated");
    } catch (error) {
      if (isUnauthorized(error)) {
        clearSession("unauthenticated");
        return;
      }

      logoutFailedRef.current = true;

      clearSession("error");

      throw error;
    } finally {
      signingOutRef.current = false;
    }
  }, [cancelSessionRequest, clearSession]);

  const refreshSession = useCallback((): Promise<void> => {
    if (signingOutRef.current) {
      return Promise.resolve();
    }

    if (logoutFailedRef.current) {
      return signOut().catch(() => {
        // O estado de erro já foi tratado pelo signOut.
      });
    }

    if (sessionEndedRef.current) {
      return Promise.resolve();
    }

    if (requestRef.current) {
      return requestRef.current.promise;
    }

    const controller = new AbortController();

    const promise = getMe(controller.signal)
      .then((user) => {
        if (
          controller.signal.aborted ||
          signingOutRef.current ||
          sessionEndedRef.current
        ) {
          return;
        }

        setMe(user);
        setStatus("authenticated");
      })
      .catch((error: unknown) => {
        if (
          controller.signal.aborted ||
          signingOutRef.current ||
          sessionEndedRef.current
        ) {
          return;
        }

        if (isUnauthorized(error)) {
          invalidateSession();
          return;
        }

        clearSession("error");
      })
      .finally(() => {
        if (
          requestRef.current?.controller === controller
        ) {
          requestRef.current = null;
        }
      });

    requestRef.current = {
      controller,
      promise,
    };

    return promise;
  }, [
    clearSession,
    invalidateSession,
    signOut,
  ]);

  useEffect(() => {
    const unsubscribe = subscribeToUnauthorized(
      invalidateSession,
    );

    void refreshSession();

    const intervalId = window.setInterval(() => {
      if (
        document.visibilityState === "visible" &&
        !logoutFailedRef.current
      ) {
        void refreshSession();
      }
    }, SESSION_CHECK_INTERVAL_MS);

    function handleFocus() {
      if (!logoutFailedRef.current) {
        void refreshSession();
      }
    }

    function handleVisibilityChange() {
      if (
        document.visibilityState === "visible" &&
        !logoutFailedRef.current
      ) {
        void refreshSession();
      }
    }

    window.addEventListener(
      "focus",
      handleFocus,
    );

    document.addEventListener(
      "visibilitychange",
      handleVisibilityChange,
    );

    return () => {
      unsubscribe();

      window.clearInterval(intervalId);

      window.removeEventListener(
        "focus",
        handleFocus,
      );

      document.removeEventListener(
        "visibilitychange",
        handleVisibilityChange,
      );

      cancelSessionRequest();
    };
  }, [
    refreshSession,
    invalidateSession,
    cancelSessionRequest,
  ]);

  const value = useMemo<AuthContextValue>(
    () => ({
      me,
      status,
      loading: status === "loading",
      isAuthenticated: status === "authenticated",
      refreshSession,
      signOut,
    }),
    [me, status, refreshSession, signOut],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
