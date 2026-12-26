import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { AnimatePresence, motion } from "framer-motion";
import * as THREE from "three";
import { Sparkles } from "lucide-react";
import { hashStr, loadJSON, saveJSON, seededRng, useApp, useQ } from "../lib/app";
import { audio } from "../lib/audio";
import { glowTexture } from "../lib/textures";
import { Glow, LookControls, NebulaClouds, SceneCanvas, ShootingStars, StarField } from "../three/common";

interface WishRec { text: string; at: number }
const posFor = (text: string, i: number): [number, number, number] => {
  const r = seededRng(hashStr(text) + i * 7919);
  const az = (r() - 0.5) * 3.2, el = 0.18 + r() * 0.7;
  const d = 380;
  return [Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, -Math.cos(az) * Math.cos(el) * d];
};

function WishStar({ launch, target, onLand }: { launch: number; target: [number, number, number] | null; onLand: () => void }) {
  const head = useRef<THREE.Group>(null!);
  const trail = useRef<THREE.Points>(null!);
  const st = useRef({ on: false, t: 0, hist: [] as THREE.Vector3[], from: new THREE.Vector3(), to: new THREE.Vector3(), mid: new THREE.Vector3(), landed: false });
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(90 * 3), 3)); return g; }, []);
  const map = useMemo(() => glowTexture(0, "glow"), []);
  useEffect(() => {
    if (!launch || !target) return;
    const s = st.current; s.on = true; s.t = 0; s.hist = []; s.landed = false;
    s.from.set(-330, 60, -200); s.to.set(...target); s.mid.copy(s.from).lerp(s.to, 0.5).add(new THREE.Vector3(0, 140, -60));
  }, [launch]); // eslint-disable-line
  useFrame((_, dt) => {
    const s = st.current;
    head.current.visible = s.on;
    if (s.on) {
      s.t += dt / 5; const t = Math.min(1, s.t), e = 1 - Math.pow(1 - t, 1.6);
      const a = new THREE.Vector3().lerpVectors(s.from, s.mid, e), b = new THREE.Vector3().lerpVectors(s.mid, s.to, e);
      const p = a.lerp(b, e); head.current.position.copy(p);
      s.hist.unshift(p.clone()); s.hist.length = Math.min(90, s.hist.length);
      if (t >= 1 && !s.landed) { s.landed = true; setTimeout(() => { s.on = false; }, 600); onLand(); }
    }
    const arr = geo.attributes.position.array as Float32Array;
    for (let i = 0; i < 90; i++) { const h = s.hist[i] ?? s.hist[s.hist.length - 1]; if (h) { arr[i * 3] = h.x; arr[i * 3 + 1] = h.y; arr[i * 3 + 2] = h.z; } }
    geo.attributes.position.needsUpdate = true;
    trail.current.visible = s.on;
  });
  return (
    <>
      <group ref={head}><Glow color="#fff4c8" size={46} opacity={1} /><Glow color="#ffb0e8" size={110} opacity={0.5} /></group>
      <points ref={trail} geometry={geo} frustumCulled={false}><pointsMaterial map={map} color="#ffe3a8" size={16} sizeAttenuation={false} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} /></points>
    </>
  );
}

function Landscape() {
  const hills = useMemo(() => {
    const rnd = seededRng(5); const pos: number[] = [], idx: number[] = []; const N = 200;
    const ph = [rnd() * 6, rnd() * 6, rnd() * 6];
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2; const h = 8 + Math.sin(a * 3 + ph[0]) * 6 + Math.sin(a * 7 + ph[1]) * 3 + Math.sin(a * 17 + ph[2]) * 1.2; const x = Math.cos(a) * 260, z = Math.sin(a) * 260; pos.push(x, h, z, x, -10, z); if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
  }, []);
  const u = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame(({ clock }) => { u.uTime.value = clock.elapsedTime; });
  return (
    <>
      <mesh geometry={hills}><meshBasicMaterial color="#05030e" side={THREE.DoubleSide} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]}><circleGeometry args={[300, 48]} /><meshBasicMaterial color="#04030a" /></mesh>
      <mesh position={[0, 0, -250]}>
        <planeGeometry args={[900, 160]} />
        <shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} uniforms={u}
          vertexShader={`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`}
          fragmentShader={`varying vec2 vUv; uniform float uTime; void main(){ float h=pow(1.-vUv.y,3.); vec3 c=mix(vec3(.5,.2,.9),vec3(.1,.7,.8),vUv.x); gl_FragColor=vec4(c*h*.55*(.85+.15*sin(uTime*.4+vUv.x*6.)),h*.5); }`} />
      </mesh>
    </>
  );
}

