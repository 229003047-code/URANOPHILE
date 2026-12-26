import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { OrbitControls } from "@react-three/drei";
import { ArrowLeft, Maximize2, Moon, Orbit, Pause, Play, Rocket, Star, Waypoints, Wind } from "lucide-react";
import { loadJSON, saveJSON, useApp, useQ } from "../lib/app";
import { NebulaClouds, SceneCanvas, StarField } from "../three/common";
import { audio } from "../lib/audio";
import type { Factory, GameApi, Input } from "../games/core";
import { starCollector } from "../games/starCollector";
import { moonLanding } from "../games/moonLanding";
import { galaxyRunner } from "../games/galaxyRunner";
import { meteorCatcher } from "../games/meteorCatcher";
import { constellationQuest } from "../games/constellationQuest";
import { gravityEscape } from "../games/gravityEscape";

interface GameDef { id: string; n: number; title: string; tag: string; desc: string; controls: string[]; color: string; grad: string; icon: any; factory: Factory; levels: number; touch?: boolean }
const GAMES: GameDef[] = [
  { id: "star", n: 1, title: "Star Collector", tag: "Gather the glow", desc: "Pilot a tiny ship through a drifting asteroid garden. Collect 40 stars before the rocks catch you — chain pickups for combos and grab golden stars to slow time.", controls: ["Move: mouse / touch-drag or WASD / arrows", "Avoid asteroids · 3 lives", "Combo window: 2.4s"], color: "#ffd98a", grad: "from-[#4a3412] via-[#2a1a40] to-[#0b0820]", icon: Star, factory: starCollector, levels: 1 },
  { id: "lander", n: 2, title: "Moon Landing", tag: "Gentle as moonlight", desc: "Fight the Moon's gravity and settle your lander on a glowing pad. Five landings, each with stronger gravity, rougher ground and smaller pads.", controls: ["← → or A D: rotate", "↑ / W / Space: thrust", "Land slow (V ≤ 44), upright, on a pad"], color: "#9fd4ff", grad: "from-[#16264a] via-[#1a1a3a] to-[#07070f]", icon: Moon, factory: moonLanding, levels: 5, touch: true },
  { id: "runner", n: 3, title: "Galaxy Runner", tag: "Thread the needle", desc: "Hurtle through a rushing asteroid field in first-person depth. Survive 2,600 metres to reach the Warp Gate. The faster you go, the denser it gets.", controls: ["Steer: mouse / touch-drag or WASD / arrows", "Blue rings repair your hull", "Hull: 3"], color: "#9d7bff", grad: "from-[#2a1068] via-[#150a38] to-[#04030c]", icon: Rocket, factory: galaxyRunner, levels: 1 },
  { id: "meteor", n: 4, title: "Meteor Catcher", tag: "Make a wish, catch a star", desc: "Hold out your crystal bowl and catch falling stars for 60 seconds. Sidestep the burning meteors. Score 500 to become a Stargazer.", controls: ["Move: mouse / touch-drag or ← →", "Orange meteors cost a life", "Pink hearts restore a life"], color: "#ff9ed2", grad: "from-[#4a1255] via-[#251046] to-[#0a0618]", icon: Wind, factory: meteorCatcher, levels: 1 },
  { id: "const", n: 5, title: "Constellation Quest", tag: "Join the dots of the sky", desc: "Tap the hidden stars in the right order to reveal five legendary constellations. Decoy stars lurk, hints fade as you progress, and three slips end the night.", controls: ["Tap / click stars in sequence", "Glowing ring = next star", "3 mistakes allowed · timed"], color: "#3fe0d0", grad: "from-[#0f3b48] via-[#161540] to-[#05050f]", icon: Waypoints, factory: constellationQuest, levels: 5 },
  { id: "gravity", n: 6, title: "Gravity Escape", tag: "Bend the cosmos", desc: "Sling your probe across six gravity puzzles — curve it around planets, slingshot past black holes and drop into the portal. The dotted preview shows gravity's pull.", controls: ["Drag back from the probe, release to launch", "6 shots per puzzle", "Red singularities swallow everything"], color: "#ff8a4c", grad: "from-[#4a1a12] via-[#2a1040] to-[#080414]", icon: Orbit, factory: gravityEscape, levels: 6 },
];

