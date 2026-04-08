"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { useState } from "react";

function JsonNode({ label, value, depth = 0 }: { label?: string; value: unknown; depth?: number }) {
  const [open, setOpen] = useState(depth < 1);

  if (value === null || typeof value !== "object") {
    return (
      <div className="font-mono text-xs text-violet-100/60">
        {label ? <span className="text-violet-400/80">{label}: </span> : null}
        <span className="text-amber-300/80">{JSON.stringify(value)}</span>
      </div>
    );
  }

  const entries = Array.isArray(value)
    ? value.map((entry, index) => [String(index), entry] as const)
    : Object.entries(value as Record<string, unknown>);

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="flex items-center gap-1.5 font-mono text-xs text-violet-100/60 transition-colors hover:text-violet-100/80"
      >
        {open ? <ChevronDown className="h-3.5 w-3.5 text-violet-400/60" /> : <ChevronRight className="h-3.5 w-3.5 text-violet-400/60" />}
        {label ? <span className="text-violet-400/80">{label}</span> : <span className="text-violet-300/40">root</span>}
        <span className="text-violet-300/25">{Array.isArray(value) ? `[${entries.length}]` : `{${entries.length}}`}</span>
      </button>
      {open ? (
        <div className="space-y-1.5 border-l border-violet-400/10 pl-4" style={{ marginLeft: depth * 4 }}>
          {entries.map(([entryLabel, entryValue]) => (
            <JsonNode key={entryLabel} label={entryLabel} value={entryValue} depth={depth + 1} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function JsonTree({ value }: { value: unknown }) {
  return <JsonNode value={value} />;
}
