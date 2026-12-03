
"use client";

import {
  useRef,
  useState,
  type FormEvent,
} from "react";

import { useRouter } from "next/navigation";
import Image from "next/image";
import axios from "axios";

import {
  IoLockClosedOutline,
  IoEyeOffOutline,
  IoEyeOutline,
  IoPersonOutline,
} from "react-icons/io5";

import { login } from "@/src/services/auth.service";
import { Alert } from "@/src/components/ui/alert";

interface LoginErrors {
  username?: string;
  password?: string;
  general?: string;
}

function getLoginError(error: unknown): string {
  if (!axios.isAxiosError(error)) {
    return "Erro ao realizar login. Tente novamente.";
  }

  const status = error.response?.status;

  switch (status) {
    case 400:
      return "Verifique os dados informados.";

    case 401:
      return "Usuário ou senha incorretos.";

    case 403:
      return "Não foi possível autorizar o acesso.";

    case 429:
      return "Muitas tentativas de acesso. Aguarde alguns instantes e tente novamente.";

    case 500:
    case 502:
    case 503:
    case 504:
      return "O serviço de autenticação está temporariamente indisponível.";

    default:
      return !error.response
        ? "Não foi possível conectar ao servidor. Verifique sua conexão."
        : "Erro ao realizar login. Tente novamente.";
  }
}

export function LoginForm() {
  const router = useRouter();

  const usernameRef =
    useRef<HTMLInputElement>(null);

  const passwordRef =
    useRef<HTMLInputElement>(null);

  const submittingRef = useRef(false);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [isPasswordVisible, setPasswordVisible] =
    useState(false);

  const [loading, setLoading] = useState(false);

  const [errors, setErrors] =
    useState<LoginErrors>({});

  function validateForm(): boolean {
    const newErrors: LoginErrors = {};

    if (!username.trim()) {
      newErrors.username =
        "O usuário é obrigatório.";
    }

    if (!password) {
      newErrors.password =
        "A senha é obrigatória.";
    }

    setErrors(newErrors);

    if (newErrors.username) {
      usernameRef.current?.focus();
    } else if (newErrors.password) {
      passwordRef.current?.focus();
    }

    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    if (!validateForm()) {
      return;
    }

    submittingRef.current = true;
    setLoading(true);

    try {
      await login({
        username: username.trim(),
        password,
      });

      setPassword("");
      setPasswordVisible(false);

      router.replace("/auth/home");
    } catch (error: unknown) {
      setErrors({
        general: getLoginError(error),
      });

      submittingRef.current = false;
      setLoading(false);
    }
  }

  return (
    <div className="flex basis-full items-center justify-center px-6 py-10 lg:basis-1/2 lg:px-[9%] lg:py-0">
      <div className="w-full max-w-xl">
        <div className="mb-8">
          <Image
            src="/logo-icon.png"
            alt="Sicoob Cressem"
            width={80}
            height={70}
            className="mb-6"
            priority
          />

          <h1 className="text-4xl font-bold leading-tight text-gray-600">
            Plataforma Intranet Cressem
          </h1>

          <p className="mt-3 text-base text-gray-600">
            Acesse com seu usuário e senha
            corporativos.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4"
          noValidate
          aria-busy={loading}
        >
          <div>
            <h2 className="mb-2 block text-3xl font-semibold text-gray-600">
              Login
            </h2>

            <span className="block text-base text-gray-600">
              Insira seus dados de acesso abaixo
            </span>
          </div>

          <div>
            <label
              htmlFor="username"
              className="sr-only"
            >
              Usuário
            </label>

            <div className="relative h-12">
              <IoPersonOutline
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500"
              />

              <input
                ref={usernameRef}
                id="username"
                name="username"
                type="text"
                placeholder="Insira seu usuário"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(event) => {
                  setUsername(event.target.value);

                  setErrors((previous) => ({
                    ...previous,
                    username: undefined,
                    general: undefined,
                  }));
                }}
                aria-invalid={Boolean(
                  errors.username,
                )}
                aria-describedby={
                  errors.username
                    ? "username-error"
                    : undefined
                }
                className={`h-12 w-full rounded-lg border-2 bg-gray-50 pl-12 pr-4 text-gray-900 outline-none transition ${
                  errors.username
                    ? "border-red-400"
                    : "border-gray-200 focus:border-secondary"
                }`}
                disabled={loading}
                required
              />
            </div>

            {errors.username && (
              <span
                id="username-error"
                className="mt-2 block text-sm text-red-500"
              >
                {errors.username}
              </span>
            )}
          </div>

          <div>
            <label
              htmlFor="password"
              className="sr-only"
            >
              Senha
            </label>

            <div className="relative h-12">
              <IoLockClosedOutline
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500"
              />

              <input
                ref={passwordRef}
                id="password"
                name="password"
                type={
                  isPasswordVisible
                    ? "text"
                    : "password"
                }
                placeholder="Senha"
                autoComplete="current-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);

                  setErrors((previous) => ({
                    ...previous,
                    password: undefined,
                    general: undefined,
                  }));
                }}
                aria-invalid={Boolean(
                  errors.password,
                )}
                aria-describedby={
                  errors.password
                    ? "password-error"
                    : undefined
                }
                className={`h-12 w-full rounded-lg border-2 bg-gray-50 pl-12 pr-12 text-gray-900 outline-none transition ${
                  errors.password
                    ? "border-red-400"
                    : "border-gray-200 focus:border-secondary"
                }`}
                disabled={loading}
                required
              />

              <button
                type="button"
                aria-label={
                  isPasswordVisible
                    ? "Ocultar senha"
                    : "Mostrar senha"
                }
                onClick={() =>
                  setPasswordVisible(
                    (previous) => !previous,
                  )
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                disabled={loading}
              >
                {isPasswordVisible ? (
                  <IoEyeOutline
                    className="h-5 w-5"
                    aria-hidden="true"
                  />
                ) : (
                  <IoEyeOffOutline
                    className="h-5 w-5"
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>

            {errors.password && (
              <span
                id="password-error"
                className="mt-2 block text-sm text-red-500"
              >
                {errors.password}
              </span>
            )}
          </div>

          {errors.general && (
            <Alert variant="error">
              {errors.general}
            </Alert>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full cursor-pointer rounded-lg bg-secondary p-3 text-lg font-semibold text-white transition hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loading ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    </div>
  );
}