const W = 960, H = 600;
function Shell({ game, onExit, onWin }: { game: GameDef; onExit: () => void; onWin: (id: string, score: number) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"ready" | "playing" | "over" | "won">("ready");
  const [score, setScore] = useState(0);
  const [info, setInfo] = useState("");
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<{ title: string; lines: string[]; next?: boolean } | null>(null);
  const [level, setLevel] = useState(1);
  const [best, setBest] = useState<number>(() => loadJSON(`uranophile.best.${game.id}`, 0));
  const [newBest, setNewBest] = useState(false);
  const inst = useRef<{ destroy: () => void } | null>(null);
  const carry = useRef(0);
  const scoreRef = useRef(0);
  const statusRef = useRef(status); statusRef.current = status;
  const input = useRef<Input>({ left: false, right: false, up: false, down: false, action: false, px: W / 2, py: H / 2, pointerActive: false, pointerDown: false });
  const api = useRef<GameApi | null>(null);

  const destroy = () => { inst.current?.destroy(); inst.current = null; };
  useEffect(() => destroy, []);

  const start = useCallback((lvl: number, carryScore: number) => {
    destroy();
    const canvas = canvasRef.current!; const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr; canvas.height = H * dpr;
    scoreRef.current = carryScore; setScore(carryScore); setInfo(""); setPaused(false); setResult(null); setNewBest(false);
    const a: GameApi = {
      W, H, dpr, input: input.current, paused: false, handlers: {},
      setScore: (n) => { scoreRef.current = n; setScore(n); },
      setInfo: (s) => setInfo((p) => (p === s ? p : s)),
      end: (won, r) => {
        if (statusRef.current !== "playing") return;
        a.paused = true; statusRef.current = won ? "won" : "over"; setResult(r); setStatus(won ? "won" : "over");
        const sc = scoreRef.current;
        setBest((b) => { if (sc > b) { saveJSON(`uranophile.best.${game.id}`, sc); setNewBest(sc > 0); return sc; } return b; });
        if (won && !r.next) onWin(game.id, sc);
      },
      sfx: (k) => audio.sfx(k),
    };
    api.current = a; setLevel(lvl); setStatus("playing"); statusRef.current = "playing";
    inst.current = game.factory(canvas, a, { level: lvl, score: carryScore });
  }, [game, onWin]);

  // pointer + keyboard
  useEffect(() => {
    const c = canvasRef.current!;
    const map = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
    const down = (e: PointerEvent) => { const p = map(e); const i = input.current; i.px = p.x; i.py = p.y; i.pointerActive = true; i.pointerDown = true; try { c.setPointerCapture(e.pointerId); } catch { /* */ } api.current?.handlers.down?.(p.x, p.y); };
    const move = (e: PointerEvent) => { const p = map(e); const i = input.current; i.px = p.x; i.py = p.y; if (e.pointerType === "mouse") i.pointerActive = true; api.current?.handlers.move?.(p.x, p.y); };
    const up = (e: PointerEvent) => { const p = map(e); const i = input.current; i.pointerDown = false; if (e.pointerType !== "mouse") i.pointerActive = false; api.current?.handlers.up?.(p.x, p.y); };
    const leave = (e: PointerEvent) => { if (e.pointerType === "mouse") input.current.pointerActive = false; };
    c.addEventListener("pointerdown", down); c.addEventListener("pointermove", move); c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up); c.addEventListener("pointerleave", leave);
    const K: Record<string, keyof Input> = { ArrowLeft: "left", a: "left", A: "left", ArrowRight: "right", d: "right", D: "right", ArrowUp: "up", w: "up", W: "up", ArrowDown: "down", s: "down", S: "down", " ": "action" };
    const kd = (e: KeyboardEvent) => {
      if (e.key === "p" || e.key === "P" || e.key === "Escape") { if (statusRef.current === "playing") setPaused((p) => { if (api.current) api.current.paused = !p; return !p; }); return; }
      const k = K[e.key]; if (k) { (input.current[k] as boolean) = true; if (statusRef.current === "playing") e.preventDefault(); }
    };
    const ku = (e: KeyboardEvent) => { const k = K[e.key]; if (k) (input.current[k] as boolean) = false; };
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    return () => { c.removeEventListener("pointerdown", down); c.removeEventListener("pointermove", move); c.removeEventListener("pointerup", up); c.removeEventListener("pointercancel", up); c.removeEventListener("pointerleave", leave); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
  }, []);

  const hold = (k: keyof Input) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); (input.current[k] as boolean) = true; },
    onPointerUp: () => { (input.current[k] as boolean) = false; }, onPointerLeave: () => { (input.current[k] as boolean) = false; }, onPointerCancel: () => { (input.current[k] as boolean) = false; },
  });
  const togglePause = () => setPaused((p) => { if (api.current) api.current.paused = !p; return !p; });
  const retry = () => start(level, carry.current);
  const next = () => { carry.current = scoreRef.current; start(level + 1, carry.current); };
  const again = () => { carry.current = 0; start(1, 0); };
  const begin = () => { carry.current = 0; start(1, 0); };
  const fs = () => { const el = wrapRef.current; if (!el) return; if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.(); };

  return (
    <div className="mx-auto flex h-full w-full max-w-[1100px] flex-col px-3 pb-3 pt-[72px] sm:px-6 sm:pt-24">
      <div className="mb-2 flex items-center gap-2 sm:gap-4">
        <button onClick={() => { destroy(); onExit(); }} className="chip flex items-center gap-2 rounded-full px-3 py-2 text-[10px] tracking-[0.2em] uppercase"><ArrowLeft size={14} /> Arcade</button>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-sm tracking-[0.2em] uppercase sm:text-lg" style={{ color: game.color }}>{game.title}</div>
          <div className="truncate text-[11px] tracking-wider text-white/55">{status === "playing" ? info : game.tag}</div>
        </div>
        <div className="glass rounded-2xl px-4 py-1.5 text-right"><div className="text-[9px] tracking-[0.3em] text-white/45 uppercase">Score</div><div className="font-display text-lg leading-none">{score}</div></div>
        <div className="glass hidden rounded-2xl px-4 py-1.5 text-right sm:block"><div className="text-[9px] tracking-[0.3em] text-white/45 uppercase">Best</div><div className="font-display text-lg leading-none text-[#ffd98a]">{best}</div></div>
        {status === "playing" && <button onClick={togglePause} className="chip flex h-10 w-10 items-center justify-center rounded-full" aria-label={paused ? "Resume" : "Pause"}>{paused ? <Play size={16} /> : <Pause size={16} />}</button>}
        <button onClick={fs} className="chip hidden h-10 w-10 items-center justify-center rounded-full sm:flex" aria-label="Fullscreen"><Maximize2 size={15} /></button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center">
        <div ref={wrapRef} className="relative overflow-hidden rounded-2xl border border-white/15 bg-black shadow-[0_0_80px_-10px_var(--gc)]" style={{ ["--gc" as any]: game.color + "66", width: "min(100%, calc((100dvh - 210px) * 1.6))", aspectRatio: "16 / 10" }}>
          <canvas ref={canvasRef} className="block h-full w-full" style={{ touchAction: "none", cursor: status === "playing" ? "crosshair" : "default" }} />
          <AnimatePresence>
            {status === "ready" && (
              <motion.div key="ready" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className={`absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br ${game.grad} p-4 text-center sm:p-8`}>
                <game.icon size={34} style={{ color: game.color }} strokeWidth={1.3} />
                <h2 className="mt-2 font-display text-2xl tracking-[0.2em] uppercase sm:mt-4 sm:text-4xl">{game.title}</h2>
                <p className="mt-2 max-w-xl font-serif text-sm leading-snug text-white/75 sm:mt-4 sm:text-xl">{game.desc}</p>
                <ul className="mt-3 space-y-1 text-[11px] tracking-wider text-white/60 sm:mt-5 sm:text-sm">{game.controls.map((c) => <li key={c}>{c}</li>)}</ul>
                <button onClick={begin} className="btn-glow mt-4 rounded-full px-8 py-3 text-[11px] sm:mt-8 sm:px-12 sm:py-4 sm:text-xs">Start</button>
              </motion.div>
            )}
            {paused && status === "playing" && (
              <motion.div key="pause" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/60 backdrop-blur-sm">
                <div className="font-display text-3xl tracking-[0.3em] uppercase">Paused</div>
                <button onClick={togglePause} className="btn-glow rounded-full px-10 py-3 text-xs">Resume</button>
              </motion.div>
            )}
            {(status === "over" || status === "won") && result && (
              <motion.div key="end" initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 p-4 text-center backdrop-blur-md sm:p-8">
                <div className="text-[10px] tracking-[0.5em] uppercase sm:text-[11px]" style={{ color: status === "won" ? "#3fe0d0" : "#ff8a6a" }}>{status === "won" ? "Success" : "Game Over"}</div>
                <h2 className={`mt-2 font-display text-2xl tracking-[0.15em] uppercase sm:text-5xl ${status === "won" ? "text-gradient" : ""}`}>{result.title}</h2>
                <div className="mt-3 space-y-1 font-serif text-sm text-white/75 sm:mt-5 sm:text-xl">{result.lines.map((l) => <p key={l}>{l}</p>)}</div>
                <div className="mt-3 flex items-center gap-4 sm:mt-6"><div className="font-display text-2xl text-[#ffd98a] sm:text-4xl">{score}</div>{newBest && <span className="rounded-full bg-[#ffd98a]/20 px-3 py-1 text-[10px] tracking-[0.3em] text-[#ffd98a] uppercase">New best</span>}</div>
                <div className="mt-4 flex flex-wrap justify-center gap-2 sm:mt-8 sm:gap-3">
                  {status === "won" && result.next ? <button onClick={next} className="btn-glow rounded-full px-7 py-3 text-[11px]">Next level</button>
                    : status === "won" ? <button onClick={again} className="btn-glow rounded-full px-7 py-3 text-[11px]">Play again</button>
                      : <button onClick={retry} className="btn-glow rounded-full px-7 py-3 text-[11px]">{game.levels > 1 ? "Retry level" : "Try again"}</button>}
                  {status === "over" && game.levels > 1 && level > 1 && <button onClick={again} className="chip rounded-full px-5 py-3 text-[10px] tracking-[0.2em] uppercase">From level 1</button>}
                  <button onClick={() => { destroy(); onExit(); }} className="chip rounded-full px-5 py-3 text-[10px] tracking-[0.2em] uppercase">Menu</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {game.touch && status === "playing" && (
        <div className="mt-3 hidden gap-3 [@media(pointer:coarse)]:flex">
          <button {...hold("left")} className="glass h-16 flex-1 rounded-2xl text-lg select-none">⟲</button>
          <button {...hold("up")} className="glass h-16 flex-[1.5] rounded-2xl font-display text-xs tracking-[0.3em] uppercase select-none">Thrust</button>
          <button {...hold("right")} className="glass h-16 flex-1 rounded-2xl text-lg select-none">⟳</button>
        </div>
      )}
      <div className="mt-2 hidden text-center text-[10px] tracking-[0.3em] text-white/30 uppercase sm:block">P / Esc to pause</div>
    </div>
  );
}

export default function Arcade() {
  const { findPortal, params } = useApp();
  const root = useRef<HTMLDivElement>(null);
  const q = useQ();
  const [active, setActive] = useState<string | null>(params.game ?? null);
  const bests = useMemo(() => Object.fromEntries(GAMES.map((g) => [g.id, loadJSON<number>(`uranophile.best.${g.id}`, 0)])), [active]);
  const dayKey = new Date().toLocaleDateString("en-CA");
  const dailyIndex = [...dayKey].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % GAMES.length;
  const dailyChallenge = GAMES[dailyIndex];
  const [dailyDone, setDailyDone] = useState(() => loadJSON<boolean>(`uranophile.daily.${dayKey}`, false));
  const [xp, setXp] = useState(() => loadJSON<number>("uranophile.arcade.xp", 0));
  useEffect(() => { audio.setScene("arcade"); }, []);
  const handleWin = useCallback((id: string, _score: number) => {
    if (id === dailyChallenge.id && !dailyDone) {
      const nextXP = xp + 100;
      setXp(nextXP); saveJSON("uranophile.arcade.xp", nextXP);
      setDailyDone(true); saveJSON(`uranophile.daily.${dayKey}`, true);
    }
  }, [dailyChallenge.id, dailyDone, xp, dayKey]);
  const rank = xp >= 1000 ? "Nebula Navigator" : xp >= 500 ? "Star Voyager" : xp >= 200 ? "Cosmic Scout" : "Stardust Rookie";
  const game = GAMES.find((g) => g.id === active);

  return (
    <div ref={root} className="absolute inset-0 overflow-y-auto thin-scroll" style={{ background: "radial-gradient(ellipse at 20% 0%, #2a1060 0%, transparent 55%), radial-gradient(ellipse at 90% 100%, #0b3a4a 0%, transparent 50%), #04050f" }}>
      <SceneCanvas camera={{ position: [0, 0, 24], fov: 58, far: 3000 }}>
        <color attach="background" args={["#04050f"]} />
        <StarField count={Math.min(6500, q.stars)} radius={1300} size={2.1} />
        <NebulaClouds items={[{ pos: [-260, 120, -620], scale: 720, color: "#6439b8", seed: 91, opacity: 0.42 }, { pos: [320, -100, -700], scale: 820, color: "#167f8b", seed: 93, opacity: 0.3 }]} />
        <OrbitControls domElement={root.current ?? undefined} enabled={!game} enablePan={false} enableZoom={false} enableDamping minPolarAngle={0.025} maxPolarAngle={Math.PI - 0.025} rotateSpeed={0.42} />
      </SceneCanvas>
      {game ? <div className="relative h-full"><Shell key={game.id} game={game} onExit={() => setActive(null)} onWin={handleWin} /></div> : (
        <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-28 sm:px-10 sm:pt-36">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1 }}>
            <div className="font-display text-[11px] tracking-[0.5em] text-[#3fe0d0] uppercase">Six games · zero gravity</div>
            <h1 className="mt-3 font-display text-4xl tracking-[0.12em] sm:text-6xl">COSMIC <span className="text-gradient">ARCADE</span></h1>
            <p className="mt-4 max-w-xl font-serif text-xl leading-snug text-white/70">Short, glowing little games for restless pilots. Every score is remembered by the stars.</p>
          </motion.div>
          <div className="mt-8 grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
            <div className="glass relative overflow-hidden rounded-3xl p-5 sm:p-6">
              <div className="absolute -right-8 -top-10 h-40 w-40 rounded-full bg-[#ffd98a]/15 blur-3xl" />
              <div className="relative flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[10px] tracking-[0.35em] text-[#ffd98a] uppercase">Daily cosmic mission</div>
                  <h2 className="mt-2 font-display text-xl tracking-[0.12em] sm:text-2xl">{dailyChallenge.title}</h2>
                  <p className="mt-1 max-w-xl font-serif text-lg text-white/65">Complete today's featured game to earn 100 stardust points.</p>
                  <button onClick={() => setActive(dailyChallenge.id)} className="btn-glow mt-4 rounded-full px-6 py-2.5 text-[10px] tracking-[0.2em] uppercase">{dailyDone ? "Replay today's mission" : "Start today's mission"}</button>
                </div>
                <div className="rounded-2xl border border-[#ffd98a]/20 bg-[#ffd98a]/10 px-4 py-3 text-right">
                  <div className="text-[9px] tracking-[0.3em] text-white/50 uppercase">Reward</div>
                  <div className="font-display text-2xl text-[#ffd98a]">+100</div>
                  <div className="text-[9px] tracking-[0.2em] text-white/45 uppercase">Stardust</div>
                  {dailyDone && <div className="mt-1 text-[9px] tracking-[0.2em] text-[#78e5c9] uppercase">Completed ✓</div>}
                </div>
              </div>
            </div>
            <div className="glass flex flex-col justify-between rounded-3xl p-5 sm:p-6">
              <div className="text-[10px] tracking-[0.35em] text-[#8fc7ff] uppercase">Pilot profile</div>
              <div className="mt-2 font-display text-2xl tracking-[0.12em]">{rank}</div>
              <div className="mt-1 font-serif text-lg text-white/60">Your arcade journey, saved on this device.</div>
              <div className="mt-4 flex items-end justify-between"><div><div className="text-[9px] tracking-[0.25em] text-white/45 uppercase">Stardust points</div><div className="font-display text-3xl text-[#ffd98a]">{xp}</div></div><div className="text-right"><div className="text-[9px] tracking-[0.25em] text-white/45 uppercase">Best scores</div><div className="font-display text-2xl">{Object.values(bests).filter((v) => v > 0).length}/6</div></div></div>
            </div>
          </div>
          <div className="mt-10 mb-4 flex items-center justify-between gap-3"><div className="font-display text-xs tracking-[0.3em] text-white/55 uppercase">Choose your next adventure</div><div className="text-[9px] tracking-[0.2em] text-white/35 uppercase">Personal bests saved locally</div></div>
          <div className="mt-3 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {GAMES.map((g, i) => (
              <motion.button key={g.id} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.08, duration: 0.7 }}
                onClick={() => { audio.sfx("click"); setActive(g.id); }} className={`glass group relative h-72 overflow-hidden rounded-3xl p-6 text-left transition duration-500 hover:-translate-y-2`} style={{ boxShadow: `0 20px 60px -25px ${g.color}88` }}>
                <div className={`absolute inset-0 bg-gradient-to-br ${g.grad} opacity-90`} />
                <div className="absolute -right-8 -top-8 h-40 w-40 rounded-full opacity-40 blur-3xl transition duration-700 group-hover:scale-150 group-hover:opacity-70" style={{ background: g.color }} />
                <div className="relative flex items-start justify-between">
                  <g.icon size={30} strokeWidth={1.2} style={{ color: g.color }} />
                  <span className="font-display text-3xl text-white/15">0{g.n}</span>
                </div>
                <div className="absolute inset-x-6 bottom-6">
                  <div className="text-[10px] tracking-[0.35em] uppercase" style={{ color: g.color }}>{g.tag}</div>
                  <div className="mt-1 font-display text-xl tracking-[0.15em] uppercase">{g.title}</div>
                  <div className="mt-2 line-clamp-3 font-serif text-[17px] leading-snug text-white/75">{g.desc}</div>
                  <div className="mt-3 flex items-center justify-between text-[10px] tracking-[0.3em] uppercase"><span className="text-white/70 group-hover:text-white">Play →</span><span className="text-[#ffd98a]">Best {bests[g.id] ?? 0}</span></div>
                </div>
              </motion.button>
            ))}
          </div>
          <button onClick={() => findPortal("arcade-portal", "wish")} className="absolute bottom-6 right-8 text-lg text-white/10 transition hover:scale-150 hover:text-[#ffd98a]" aria-label="Secret portal" title="">✦</button>
        </div>
      )}
    </div>
  );
}
