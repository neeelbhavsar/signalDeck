"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Clock3 } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { WebhookEvent } from "@/lib/types";
import { cn } from "@/lib/utils";

function statusStyles(status: WebhookEvent["status"]) {
  if (status === "success") return "border-emerald-400/25 bg-emerald-400/10 text-emerald-300";
  if (status === "failed") return "border-rose-400/25 bg-rose-400/10 text-rose-300";
  if (status === "processing") return "border-amber-400/25 bg-amber-400/10 text-amber-300";
  return "border-violet-400/25 bg-violet-400/10 text-violet-300";
}

function statusDot(status: WebhookEvent["status"]) {
  if (status === "success") return "bg-emerald-400";
  if (status === "failed") return "bg-rose-400";
  if (status === "processing") return "bg-amber-400";
  return "bg-violet-400";
}

function providerName(event: WebhookEvent): string {
  return event.endpoint?.name || event.source || event.publicId;
}

export function LogStream({
  events,
  selectedId,
  onSelect
}: {
  events: WebhookEvent[];
  selectedId?: string;
  onSelect: (event: WebhookEvent) => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-white">Webhook Events</h2>
          <span className="rounded-md bg-violet-500/10 px-2 py-0.5 text-[10px] font-medium text-violet-300">{events.length}</span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-violet-200/30">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          Live
        </div>
      </div>
      <div className="flex-1 overflow-y-auto px-2 py-2">
        <AnimatePresence initial={false}>
          {events.map((event, index) => (
            <motion.button
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, delay: Math.min(index * 0.02, 0.1) }}
              key={event._id}
              onClick={() => onSelect(event)}
              className={cn(
                "mb-1.5 w-full rounded-xl border px-3 py-2.5 text-left transition-all duration-150",
                selectedId === event._id
                  ? "border-violet-400/25 bg-violet-500/[0.08]"
                  : "border-transparent bg-white/[0.01] hover:bg-white/[0.03]"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={cn("h-2 w-2 flex-shrink-0 rounded-full", statusDot(event.status))} />
                  <span className="truncate text-sm font-medium text-white">{providerName(event)}</span>
                  <Badge className={statusStyles(event.status)}>{event.status}</Badge>
                </div>
                <span className="flex-shrink-0 text-[10px] text-violet-200/25">{event.method}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-3 pl-4 text-[10px] text-violet-200/25">
                <span className="inline-flex items-center gap-1">
                  <Clock3 className="h-3 w-3" />
                  {format(new Date(event.receivedAt), "MMM d, HH:mm:ss")}
                </span>
                <span className="text-violet-300/15">
                  {formatDistanceToNow(new Date(event.receivedAt), { addSuffix: true })}
                </span>
                <span className="ml-auto truncate font-mono text-[9px] text-violet-200/15">{event.targetUrl}</span>
              </div>
              {event.bodyPreview && (
                <p className="mt-1.5 line-clamp-1 pl-4 font-mono text-[10px] text-violet-100/15">{event.bodyPreview}</p>
              )}
            </motion.button>
          ))}
        </AnimatePresence>
        {events.length === 0 && (
          <div className="flex h-40 items-center justify-center text-xs text-violet-200/20">No events yet</div>
        )}
      </div>
    </div>
  );
}
