export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
export const LLM_PROVIDER_STORAGE_KEY = "study-qgen-llm-provider";
export const PDF_INSPECTOR_STORAGE_KEY = "study-qgen-pdf-inspector";
export type LlmProvider = "claude" | "deepseek";

export function getSelectedLlmProvider(): LlmProvider {
  if (typeof window === "undefined") return "claude";
  const provider = localStorage.getItem(LLM_PROVIDER_STORAGE_KEY);
  return provider === "deepseek" ? "deepseek" : "claude";
}

export function getPdfInspectorEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return localStorage.getItem(PDF_INSPECTOR_STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export const API_TOKEN_STORAGE_KEY = "study-qgen-api-token";

function getApiToken(): string {
  if (typeof window === "undefined") return "";
  try {
    return localStorage.getItem(API_TOKEN_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function llmHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "X-LLM-Provider": getSelectedLlmProvider(),
    // Layout analysis during PDF parsing; the backend reads it on /process and /reprocess.
    "X-PDF-Inspector": getPdfInspectorEnabled() ? "on" : "off",
  };
  const token = getApiToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

/**
 * The backend requires `Authorization: Bearer <API_TOKEN>` when deployed.
 * On a 401, ask for the token once, keep it in this browser and retry.
 */
async function authedFetch(url: string, init: () => RequestInit): Promise<Response> {
  const res = await fetch(url, init());
  if (res.status !== 401 || typeof window === "undefined") return res;
  const token = window.prompt("API 토큰을 입력하세요 (백엔드 API_TOKEN 값)");
  if (!token) return res;
  try {
    localStorage.setItem(API_TOKEN_STORAGE_KEY, token.trim());
  } catch {
    return res;
  }
  return fetch(url, init());
}

export function resolveApiAssetUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  const base = API_BASE.replace(/\/$/, "");
  const path = url.startsWith("/") ? url : `/${url}`;
  return `${base}${path}`;
}

export async function apiFetch<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
  const res = await authedFetch(`${API_BASE}${path}`, () => ({
    ...options,
    headers: { "Content-Type": "application/json", ...llmHeaders(), ...options?.headers },
  }));
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API error ${res.status}: ${body}`);
  }
  return res.json();
}

export async function apiUpload<T>(
  path: string,
  formData: FormData
): Promise<T> {
  const res = await authedFetch(`${API_BASE}${path}`, () => ({
    method: "POST",
    headers: { ...llmHeaders() },
    body: formData,
  }));
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API error ${res.status}: ${body}`);
  }
  return res.json();
}

export async function apiDownload(
  path: string,
  options?: RequestInit
): Promise<{ blob: Blob; filename: string }> {
  const res = await authedFetch(`${API_BASE}${path}`, () => ({
    ...options,
    headers: { "Content-Type": "application/json", ...llmHeaders(), ...options?.headers },
  }));
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API error ${res.status}: ${body}`);
  }

  const disposition = res.headers.get("content-disposition") ?? "";
  const filenameMatch = disposition.match(/filename="?([^";]+)"?/i);
  return {
    blob: await res.blob(),
    filename: filenameMatch?.[1] ?? "exam.pdf",
  };
}
