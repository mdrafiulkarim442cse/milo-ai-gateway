// Production: same-origin (Next rewrites proxy /api to the backend) so the
// auth cookie is first-party and not blocked as a third-party cookie.
export const API_URL =
  process.env.NODE_ENV === "development"
    ? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
    : "";
export const GATEWAY_URL =
  process.env.NEXT_PUBLIC_GATEWAY_URL ?? "https://milo-ai-gateway-api.vercel.app";

export type User = {
  id: number;
  email: string;
  full_name: string | null;
  role: string;
  is_active: boolean;
  created_at: string;
};

export type Model = {
  id: number;
  model_id: string;
  display_name: string;
  provider: string;
  description: string | null;
  context_length: number | null;
  max_output_tokens: number | null;
  supports_streaming: boolean | null;
  supports_tools: boolean | null;
  supports_vision: boolean | null;
  supports_system: boolean | null;
  protocols: string[];
  status: string;
  is_active: boolean;
  last_synced_at: string | null;
};

export type ApiKey = {
  id: number;
  name: string;
  prefix: string;
  allowed_models: string[] | null;
  rate_limit_per_minute: number | null;
  expires_at: string | null;
  revoked_at: string | null;
  last_used_at: string | null;
  created_at: string;
  request_count: number;
  total_tokens: number;
  api_key?: string;
};

export type RequestRow = {
  id: number;
  request_id: string;
  model_id: string;
  protocol: string;
  status: string;
  status_code: number;
  error_code: string | null;
  latency_ms: number | null;
  streamed: boolean;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  created_at: string | null;
};

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!response.ok) {
    const message =
      typeof data === "object" && data !== null && "error" in data
        ? String((data as { error?: { message?: string } }).error?.message ?? "Request failed")
        : "Request failed";
    throw new Error(message);
  }
  return data as T;
}
