"use client";

import { useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { runtimeConfig } from "@/lib/api";
import { WebhookEvent } from "@/lib/types";

export function useWebsocketEvents({
  onReceived,
  onUpdated
}: {
  onReceived: (event: WebhookEvent) => void;
  onUpdated: (event: WebhookEvent) => void;
}) {
  const receivedRef = useRef(onReceived);
  const updatedRef = useRef(onUpdated);

  useEffect(() => {
    receivedRef.current = onReceived;
    updatedRef.current = onUpdated;
  }, [onReceived, onUpdated]);

  useEffect(() => {
    const base = runtimeConfig.socketUrl;

    // When embedded (runtime base path is set), use the custom socket path
    const signaldeckBase =
      typeof window !== "undefined" && (window as any).__SIGNALDECK_BASE__
        ? (window as any).__SIGNALDECK_BASE__
        : null;

    const socket = io(base, {
      transports: ["websocket"],
      ...(signaldeckBase ? { path: `${signaldeckBase}/socket.io` } : {})
    });

    const handleReceived = (event: WebhookEvent) => {
      receivedRef.current(event);
    };

    const handleUpdated = (event: WebhookEvent) => {
      updatedRef.current(event);
    };

    socket.on("event.received", handleReceived);
    socket.on("event.updated", handleUpdated);

    return () => {
      socket.off("event.received", handleReceived);
      socket.off("event.updated", handleUpdated);
      socket.disconnect();
    };
  }, []);
}