export default function Wish() {
  const { photo, notify, reduced } = useApp();
  const q = useQ();
  const [wishes, setWishes] = useState<WishRec[]>(() => loadJSON("uranophile.wishes", []));
  const [text, setText] = useState("");
  const [launch, setLaunch] = useState(0);
  const [target, setTarget] = useState<[number, number, number] | null>(null);
  const [phase, setPhase] = useState<"idle" | "flying" | "done">("idle");
  const [shown, setShown] = useState("");
  const pending = useRef<WishRec | null>(null);
  useEffect(() => { audio.setScene("wish"); }, []);

  const make = () => {
    const t = text.trim(); if (!t || phase === "flying") return;
    const rec = { text: t.slice(0, 80), at: Date.now() }; pending.current = rec; setShown(rec.text);
    setTarget(posFor(rec.text, wishes.length)); setLaunch((l) => l + 1); setPhase("flying"); setText(""); audio.sfx("wish");
  };
  const land = () => {
    const rec = pending.current; if (!rec) return;
    const n = [...wishes, rec].slice(-40); setWishes(n); saveJSON("uranophile.wishes", n); setPhase("done"); audio.bell(88, 1); audio.bell(81, 0.8);
    notify("Your wish joined the stars", "Look for it glowing in the sky.");
    pending.current = null;
  };

  return (
    <div className="absolute inset-0">
      <SceneCanvas camera={{ position: [0, 2, 0], fov: 62, far: 3000 }}>
        <color attach="background" args={["#02030a"]} />
        <StarField count={q.stars} radius={900} size={2.4} />
        <NebulaClouds items={[{ pos: [150, 160, -500], scale: 700, color: "#6b3cff", seed: 41, opacity: 0.4 }, { pos: [-250, 90, -520], scale: 600, color: "#ff5fb4", seed: 43, opacity: 0.28 }, { pos: [20, 260, -400], scale: 520, color: "#18b9c4", seed: 45, opacity: 0.25 }]} />
        <Landscape />
        <ShootingStars rate={reduced ? 0.1 : 0.25} dist={120} />
        {wishes.map((w, i) => {
          const p = posFor(w.text, i);
          return <group key={w.at} position={p}><Glow color="#ffe3a8" size={14} opacity={0.9} /><Html center distanceFactor={260} style={{ pointerEvents: "none" }}><div className="w-40 text-center font-serif text-[15px] italic whitespace-normal text-[#ffe9bd]/80">{w.text}</div></Html></group>;
        })}
        <WishStar launch={launch} target={target} onLand={land} />
        <LookControls pos={[0, 2, 0]} look={[0, 80, -300]} fov={62} down={1.5} up={1.5} />
      </SceneCanvas>

      {!photo && (
        <>
          <div className="pointer-events-none absolute left-4 top-20 z-10 max-w-sm sm:left-10 sm:top-28">
            <div className="font-display text-[11px] tracking-[0.5em] text-[#ffd98a] uppercase">Make it count</div>
            <h1 className="mt-2 font-display text-3xl tracking-[0.1em] sm:text-5xl">WISH UPON <span className="text-gradient">A STAR</span></h1>
            <p className="mt-3 font-serif text-lg leading-snug text-white/70">Whisper your wish. A shooting star will carry it across the sky — and leave it glowing among the constellations. {wishes.length > 0 && <span className="text-[#ffd98a]">{wishes.length} wish{wishes.length > 1 ? "es" : ""} shining above you.</span>}</p>
          </div>
          <AnimatePresence>
            {phase !== "idle" && (
              <motion.div key={phase} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-x-0 top-[38%] z-10 px-6 text-center">
                <div className="mx-auto max-w-xl font-serif text-3xl italic text-[#fff0cc] drop-shadow-[0_0_24px_rgba(255,200,120,.7)] sm:text-5xl">“{shown}”</div>
                <div className="mt-3 text-[11px] tracking-[0.4em] text-white/60 uppercase">{phase === "flying" ? "Traveling across the sky…" : "Carried to the stars ✦"}</div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="safe-b absolute inset-x-0 bottom-4 z-10 flex justify-center px-3 sm:bottom-10">
            <form onSubmit={(e) => { e.preventDefault(); make(); }} className="glass flex w-[min(94vw,560px)] items-center gap-2 rounded-full p-2 pl-6">
              <input value={text} maxLength={80} onChange={(e) => setText(e.target.value)} placeholder="Whisper your wish…" aria-label="Your wish"
                className="min-w-0 flex-1 bg-transparent font-serif text-xl text-white placeholder-white/35 outline-none" />
              <button type="submit" disabled={!text.trim() || phase === "flying"} className="btn-glow flex items-center gap-2 rounded-full px-5 py-3 text-[10px] disabled:opacity-40"><Sparkles size={14} /> Wish</button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
