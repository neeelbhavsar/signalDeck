"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, RefreshCw, ServerCrash, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { Endpoint, EventFilters, WebhookEvent } from "@/lib/types";
import { LogStream } from "@/components/dashboard/log-stream";
import { EventDetailPanel } from "@/components/dashboard/event-detail-panel";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useWebsocketEvents } from "@/hooks/use-websocket-events";

function mergeEvent(events: WebhookEvent[], incoming: WebhookEvent) {
  const next = [incoming, ...events.filter((e) => e._id !== incoming._id)];
  return next.slice(0, 500);
}

function isWithinDateWindow(dateString: string, dateWindow: EventFilters["dateWindow"]) {
  if (dateWindow === "all") return true;
  const age = Date.now() - new Date(dateString).getTime();
  if (dateWindow === "1h") return age <= 3600000;
  if (dateWindow === "24h") return age <= 86400000;
  return age <= 604800000;
}

function getProviderName(event: WebhookEvent): string {
  return event.endpoint?.name || event.source || event.publicId;
}

export function DashboardShell() {
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [events, setEvents] = useState<WebhookEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [filters, setFilters] = useState<EventFilters>({ status: "all", source: "all", endpointId: "all", dateWindow: "all" });

  const selectedEvent = useMemo(() => events.find((e) => e._id === selectedEventId) || events[0], [events, selectedEventId]);

  const filteredEvents = useMemo(
    () =>
      events
        .filter((event) => {
          if (filters.status !== "all" && event.status !== filters.status) return false;
          if (filters.endpointId !== "all" && event.endpoint?._id !== filters.endpointId) return false;
          if (!isWithinDateWindow(event.receivedAt, filters.dateWindow)) return false;
          return true;
        })
        .sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime()),
    [events, filters]
  );

  const metrics = useMemo(() => {
    const total = events.length;
    const success = events.filter((e) => e.status === "success").length;
    const failed = events.filter((e) => e.status === "failed").length;
    return { total, success, failed };
  }, [events]);

  async function loadDashboard() {
    setLoading(true);
    try {
      const [endpointData, eventData] = await Promise.all([api.getEndpoints(), api.getEvents()]);
      setEndpoints(endpointData);
      setEvents(eventData);
      setSelectedEventId((c) => c || eventData[0]?._id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load dashboard");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadDashboard(); }, []);

  useWebsocketEvents({
    onReceived(event) {
      setEvents((current) => mergeEvent(current, event));
      setSelectedEventId((c) => c || event._id);
      toast.success(`${getProviderName(event)} webhook received`);
    },
    onUpdated(event) {
      setEvents((current) => current.map((e) => (e._id === event._id ? event : e)));
    }
  });

  function handleSelectEvent(event: WebhookEvent) {
    setSelectedEventId(event._id);
    setMobileDetailOpen(true);
  }

  async function handleReplay(payload: { targetUrl: string; headers: Record<string, string>; body: unknown; method: string }) {
    if (!selectedEvent) return;
    try {
      const updated = await api.replayEvent(selectedEvent._id, payload);
      setEvents((current) => current.map((e) => (e._id === updated._id ? updated : e)));
      toast.success("Replay sent");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Replay failed");
    }
  }

  return (
    <div className="min-h-screen px-3 py-4 md:px-5">
      <div className="mx-auto max-w-[1600px] space-y-4">

        {/* ── Header ──────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between"
        >
          <div className="flex items-center gap-3">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <Zap className="h-4 w-4" />
              <div className="absolute inset-0 rounded-xl bg-violet-500/10 animate-pulseGlow" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white">SignalDeck</h1>
              <p className="text-[11px] text-violet-200/30">Webhook Monitor</p>
            </div>
          </div>
          <Button variant="secondary" size="sm" className="gap-2" onClick={loadDashboard}>
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </motion.div>

        {/* ── Metrics ─────────────────────────────────────────── */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[
            { label: "Total", value: metrics.total, icon: Activity, color: "text-violet-300", bar: "from-violet-500 to-violet-400" },
            { label: "Success", value: metrics.success, icon: Zap, color: "text-emerald-300", bar: "from-emerald-500 to-emerald-400" },
            { label: "Failed", value: metrics.failed, icon: ServerCrash, color: "text-rose-300", bar: "from-rose-500 to-rose-400" }
          ].map((m, i) => (
            <motion.div
              key={m.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="metric-card"
            >
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-violet-200/25 sm:text-[10px]">{m.label}</span>
                <m.icon className={`h-3.5 w-3.5 ${m.color} opacity-40`} />
              </div>
              <p className="mt-1 text-xl font-bold text-white sm:text-2xl">{m.value}</p>
              <div className="mt-2 h-0.5 rounded-full bg-white/[0.04]">
                <motion.div
                  className={`h-0.5 rounded-full bg-gradient-to-r ${m.bar}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(m.value * 15, 100)}%` }}
                  transition={{ duration: 0.6, delay: i * 0.1 }}
                />
              </div>
            </motion.div>
          ))}
        </div>

        {/* ── Filters ─────────────────────────────────────────── */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="glass-panel flex flex-wrap items-center gap-1.5 rounded-2xl px-3 py-2.5 sm:gap-2 sm:px-4"
        >
          <button
            onClick={() => setFilters((c) => ({ ...c, endpointId: "all" }))}
            className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all sm:text-xs ${
              filters.endpointId === "all"
                ? "bg-violet-500/20 text-violet-200 shadow-[0_0_12px_rgba(139,92,246,0.15)]"
                : "text-violet-200/35 hover:text-violet-200/55 hover:bg-white/[0.03]"
            }`}
          >
            All
          </button>
          {endpoints.map((ep) => (
            <button
              key={ep._id}
              onClick={() => setFilters((c) => ({ ...c, endpointId: ep._id }))}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-all sm:text-xs ${
                filters.endpointId === ep._id
                  ? "bg-violet-500/20 text-violet-200 shadow-[0_0_12px_rgba(139,92,246,0.15)]"
                  : "text-violet-200/35 hover:text-violet-200/55 hover:bg-white/[0.03]"
              }`}
            >
              {ep.name}
            </button>
          ))}

          <div className="ml-auto flex gap-1.5 sm:gap-2">
            <select
              value={filters.status}
              onChange={(e) => setFilters((c) => ({ ...c, status: e.target.value }))}
              className="h-7 rounded-lg border border-white/[0.06] bg-violet-950/40 px-2 text-[10px] text-white outline-none sm:h-8 sm:text-[11px]"
            >
              <option value="all">All</option>
              <option value="success">Success</option>
              <option value="failed">Failed</option>
              <option value="processing">Processing</option>
            </select>
            <select
              value={filters.dateWindow}
              onChange={(e) => setFilters((c) => ({ ...c, dateWindow: e.target.value as EventFilters["dateWindow"] }))}
              className="h-7 rounded-lg border border-white/[0.06] bg-violet-950/40 px-2 text-[10px] text-white outline-none sm:h-8 sm:text-[11px]"
            >
              <option value="all">Any time</option>
              <option value="1h">1h</option>
              <option value="24h">24h</option>
              <option value="7d">7d</option>
            </select>
          </div>
        </motion.div>

        {/* ── Main content ────────────────────────────────────── */}
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(380px,0.7fr)]">

          {/* Event list — always visible */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <Card className="min-h-[500px] overflow-hidden rounded-2xl sm:min-h-[600px]">
              {loading ? (
                <div className="space-y-2 p-3">
                  {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}
                </div>
              ) : (
                <LogStream events={filteredEvents} selectedId={selectedEvent?._id} onSelect={handleSelectEvent} />
              )}
            </Card>
          </motion.div>

          {/* Detail panel — desktop: side panel, mobile: hidden (use modal) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="hidden xl:block"
          >
            <Card className="sticky top-4 min-h-[600px] overflow-hidden rounded-2xl">
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedEvent?._id || "empty"}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.12 }}
                  className="h-full"
                >
                  <EventDetailPanel event={selectedEvent} onReplay={handleReplay} />
                </motion.div>
              </AnimatePresence>
            </Card>
          </motion.div>
        </div>
      </div>

      {/* ── Mobile detail modal ─────────────────────────────── */}
      <AnimatePresence>
        {mobileDetailOpen && selectedEvent && (
          <div className="fixed inset-0 z-50 xl:hidden">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setMobileDetailOpen(false)}
            />
            {/* Panel — slides up from bottom */}
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="absolute inset-x-0 bottom-0 max-h-[90vh] overflow-hidden rounded-t-[24px] border-t border-white/[0.08] bg-[#0a0614]"
            >
              {/* Drag handle + close */}
              <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5">
                <div className="mx-auto h-1 w-10 rounded-full bg-white/10" />
                <button
                  onClick={() => setMobileDetailOpen(false)}
                  className="absolute right-3 top-2.5 rounded-full border border-white/[0.08] p-1.5 text-violet-200/40 transition hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="overflow-y-auto" style={{ maxHeight: "calc(90vh - 48px)" }}>
                <EventDetailPanel event={selectedEvent} onReplay={handleReplay} />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
