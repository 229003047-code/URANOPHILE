import { createContext, useCallback, useContext, useState } from "react";

export type View =
  | "home" | "moon" | "beach" | "galaxy" | "dream" | "arcade"
  | "wish" | "constellation" | "daily" | "universe";
export type Quality = "low" | "medium" | "high";

export interface Params { time?: number; focus?: string; relax?: boolean; game?: string }

export interface AppCtx {
  view: View;
  params: Params;
  go: (v: View, p?: Params) => void;
  quality: Quality;
  setQuality: (q: Quality) => void;
  muted: boolean;
  toggleMute: () => void;
  reduced: boolean;
  found: string[];
  visited: string[];
  discover: (id: string, title: string, text?: string) => boolean;
  portals: string[];
  findPortal: (id: string, target: View, params?: Params) => void;
  photo: boolean;
  setPhoto: (b: boolean) => void;
  notify: (title: string, text?: string) => void;
  relax: boolean;
  setRelax: (b: boolean) => void;
}

export const AppContext = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(AppContext);

export const NAV: { id: View; label: string }[] = [
  { id: "home", label: "Home" },
  { id: "moon", label: "Moon World" },
  { id: "beach", label: "Sunset Paradise" },
  { id: "galaxy", label: "Galaxy Explorer" },
  { id: "dream", label: "Dreamscape" },
  { id: "arcade", label: "Cosmic Arcade" },
];

export const RITUALS: { id: View; label: string; blurb: string; color: string }[] = [
  { id: "wish", label: "Wish Upon a Star", blurb: "Whisper a wish and watch it ride a shooting star.", color: "#ffd98a" },
  { id: "constellation", label: "Constellation Creator", blurb: "Join the stars into shapes only you can name.", color: "#9d7bff" },
  { id: "daily", label: "Daily Cosmic Surprise", blurb: "A brand-new world is born every single day.", color: "#3fe0d0" },
  { id: "universe", label: "My Universe", blurb: "Sculpt your own pocket cosmos with planets and stars.", color: "#ff9ed2" },
];

export function detectQuality(): Quality {
  if (typeof window === "undefined") return "medium";
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || window.innerWidth < 760;
  const cores = navigator.hardwareConcurrency || 4;
  const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4;
  if (saveData || mobile) return cores >= 8 && memory >= 8 && !saveData ? "medium" : "low";
  return cores >= 8 && memory >= 8 ? "high" : "medium";
}

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const s = localStorage.getItem(key);
    return s ? (JSON.parse(s) as T) : fallback;
  } catch { return fallback; }
}
export function saveJSON(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignore */ }
}

export function usePersisted<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => loadJSON(key, init));
  const set = useCallback((n: T) => { setV(n); saveJSON(key, n); }, [key]);
  return [v, set];
}

export const QUAL = {
  low: { dpr: 1, stars: 2500, galaxy: 9000, particles: 0.4, tex: 1024, seg: 48 },
  medium: { dpr: 1.5, stars: 5000, galaxy: 20000, particles: 0.7, tex: 1024, seg: 64 },
  high: { dpr: 2, stars: 9000, galaxy: 40000, particles: 1, tex: 2048, seg: 96 },
};
export const useQ = () => QUAL[useApp().quality];

export function seededRng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
