export type Endpoint = {
  _id: string;
  name: string;
  description?: string;
  publicId: string;
  webhookUrl: string;
  activeEnvironment: "development" | "staging" | "production";
  forwarding: {
    development: string;
    staging: string;
    production: string;
  };
  simulation: {
    mode: "off" | "delay" | "error" | "timeout";
    delayMs: number;
    timeoutMs: number;
    forceStatusCode: number;
  };
  retryPolicy: {
    maxAttempts: number;
    baseDelayMs: number;
  };
  createdAt: string;
  updatedAt: string;
};

export type ForwardAttempt = {
  attempt: number;
  statusCode?: number;
  durationMs?: number;
  requestedAt: string;
  targetUrl?: string;
  responseSnippet?: string;
  error?: string;
};

export type WebhookEvent = {
  _id: string;
  webhookId: string;
  publicId: string;
  source: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
  bodyPreview: string;
  contentType: string;
  format: string;
  receivedAt: string;
  status: "queued" | "processing" | "success" | "failed";
  targetUrl?: string;
  responseStatusCode?: number;
  responseBodyPreview?: string;
  lastError?: string;
  attempts: ForwardAttempt[];
  endpoint?: Endpoint;
};

export type EventFilters = {
  status: string;
  source: string;
  endpointId: string;
  dateWindow: "all" | "1h" | "24h" | "7d";
};
