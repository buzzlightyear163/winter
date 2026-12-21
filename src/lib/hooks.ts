import { useEffect, useRef, useState } from "react";
import { getJSON } from "./api";

// Polls a JSON endpoint. Keeps the last good value while a refresh is in flight.
export function usePoll<T>(url: string | null, everyMs = 15_000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!url);
  const urlRef = useRef(url);
  urlRef.current = url;
  useEffect(() => {
    if (!url) return;
    let alive = true;
    setLoading(true);
    const load = () =>
      getJSON<T>(url)
        .then((d) => {
          if (!alive || urlRef.current !== url) return;
          setData(d);
          setError(null);
        })
        .catch((e) => alive && setError(String(e?.message || e)))
        .finally(() => alive && setLoading(false));
    load();
    const t = everyMs > 0 ? setInterval(load, everyMs) : null;
    return () => {
      alive = false;
      if (t) clearInterval(t);
    };
  }, [url, everyMs]);
  return { data, error, loading };
}

export function useNow(everyMs = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(text);
    window.setTimeout(() => setCopied((c) => (c === text ? null : c)), 1400);
  };
  return { copied, copy };
}

// One shared poll per URL for the whole page (the hero, the strip and the board all read /api/coins).
type Shared = { data: unknown; error: string | null; subs: Set<() => void>; timer: ReturnType<typeof setInterval> | null; every: number };
const shared = new Map<string, Shared>();
export function useShared<T>(url: string, everyMs = 15_000) {
  const [, force] = useState(0);
  useEffect(() => {
    let s = shared.get(url);
    if (!s) {
      s = { data: null, error: null, subs: new Set(), timer: null, every: everyMs };
      shared.set(url, s);
    }
    const st = s;
    const notify = () => st.subs.forEach((f) => f());
    const load = () =>
      getJSON<T>(url)
        .then((d) => {
          st.data = d;
          st.error = null;
          notify();
        })
        .catch((e) => {
          st.error = String(e?.message || e);
          notify();
        });
    const sub = () => force((n) => n + 1);
    st.subs.add(sub);
    if (!st.timer) {
      load();
      st.timer = setInterval(load, Math.min(st.every, everyMs));
    }
    return () => {
      st.subs.delete(sub);
      if (!st.subs.size && st.timer) {
        clearInterval(st.timer);
        st.timer = null;
      }
    };
  }, [url, everyMs]);
  const s = shared.get(url);
  return { data: (s?.data as T) ?? null, error: s?.error ?? null };
}

// Is this element on screen and the tab visible? Scenes pause when not.
export function useVisible<T extends Element>() {
  const ref = useRef<T>(null);
  const [vis, setVis] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let inView = true;
    const update = () => setVis(inView && document.visibilityState !== "hidden");
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      update();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return { ref, visible: vis };
}

export function useReducedMotion() {
  const [r, setR] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setR(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return r;
}
