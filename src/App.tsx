import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AppContext, detectQuality, loadJSON, saveJSON, type AppCtx, type Params, type Quality, type View } from "./lib/app";
import { audio } from "./lib/audio";
import Nav from "./ui/Nav";
import Loader from "./ui/Loader";
import PhotoMode from "./ui/PhotoMode";
import AboutFeedback from "./ui/AboutFeedback";
import ExplorerCenter from "./ui/ExplorerCenter";

const Home = lazy(() => import("./scenes/Home"));
const MoonWorld = lazy(() => import("./scenes/MoonWorld"));
const Beach = lazy(() => import("./scenes/Beach"));
const Galaxy = lazy(() => import("./scenes/Galaxy"));
const Dream = lazy(() => import("./scenes/Dream"));
const Arcade = lazy(() => import("./scenes/Arcade"));
const Wish = lazy(() => import("./scenes/Wish"));
const Constellation = lazy(() => import("./scenes/Constellation"));
const Daily = lazy(() => import("./scenes/Daily"));
const Universe = lazy(() => import("./scenes/Universe"));

class Boundary extends Component<{ children: React.ReactNode; onReset: () => void }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() { return { err: true }; }
  componentDidCatch(e: unknown) { console.warn("scene error", e); }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="absolute inset-0 z-[75] flex flex-col items-center justify-center gap-6 bg-[#02030a] text-center">
        <div className="font-display text-2xl tracking-[0.3em]">THE STARS FLICKERED</div>
        <button className="btn-glow rounded-full px-8 py-3 text-xs" onClick={() => { this.setState({ err: false }); this.props.onReset(); }}>Try again</button>
      </div>
    );
  }
}

export default function App() {
  const [view, setView] = useState<View>("home");
  const [params, setParams] = useState<Params>({});
  const [veil, setVeil] = useState(false);
  const [entered, setEntered] = useState(false);
  const [quality, setQualityState] = useState<Quality>(() => loadJSON<Quality>("uranophile.q", detectQuality()));
  const [muted, setMuted] = useState(() => loadJSON("uranophile.muted", false));
  const [found, setFound] = useState<string[]>(() => loadJSON("uranophile.found", []));
  const [portals, setPortals] = useState<string[]>(() => loadJSON("uranophile.portals", []));
  const [visited, setVisited] = useState<string[]>(() => loadJSON("uranophile.visited.v35", ["home"]));
  const [photo, setPhoto] = useState(false);
  const [relax, setRelax] = useState(false);
  const [toast, setToast] = useState<{ title: string; text?: string; k: number } | null>(null);
  const busy = useRef(false);
  const reduced = useMemo(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);

  const notify = useCallback((title: string, text?: string) => {
    setToast({ title, text, k: Date.now() });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4800);
    return () => clearTimeout(t);
  }, [toast]);

  const go = useCallback((v: View, p: Params = {}) => {
    if (busy.current) return;
    audio.sfx("click");
    busy.current = true;
    setVeil(true);
    setTimeout(() => {
      setView(v); setParams(p); setPhoto(false); setRelax(false);
      setVisited((old) => old.includes(v) ? old : [...old, v]);
      audio.stopIntro(900);
      audio.setScene(v);
      void audio.startAmbience(1100);
      setTimeout(() => { setVeil(false); busy.current = false; }, 250);
    }, 700);
  }, []);

  const discover = useCallback((id: string, title: string, text?: string) => {
    if (found.includes(id)) { notify(title, text); return false; }
    const n = [...found, id]; setFound(n); saveJSON("uranophile.found", n);
    audio.sfx("found"); notify("Discovery · " + title, text);
    return true;
  }, [found, notify]);

  const findPortal = useCallback((id: string, target: View, p?: Params) => {
    if (!portals.includes(id)) {
      const n = [...portals, id]; setPortals(n); saveJSON("uranophile.portals", n);
      notify("Secret Portal Found", `${n.length} of 7 portals discovered. Hold on…`);
    } else notify("Secret Portal", "Stepping through…");
    audio.sfx("wish");
    setTimeout(() => go(target, p), 900);
  }, [portals, notify, go]);

  const ctx: AppCtx = {
    view, params, go, quality,
    setQuality: (q) => { setQualityState(q); saveJSON("uranophile.q", q); },
    muted,
    toggleMute: () => { audio.setMuted(!muted); setMuted(!muted); saveJSON("uranophile.muted", !muted); },
    reduced, found, visited, discover, portals, findPortal, photo, setPhoto, notify, relax, setRelax,
  };

  useEffect(() => { audio.setMuted(muted); }, [muted]);
  useEffect(() => { saveJSON("uranophile.visited.v35", visited); }, [visited]);
  useEffect(() => {
    const restore = () => { setFound(loadJSON("uranophile.found", [])); setPortals(loadJSON("uranophile.portals", [])); setVisited(loadJSON("uranophile.visited.v35", ["home"])); };
    window.addEventListener("uranophile:restore-local-state", restore);
    return () => window.removeEventListener("uranophile:restore-local-state", restore);
  }, []);

  return (
    <AppContext.Provider value={ctx}>
      <div className="fixed inset-0 overflow-hidden bg-[#02030a] text-white">
        <Boundary key={view} onReset={() => setView("home")}><Suspense fallback={<Loader />}>
          {view === "home" && <Home entered={entered} onEnter={() => setEntered(true)} />}
          {view === "moon" && <MoonWorld />}
          {view === "beach" && <Beach />}
          {view === "galaxy" && <Galaxy />}
          {view === "dream" && <Dream />}
          {view === "arcade" && <Arcade />}
          {view === "wish" && <Wish />}
          {view === "constellation" && <Constellation />}
          {view === "daily" && <Daily />}
          {view === "universe" && <Universe />}
        </Suspense></Boundary>

        {!(view === "home" && !entered) && !photo && !relax && <Nav />}
        <PhotoMode />
        <AboutFeedback />
        <ExplorerCenter />

        <AnimatePresence>
          {toast && (
            <motion.div key={toast.k} initial={{ opacity: 0, y: -20, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }}
              className="glass pointer-events-none fixed left-1/2 top-20 z-[70] w-[min(92vw,420px)] -translate-x-1/2 rounded-2xl px-5 py-4 text-center">
              <div className="font-display text-xs tracking-[0.3em] text-[#ffd98a] uppercase">{toast.title}</div>
              {toast.text && <div className="mt-1 font-serif text-lg leading-snug text-white/85">{toast.text}</div>}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {veil && (
            <motion.div key="veil" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.65, ease: "easeInOut" }}
              className="pointer-events-auto fixed inset-0 z-[90] flex items-center justify-center"
              style={{ background: "radial-gradient(circle at 50% 50%, #1a0f3d 0%, #02030a 70%)" }}>
              <div className="warp-transition" aria-label="Travelling between worlds">
                <div className="warp-ring warp-ring-a" />
                <div className="warp-ring warp-ring-b" />
                <div className="warp-core" />
                <div className="mt-7 text-center">
                  <div className="font-display text-[10px] tracking-[0.48em] text-white/70 uppercase">Traversing the cosmos</div>
                  <div className="mt-2 font-serif text-lg italic text-white/45">A new world is waiting…</div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AppContext.Provider>
  );
}
