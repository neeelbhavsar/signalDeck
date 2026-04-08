import { Endpoint, WebhookEvent } from "@/lib/types";

/**
 * Resolve the API base URL.
 *
 * Priority:
 * 1. Build-time env var (standalone dev mode)
 * 2. Runtime config injected by the SignalDeck middleware (npm package / embedded mode)
 * 3. Fallback to localhost
 */
function getApiBase(): string {
  // Build-time env (Next.js dev / standalone)
  if (process.env.NEXT_PUBLIC_API_BASE_URL) {
    return process.env.NEXT_PUBLIC_API_BASE_URL;
  }

  // Runtime config injected by middleware via <script src="config.js">
  if (typeof window !== "undefined" && (window as any).__SIGNALDECK_BASE__) {
    return (window as any).__SIGNALDECK_BASE__;
  }

  return "http://localhost:4000";
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const base = getApiBase();
  const response = await fetch(`${base}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {})
    },
    cache: "no-store"
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Request failed: ${response.status}`);
  }

  return response.json();
}

export const api = {
  getEndpoints() {
    return request<Endpoint[]>("/api/endpoints");
  },
  createEndpoint(payload: Partial<Endpoint>) {
    return request<Endpoint>("/api/endpoints", {
      method: "POST",
      body: JSON.stringify(payload)
    });
  },
  updateEndpoint(id: string, payload: Partial<Endpoint>) {
    return request<Endpoint>(`/api/endpoints/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    });
  },
  getEvents(searchParams?: URLSearchParams) {
    const query = searchParams?.toString();
    return request<WebhookEvent[]>(`/api/events${query ? `?${query}` : ""}`);
  },
  replayEvent(id: string, payload: Record<string, unknown>) {
    return request<WebhookEvent>(`/api/events/${id}/replay`, {
      method: "POST",
      body: JSON.stringify(payload)
    });
  }
};

export const runtimeConfig = {
  get apiBaseUrl() {
    return getApiBase();
  },
  get socketUrl() {
    return process.env.NEXT_PUBLIC_SOCKET_URL || getApiBase();
  }
};
