import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { OrbitControls } from "@react-three/drei";
import { Download, Eraser, Save, Undo2, Trash2 } from "lucide-react";
import { loadJSON, saveJSON, seededRng, useApp, useQ } from "../lib/app";
import { NebulaClouds, SceneCanvas, StarField } from "../three/common";
import { audio } from "../lib/audio";

interface Saved { name: string; edges: [number, number][]; at: number }
const N = 96;
const STARS = (() => { const r = seededRng(2718); const a: { x: number; y: number; s: number; p: number }[] = []; for (let i = 0; i < N; i++) { let x = 0, y = 0; for (let t = 0; t < 30; t++) { x = 0.04 + r() * 0.92; y = 0.1 + r() * 0.75; if (a.every((q) => Math.hypot((q.x - x) * 1.6, q.y - y) > 0.07)) break; } a.push({ x, y, s: 1.5 + r() * 2.8, p: r() * 6 }); } return a; })();
const NAMES_A = ["Silver", "Quiet", "Wandering", "Midnight", "Gentle", "Lantern", "Velvet", "Hidden"]; const NAMES_B = ["Fox", "Harp", "Moth", "Lighthouse", "Whale", "Crown", "Door", "Dancer"];

export default function Constellation() {
  const { notify } = useApp();
  const q = useQ();
  const root = useRef<HTMLDivElement>(null);
  const cvs = useRef<HTMLCanvasElement>(null);
  const [edges, setEdges] = useState<[number, number][]>([]);
  const [name, setName] = useState("");
  const [saved, setSaved] = useState<Saved[]>(() => loadJSON("uranophile.constellations", []));
  const edgesRef = useRef(edges); edgesRef.current = edges;
  const st = useRef({ from: -1 as number, mouse: { x: 0, y: 0 }, drag: false, hover: -1, sparkle: 0, w: 0, h: 0, par: { x: 0, y: 0 } });
  useEffect(() => { audio.setScene("constellation"); }, []);

  const connected = new Set(edges.flat());
  const connectedRef = useRef(connected); connectedRef.current = connected;

  const nearest = (x: number, y: number) => {
    const { w, h } = st.current; let best = -1, bd = 30;
    STARS.forEach((s, i) => { const d = Math.hypot(s.x * w - x, s.y * h - y); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  const addEdge = useCallback((a: number, b: number) => {
    if (a === b) return;
    const e = edgesRef.current; if (e.some(([p, q]) => (p === a && q === b) || (p === b && q === a))) return;
    setEdges([...e, [a, b]]); audio.bell(72 + ((a * 7 + b * 3) % 5) * 2, 0.7);
  }, []);

  useEffect(() => {
    const c = cvs.current!; const ctx = c.getContext("2d")!; let raf = 0;
    const bgDust = Array.from({ length: 220 }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), p: Math.random() * 6 }));
    const resize = () => { const dpr = Math.min(2, window.devicePixelRatio || 1); const r = c.getBoundingClientRect(); c.width = r.width * dpr; c.height = r.height * dpr; st.current.w = r.width; st.current.h = r.height; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize(); window.addEventListener("resize", resize);
    const pos = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const down = (e: PointerEvent) => { const p = pos(e); const s = st.current; s.mouse = p; const i = nearest(p.x, p.y); c.setPointerCapture(e.pointerId); if (i >= 0) { e.stopPropagation(); if (s.from >= 0 && s.from !== i && !s.drag) { addEdge(s.from, i); s.from = i; } else { s.from = i; } s.drag = true; audio.sfx("click"); } else { s.from = -1; s.drag = false; } };
    const move = (e: PointerEvent) => { const p = pos(e); const s = st.current; s.mouse = p; s.hover = nearest(p.x, p.y); s.par = { x: (p.x / s.w - 0.5), y: (p.y / s.h - 0.5) }; };
    const up = (e: PointerEvent) => { const p = pos(e); const s = st.current; if (s.drag && s.from >= 0) { const i = nearest(p.x, p.y); if (i >= 0 && i !== s.from) { addEdge(s.from, i); s.from = i; } } s.drag = false; };
    c.addEventListener("pointerdown", down); c.addEventListener("pointermove", move); c.addEventListener("pointerup", up);
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      const s = st.current; const { w, h } = s; const T = t / 1000;
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "rgba(5,7,34,.52)"); g.addColorStop(0.6, "rgba(22,12,54,.46)"); g.addColorStop(1, "rgba(5,3,13,.58)"); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const ng = ctx.createRadialGradient(w * 0.7, h * 0.3, 0, w * 0.7, h * 0.3, w * 0.5); ng.addColorStop(0, "rgba(120,70,230,.22)"); ng.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = ng; ctx.fillRect(0, 0, w, h);
      const ng2 = ctx.createRadialGradient(w * 0.2, h * 0.7, 0, w * 0.2, h * 0.7, w * 0.4); ng2.addColorStop(0, "rgba(30,180,190,.14)"); ng2.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = ng2; ctx.fillRect(0, 0, w, h);
      for (const d of bgDust) { ctx.globalAlpha = 0.2 + 0.5 * Math.abs(Math.sin(T * d.z + d.p)); ctx.fillStyle = "#fff"; ctx.fillRect(d.x * w + s.par.x * -12 * d.z, d.y * h + s.par.y * -8 * d.z, d.z * 1.6 + 0.4, d.z * 1.6 + 0.4); }
      ctx.globalAlpha = 1;
      const ox = s.par.x * -10, oy = s.par.y * -6;
      const E = edgesRef.current;
      ctx.lineCap = "round";
      E.forEach(([a, b], k) => {
        const A = STARS[a], B = STARS[b]; const pulse = 0.5 + 0.5 * Math.sin(T * 2 + k);
        ctx.strokeStyle = `rgba(130,190,255,${0.18 + pulse * 0.12})`; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(A.x * w + ox, A.y * h + oy); ctx.lineTo(B.x * w + ox, B.y * h + oy); ctx.stroke();
        ctx.strokeStyle = "#d4ecff"; ctx.lineWidth = 1.8; ctx.stroke();
      });
      if (s.drag && s.from >= 0) { const A = STARS[s.from]; ctx.setLineDash([4, 8]); ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(A.x * w + ox, A.y * h + oy); ctx.lineTo(s.mouse.x, s.mouse.y); ctx.stroke(); ctx.setLineDash([]); }
      STARS.forEach((q, i) => {
        const lit = connectedRef.current.has(i), x = q.x * w + ox, y = q.y * h + oy, tw = 0.7 + 0.3 * Math.sin(T * 2 + q.p);
        const r = q.s * (lit ? 1.5 : 1) * (i === s.hover || i === s.from ? 1.6 : 1) * tw;
        const gr = ctx.createRadialGradient(x, y, 0, x, y, r * 7); gr.addColorStop(0, lit ? "rgba(160,215,255,.8)" : "rgba(255,240,210,.45)"); gr.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r * 7, 0, 6.3); ctx.fill();
        ctx.fillStyle = lit ? "#fff" : "#fff3dc"; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
        if (i === s.from) { ctx.strokeStyle = "rgba(255,217,138,.8)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 12 + Math.sin(T * 6) * 2, 0, 6.3); ctx.stroke(); }
      });
      if (s.sparkle > 0) { s.sparkle -= 0.016; E.forEach(([a]) => { const A = STARS[a]; for (let k = 0; k < 2; k++) { ctx.fillStyle = `rgba(255,236,190,${s.sparkle})`; ctx.fillRect(A.x * w + (Math.random() - 0.5) * 60, A.y * h + (Math.random() - 0.5) * 60, 2, 2); } }); }
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); c.removeEventListener("pointerdown", down); c.removeEventListener("pointermove", move); c.removeEventListener("pointerup", up); };
  }, [addEdge]);

  const save = () => {
    if (!edges.length) { notify("Connect a few stars first", "Drag from one star to another."); return; }
    const nm = name.trim() || `${NAMES_A[Math.floor(Math.random() * 8)]} ${NAMES_B[Math.floor(Math.random() * 8)]}`;
    const n = [{ name: nm, edges, at: Date.now() }, ...saved].slice(0, 12); setSaved(n); saveJSON("uranophile.constellations", n);
    st.current.sparkle = 1.5; audio.sfx("win"); notify(`“${nm}” joins the sky`, "Your constellation has been saved."); setName("");
  };
  const download = () => {
    const c = cvs.current!; const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = "my-constellation.png"; a.click();
  };

  return (
    <div ref={root} className="absolute inset-0">
      <SceneCanvas camera={{ position: [0, 0, 18], fov: 62, far: 2600 }}>
        <color attach="background" args={["#05030d"]} />
        <StarField count={Math.min(5200, q.stars)} radius={1000} size={2.1} />
        <NebulaClouds items={[{ pos: [-220, 80, -500], scale: 650, color: "#6537b4", seed: 111, opacity: 0.42 }, { pos: [240, -100, -580], scale: 720, color: "#1b7f91", seed: 113, opacity: 0.28 }]} />
        <OrbitControls domElement={root.current ?? undefined} enablePan={false} enableZoom={false} enableDamping minPolarAngle={0.025} maxPolarAngle={Math.PI - 0.025} rotateSpeed={0.42} />
      </SceneCanvas>
      <canvas ref={cvs} className="absolute inset-0 h-full w-full" style={{ touchAction: "none", cursor: "crosshair" }} />
      <div className="pointer-events-none absolute left-4 top-20 z-10 max-w-sm sm:left-10 sm:top-28">
        <div className="font-display text-[11px] tracking-[0.5em] text-[#9d7bff] uppercase">Draw with starlight</div>
        <h1 className="mt-2 font-display text-3xl tracking-[0.1em] sm:text-5xl">CONSTELLATION <span className="text-gradient">CREATOR</span></h1>
        <p className="mt-3 font-serif text-lg leading-snug text-white/70">Tap a star, then another — or drag between them. Build a shape and give it a name.</p>
      </div>

      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} className="glass safe-b absolute inset-x-2 bottom-2 z-10 rounded-3xl p-3 sm:inset-x-auto sm:bottom-8 sm:left-1/2 sm:w-[640px] sm:-translate-x-1/2 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={28} placeholder="Name your constellation…" aria-label="Constellation name" className="min-w-0 flex-1 rounded-full border border-white/15 bg-white/5 px-4 py-2.5 font-serif text-lg outline-none placeholder-white/35 focus:border-white/40" />
          <button onClick={save} className="btn-glow flex items-center gap-2 rounded-full px-5 py-3 text-[10px]"><Save size={14} /> Save</button>
          <button onClick={() => setEdges(edges.slice(0, -1))} className="chip flex h-11 w-11 items-center justify-center rounded-full" aria-label="Undo"><Undo2 size={16} /></button>
          <button onClick={() => { setEdges([]); st.current.from = -1; }} className="chip flex h-11 w-11 items-center justify-center rounded-full" aria-label="Clear"><Eraser size={16} /></button>
          <button onClick={download} className="chip flex h-11 w-11 items-center justify-center rounded-full" aria-label="Download image"><Download size={16} /></button>
        </div>
        {saved.length > 0 && (
          <div className="thin-scroll mt-3 flex gap-2 overflow-x-auto pb-1">
            {saved.map((s) => (
              <div key={s.at} className="group relative shrink-0">
                <button onClick={() => { setEdges(s.edges); audio.sfx("click"); }} className="chip flex w-[104px] flex-col items-center rounded-2xl p-2">
                  <svg viewBox="0 0 100 70" className="h-12 w-full">
                    {s.edges.map(([a, b], i) => <line key={i} x1={STARS[a].x * 100} y1={(STARS[a].y - 0.1) * 93} x2={STARS[b].x * 100} y2={(STARS[b].y - 0.1) * 93} stroke="#bfe6ff" strokeWidth="1.2" />)}
                    {[...new Set(s.edges.flat())].map((i) => <circle key={i} cx={STARS[i].x * 100} cy={(STARS[i].y - 0.1) * 93} r="2" fill="#fff" />)}
                  </svg>
                  <span className="mt-1 w-full truncate text-center font-serif text-sm text-white/80">{s.name}</span>
                </button>
                <button onClick={() => { const n = saved.filter((x) => x.at !== s.at); setSaved(n); saveJSON("uranophile.constellations", n); }} className="absolute -right-1 -top-1 hidden h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white/70 group-hover:flex" aria-label={`Delete ${s.name}`}><Trash2 size={10} /></button>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}
