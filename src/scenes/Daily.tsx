import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { motion } from "framer-motion";
import * as THREE from "three";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { seededRng, useApp, useQ, type View } from "../lib/app";
import { audio } from "../lib/audio";
import { NebulaClouds, Planet, PlanetRings, SceneCanvas, ShootingStars, StarField, type PlanetStyle } from "../three/common";

const SA = ["Ael", "Ori", "Zen", "Lyr", "Cal", "Vel", "Nyx", "Ith", "Sol", "Eri", "Thal", "Mir", "Aur", "Kes"];
const SB = ["dara", "ion", "thea", "mora", "vyn", "esse", "alis", "oris", "una", "ixa", "elle", "ara"];
const KINDS = ["Ember-class Rocky World", "Cloudbanded Gas Giant", "Ocean Dreamer", "Veiled Ice World"];
const WEATHER = ["Soft meteor showers", "Violet auroras all day", "Gentle diamond rain", "Warm solar breezes", "Slow comet drizzle", "Silence, with a chance of starlight", "Rivers of glowing mist", "Singing aurora storms"];
const WHISPER = ["You are made of the same dust as the stars.", "Even the Moon takes its time to become full.", "Somewhere, a sunset is happening just for you.", "Rest is also a way of travelling.", "Look up — the universe is looking back.", "Small lights make the dark kind.", "Every wave is a tiny moon at work.", "Dream wider than the sky.", "The night is a garden; wishes are seeds.", "Slow down — the galaxy isn't going anywhere."];
const LUCKY = ["Lyra", "Cygnus", "Orion", "Cassiopeia", "Andromeda", "Pegasus", "Aquila", "Draco"];
const DEST: { v: View; label: string }[] = [{ v: "moon", label: "Moon World" }, { v: "beach", label: "Sunset Paradise" }, { v: "galaxy", label: "Galaxy Explorer" }, { v: "dream", label: "Dreamscape" }, { v: "arcade", label: "Cosmic Arcade" }];
const hex = (h: number, s: number, l: number) => "#" + new THREE.Color().setHSL(((h % 1) + 1) % 1, s, l).getHexString();

function generate(seed: number) {
  const r = seededRng(seed * 2654435761);
  const hue = r(), kind = Math.floor(r() * 4);
  const name = SA[Math.floor(r() * SA.length)] + SB[Math.floor(r() * SB.length)] + (r() < 0.4 ? " " + ["Prime", "II", "Minor", "Reach"][Math.floor(r() * 4)] : "");
  const style: PlanetStyle = kind === 0
    ? { type: 0, c: [hex(hue, 0.55, 0.38), hex(hue + 0.06, 0.6, 0.6), hex(hue - 0.05, 0.5, 0.2), "#fff"], scale: 2 + r() * 2, bands: 0, atmo: hex(hue, 0.8, 0.65), atmoStrength: 0.5 }
    : kind === 1
      ? { type: 1, c: [hex(hue, 0.6, 0.72), hex(hue + 0.08, 0.65, 0.5), hex(hue - 0.06, 0.5, 0.88), hex(hue + 0.4, 0.6, 0.35)], scale: 2, bands: 8 + Math.floor(r() * 12), atmo: hex(hue, 0.7, 0.75), atmoStrength: 0.6 }
      : kind === 2
        ? { type: 2, c: [hex(hue, 0.7, 0.42), hex(hue + 0.33, 0.5, 0.4), hex(hue + 0.12, 0.5, 0.62), "#fff"], scale: 1.8 + r(), bands: 0, atmo: hex(hue, 0.8, 0.7), atmoStrength: 1.1 }
        : { type: 3, c: [hex(hue, 0.55, 0.7), hex(hue + 0.05, 0.6, 0.55), hex(hue - 0.04, 0.4, 0.92), "#fff"], scale: 2, bands: 3 + Math.floor(r() * 6), atmo: hex(hue, 0.6, 0.85), atmoStrength: 0.9 };
  const dim = (c: string) => { const k = new THREE.Color(c), o = { h: 0, s: 0, l: 0 }; k.getHSL(o); k.setHSL(o.h, o.s, o.l * 0.72); return "#" + k.getHexString(); };
  style.c = style.c.map(dim) as PlanetStyle["c"]; style.atmoStrength *= 0.55;
  return {
    name, kind: KINDS[kind], style, hue, ring: r() < 0.5, moons: Math.floor(r() * 4), tilt: (r() - 0.5) * 0.8,
    weather: WEATHER[Math.floor(r() * WEATHER.length)], whisper: WHISPER[Math.floor(r() * WHISPER.length)], lucky: LUCKY[Math.floor(r() * LUCKY.length)],
    dest: DEST[Math.floor(r() * DEST.length)], day: 6 + Math.floor(r() * 40), temp: Math.floor(-120 + r() * 220),
    neb: [hex(hue + 0.5, 0.7, 0.5), hex(hue + 0.12, 0.7, 0.5), hex(hue + 0.75, 0.6, 0.45)], ringA: hex(hue, 0.4, 0.8), ringB: hex(hue + 0.1, 0.4, 0.4),
  };
}

