import axios, { AxiosError } from "axios";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_URL) {
  throw new Error(
    "A variável NEXT_PUBLIC_API_URL não foi configurada."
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
    return Promise.reject(error);
  }
);