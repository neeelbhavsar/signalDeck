"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import { RefreshCw, Send, Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { JsonTree } from "@/components/dashboard/json-tree";
import { formatJson } from "@/lib/utils";
import { WebhookEvent } from "@/lib/types";

function statusClass(status: WebhookEvent["status"]) {
  if (status === "success") return "border-emerald-400/25 bg-emerald-400/10 text-emerald-300";
  if (status === "failed") return "border-rose-400/25 bg-rose-400/10 text-rose-300";
  if (status === "processing") return "border-amber-400/25 bg-amber-400/10 text-amber-300";
  return "border-violet-400/25 bg-violet-400/10 text-violet-300";
}

function maybeParseJson(text: string) {
  try { return JSON.parse(text); } catch { return text; }
}

function providerName(event: WebhookEvent): string {
  return event.endpoint?.name || event.source || event.publicId;
}

export function EventDetailPanel({
  event,
  onReplay
}: {
  event?: WebhookEvent;
  onReplay: (payload: { targetUrl: string; headers: Record<string, string>; body: unknown; method: string }) => Promise<void>;
}) {
  const [targetUrl, setTargetUrl] = useState("");
  const [headersText, setHeadersText] = useState("{}");
  const [bodyText, setBodyText] = useState("{}");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!event) return;
    setTargetUrl(event.targetUrl || "");
    setHeadersText(formatJson(event.headers || {}));
    setBodyText(typeof event.body === "string" ? event.body : formatJson(event.body ?? {}));
  }, [event]);

  const prettyResponse = useMemo(() => event?.responseBodyPreview || event?.lastError || "No response captured.", [event]);

  if (!event) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center">
        <div>
          <Terminal className="mx-auto h-6 w-6 text-violet-400/30" />
          <p className="mt-3 text-sm text-white/60">Select an event</p>
          <p className="mt-1 text-xs text-violet-200/20">Click any webhook event to inspect its details.</p>
        </div>
      </div>
    );
  }

  async function handleReplay() {
    if (!event) return;
    setSubmitting(true);
    try {
      await onReplay({
        targetUrl,
        headers: maybeParseJson(headersText || "{}") as Record<string, string>,
        body: maybeParseJson(bodyText || "{}"),
        method: event.method
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="border-b border-white/[0.06] px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">{providerName(event)}</h2>
          <div className="flex items-center gap-1.5">
            <Badge className={statusClass(event.status)}>{event.status}</Badge>
            <Badge>{event.method}</Badge>
          </div>
        </div>
        <p className="mt-1 font-mono text-[10px] text-violet-200/20">{event.webhookId}</p>

        <div className="mt-3 grid grid-cols-2 gap-3 text-[11px]">
          <div>
            <p className="text-violet-300/25">Received</p>
            <p className="mt-0.5 text-white/70">{format(new Date(event.receivedAt), "MMM d, yyyy HH:mm:ss")}</p>
          </div>
          <div>
            <p className="text-violet-300/25">Route</p>
            <p className="mt-0.5 break-all text-white/50">{event.targetUrl || "—"}</p>
          </div>
          {event.responseStatusCode && (
            <div>
              <p className="text-violet-300/25">Response status</p>
              <p className="mt-0.5 text-white/70">{event.responseStatusCode}</p>
            </div>
          )}
          {event.attempts.length > 0 && event.attempts[0].durationMs && (
            <div>
              <p className="text-violet-300/25">Duration</p>
              <p className="mt-0.5 text-white/70">{event.attempts[0].durationMs}ms</p>
            </div>
          )}
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="space-y-4">
          {/* Payload */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-200/35">Payload</h3>
              <span className="font-mono text-[9px] text-violet-300/20">{event.contentType}</span>
            </div>
            <div className="rounded-xl border border-white/[0.04] bg-black/20 p-3">
              {typeof event.body === "object" && event.body !== null ? (
                <JsonTree value={event.body} />
              ) : (
                <SyntaxHighlighter language="json" style={vscDarkPlus} customStyle={{ background: "transparent", margin: 0, padding: 0, fontSize: "0.7rem" }}>
                  {String(event.body || event.bodyPreview)}
                </SyntaxHighlighter>
              )}
            </div>
          </section>

          {/* Headers */}
          <section>
            <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-200/35">Headers</h3>
            <SyntaxHighlighter language="json" style={vscDarkPlus} customStyle={{ background: "rgba(0,0,0,0.2)", borderRadius: 12, margin: 0, padding: 12, fontSize: "0.7rem" }}>
              {formatJson(event.headers || {})}
            </SyntaxHighlighter>
          </section>

          {/* Response */}
          {prettyResponse && (
            <section>
              <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-200/35">Response</h3>
              <div className="rounded-xl border border-white/[0.04] bg-black/20 p-3">
                <p className="whitespace-pre-wrap font-mono text-[11px] text-violet-200/30">{prettyResponse}</p>
              </div>
            </section>
          )}

          {/* Replay */}
          <section className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-200/35">Replay</h3>
              <RefreshCw className="h-3 w-3 text-violet-300/15" />
            </div>
            <div className="space-y-2.5">
              <Input value={targetUrl} onChange={(e) => setTargetUrl(e.target.value)} placeholder="Target URL" className="h-9 text-xs" />
              <Textarea className="min-h-[80px] font-mono text-[11px]" value={headersText} onChange={(e) => setHeadersText(e.target.value)} placeholder="Headers JSON" />
              <Textarea className="min-h-[100px] font-mono text-[11px]" value={bodyText} onChange={(e) => setBodyText(e.target.value)} placeholder="Body" />
              <Button onClick={handleReplay} disabled={submitting} size="sm" className="w-full gap-1.5">
                <Send className="h-3.5 w-3.5" />
                {submitting ? "Sending..." : "Replay"}
              </Button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
