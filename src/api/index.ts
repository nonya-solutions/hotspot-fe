// import { useAuthStore } from '@/store/auth';

import { useAuthStore } from "../store/auth";

const API_BASE_URL = import.meta.env.VITE_API_URL;
const DEFAULT_TIMEOUT_MS = 10000;

export interface APIResponse<T> {
  msg: string;
  data: T;
  status: number;
  pagination: { limit: number; page: number; total: number };
}

export interface RequestOptions {
  /** Milliseconds before the request is aborted. Defaults to DEFAULT_TIMEOUT_MS. */
  timeoutMs?: number;
  /** Pass through an external AbortSignal if the caller wants to cancel manually too. */
  signal?: AbortSignal;
}

const safeJson = async (res: Response): Promise<any> => {
  try {
    return await res.json();
  } catch {
    return {};
  }
};

const authHeaders = (): HeadersInit => {
  const token = useAuthStore.getState().token;
  return {
    // Bypasses ngrok's free-tier browser interstitial page, which has no
    // CORS headers and otherwise gets blocked by the browser, showing up
    // as a CORS error even though the real backend response is fine.
    "ngrok-skip-browser-warning": "true",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

/**
 * Wraps fetch with a hard timeout so a hung/unreachable server can never
 * leave a caller's `loading` state stuck forever. If the caller passes their
 * own `signal`, aborting either one aborts the request.
 */
const fetchWithTimeout = async (
  url: string,
  init: RequestInit,
  options?: RequestOptions
): Promise<Response> => {
  const controller = new AbortController();
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  // If the caller also passed a signal, forward its abort to our controller.
  const externalSignal = options?.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener("abort", onExternalAbort);
  }

  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error: any) {
    if (error?.name === "AbortError") {
      throw new Error(`Request timed out after ${timeoutMs}ms: ${url}`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    if (externalSignal)
      externalSignal.removeEventListener("abort", onExternalAbort);
  }
};

export const Get = async <T>(
  path: string,
  options?: RequestOptions
): Promise<APIResponse<T>> => {
  try {
    const res = await fetchWithTimeout(
      `${API_BASE_URL}/${path}`,
      { headers: { ...authHeaders() } },
      options
    );
    const responseData = await safeJson(res);
    return {
      ...responseData,
      status: res.status,
    } as APIResponse<T>;
  } catch (error) {
    throw error;
  }
};

export const Post = async <T, U>(
  path: string,
  data: U,
  options?: RequestOptions
): Promise<APIResponse<T>> => {
  try {
    const res = await fetchWithTimeout(
      `${API_BASE_URL}/${path}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(data),
      },
      options
    );
    const responseData = await safeJson(res);
    return {
      ...responseData,
      status: res.status,
    } as APIResponse<T>;
  } catch (error) {
    throw error;
  }
};

export const Put = async <T, U>(
  path: string,
  data: U,
  options?: RequestOptions
): Promise<APIResponse<T>> => {
  try {
    const res = await fetchWithTimeout(
      `${API_BASE_URL}/${path}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(data),
      },
      options
    );
    const responseData = await safeJson(res);
    return {
      ...responseData,
      status: res.status,
    } as APIResponse<T>;
  } catch (error) {
    throw error;
  }
};

export const DeleteReq = async <T>(
  path: string,
  options?: RequestOptions
): Promise<APIResponse<T>> => {
  try {
    const res = await fetchWithTimeout(
      `${API_BASE_URL}/${path}`,
      { method: "DELETE", headers: { ...authHeaders() } },
      options
    );
    const responseData = await safeJson(res);
    return {
      ...responseData,
      status: res.status,
    } as APIResponse<T>;
  } catch (error) {
    throw error;
  }
};