function Moons({ n, hue }: { n: number; hue: number }) {
  const refs = useRef<THREE.Mesh[]>([]);
  useFrame(({ clock }) => { refs.current.forEach((m, i) => { if (m) { const t = clock.elapsedTime * (0.5 - i * 0.12) + i * 2; const d = 3.6 + i * 0.9; m.position.set(Math.cos(t) * d, Math.sin(t * 0.7) * 0.4, Math.sin(t) * d); } }); });
  return <>{Array.from({ length: n }).map((_, i) => <mesh key={i} ref={(m) => { if (m) refs.current[i] = m; }}><sphereGeometry args={[0.18 + i * 0.05, 20, 16]} /><meshStandardMaterial color={hex(hue + i * 0.1, 0.2, 0.7)} roughness={1} /></mesh>)}</>;
}

export default function Daily() {
  const { go, photo } = useApp();
  const q = useQ();
  const [offset, setOffset] = useState(0);
  const date = useMemo(() => { const d = new Date(); d.setDate(d.getDate() + offset); return d; }, [offset]);
  const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  const g = useMemo(() => generate(seed), [seed]);
  useEffect(() => { audio.setScene("daily"); }, []);
  useEffect(() => { if (offset !== 0) audio.bell(81, 0.8); }, [offset]);
  const nebula = useMemo(() => g.neb.map((c, i) => ({ pos: [[-14, 6, -24], [16, -5, -30], [0, 14, -36]][i] as [number, number, number], scale: [40, 46, 52][i], color: c, seed: 50 + i + (seed % 7), opacity: 0.5 })), [g, seed]);

  return (
    <div className="absolute inset-0">
      <SceneCanvas camera={{ position: [0, 1.2, 8.5], fov: 48 }}>
        <color attach="background" args={["#02030a"]} />
        <ambientLight intensity={0.1} /><pointLight position={[10, 4, 8]} intensity={300} color="#fff2e0" />
        <StarField count={q.stars} radius={400} />
        <NebulaClouds items={nebula} />
        <group key={seed} position={[1.6, 0, 0]}>
          <Planet style={g.style} radius={2.2} spin={0.08} tilt={g.tilt} lightDir={[1, 0.4, 0.8]} seg={q.seg}>
            {g.ring && <PlanetRings inner={3.0} outer={4.7} colorA={g.ringA} colorB={g.ringB} tilt={0.25} opacity={0.8} />}
            <Moons n={g.moons} hue={g.hue} />
          </Planet>
        </group>
        <ShootingStars rate={0.35} dist={50} />
        <OrbitControls enablePan={false} enableDamping minDistance={5} maxDistance={20} minPolarAngle={0.025} maxPolarAngle={Math.PI - 0.025} autoRotate autoRotateSpeed={0.35} target={[1.6, 0, 0]} />
      </SceneCanvas>

      {!photo && (
        <>
          <div className="pointer-events-none absolute left-4 top-20 z-10 sm:left-10 sm:top-28">
            <div className="font-display text-[11px] tracking-[0.5em] text-[#3fe0d0] uppercase">Daily Cosmic Surprise</div>
            <h1 className="mt-2 font-display text-3xl tracking-[0.1em] sm:text-5xl">{offset === 0 ? "TODAY'S" : offset < 0 ? "A PAST" : "A FUTURE"} <span className="text-gradient">WORLD</span></h1>
          </div>
          <motion.div key={seed} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8 }}
            className="glass thin-scroll absolute inset-x-2 bottom-16 z-10 max-h-[44vh] overflow-y-auto rounded-3xl p-5 sm:inset-x-auto sm:bottom-8 sm:left-10 sm:max-h-[60vh] sm:w-[380px]">
            <div className="text-[10px] tracking-[0.35em] text-white/50 uppercase">{date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</div>
            <h2 className="mt-1 font-display text-3xl tracking-[0.12em]" style={{ color: g.style.atmo }}>{g.name}</h2>
            <div className="font-serif text-lg italic text-white/70">{g.kind}</div>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {[["Day", `${g.day}h`], ["Moons", String(g.moons)], ["Surface", `${g.temp}°C`]].map(([k, v]) => <div key={k} className="rounded-xl border border-white/10 bg-white/5 px-2 py-2"><div className="text-[9px] tracking-[0.3em] text-white/40 uppercase">{k}</div><div className="font-display text-sm">{v}</div></div>)}
            </div>
            <div className="mt-4 space-y-2 font-serif text-[17px] leading-snug text-white/75">
              <p><span className="text-[#ffd98a]">✦ Cosmic weather:</span> {g.weather}</p>
              <p><span className="text-[#ffd98a]">✦ Lucky constellation:</span> {g.lucky}</p>
              <p className="italic text-white/90">“{g.whisper}”</p>
            </div>
            <button onClick={() => go(g.dest.v)} className="btn-glow mt-4 w-full rounded-full py-3 text-[10px]">Today's pick: {g.dest.label} →</button>
          </motion.div>
          <div className="safe-b absolute bottom-3 right-3 z-10 flex items-center gap-2 sm:bottom-8 sm:right-8">
            <button onClick={() => setOffset(offset - 1)} className="chip flex h-11 w-11 items-center justify-center rounded-full" aria-label="Previous day"><ChevronLeft size={18} /></button>
            <button onClick={() => setOffset(0)} className={`chip rounded-full px-4 py-3 text-[10px] tracking-[0.25em] uppercase ${offset === 0 ? "active" : ""}`}>Today</button>
            <button onClick={() => setOffset(offset + 1)} className="chip flex h-11 w-11 items-center justify-center rounded-full" aria-label="Next day"><ChevronRight size={18} /></button>
          </div>
        </>
      )}
    </div>
  );
}
