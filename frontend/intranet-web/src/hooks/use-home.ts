"use client";

import { useEffect, useState } from "react";
import { getBirthdays } from "@/src/services/home.service";
import {
  getWeeklyAccess,
  getFrequentPages,
} from "@/src/services/dashboard.service";
import type { LoadState } from "@/src/types/home.types";

function useHomeQuery<T>(
  load: (signal: AbortSignal) => Promise<T>,
  interval?: number,
) {
  const [state, setState] = useState<LoadState<T>>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    async function run() {
      if (pending || controller.signal.aborted) return;
      pending = true;
      try {
        const data = await load(controller.signal);
        if (!controller.signal.aborted) setState({ status: "ready", data });
      } catch {
        if (!controller.signal.aborted) setState({ status: "error" });
      } finally {
        pending = false;
      }
    }
    void run();
    const timer = interval
      ? window.setInterval(() => {
          if (document.visibilityState === "visible") void run();
        }, interval)
      : undefined;
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [load, interval, attempt]);
  return {
    state,
    retry: () => {
      setState({ status: "loading" });
      setAttempt((n) => n + 1);
    },
  };
}

export function useHome() {
  return {
    birthdays: useHomeQuery(getBirthdays),
    weekly: useHomeQuery(getWeeklyAccess, 30000),
    frequent: useHomeQuery(getFrequentPages),
  };
}
