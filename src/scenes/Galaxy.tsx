import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { AnimatePresence, motion } from "framer-motion";
import * as THREE from "three";
import { Compass, Eye, EyeOff, Orbit, Rocket } from "lucide-react";
import { seededRng, useApp, useQ } from "../lib/app";
import { audio } from "../lib/audio";
import { glowTexture, makeMoonMaps } from "../lib/textures";
import { Glow, NebulaClouds, Planet, PlanetRings, STYLES, SceneCanvas, SecretPortal, SpiralGalaxy, StarField } from "../three/common";

interface Body {
  id: string; name: string; style: keyof typeof STYLES; r: number; orbit: number; speed: number; spin: number; tilt: number;
  color: string; tag: string; facts: string[]; stats: [string, string][]; rings?: boolean; moons?: { d: number; s: number; sp: number; c: string }[];
}
const BODIES: Body[] = [
  { id: "sun", name: "The Sun", style: "sun", r: 6, orbit: 0, speed: 0, spin: 0.03, tilt: 0, color: "#ffb347", tag: "Our patient, burning heart.",
    facts: ["99.86% of all the mass in the solar system lives here.", "Sunlight takes 8 minutes 20 seconds to reach Earth.", "Its core fuses 600 million tonnes of hydrogen every second."],
    stats: [["Diameter", "1.39M km"], ["Surface", "5,500 °C"], ["Age", "4.6 Gyr"], ["Type", "G2V star"]] },
  { id: "mercury", name: "Mercury", style: "mercury", r: 0.9, orbit: 14, speed: 0.35, spin: 0.05, tilt: 0.03, color: "#b5aca0", tag: "Swift messenger, scarred and silent.",
    facts: ["A year here lasts only 88 Earth days.", "Temperatures swing from −180 °C to 430 °C.", "It has ice hiding in permanently shadowed craters."],
    stats: [["Diameter", "4,879 km"], ["Day", "59 days"], ["Year", "88 days"], ["Moons", "0"]] },
  { id: "venus", name: "Venus", style: "venus", r: 1.7, orbit: 20, speed: 0.26, spin: -0.02, tilt: 3.09, color: "#f0c98a", tag: "Veiled in golden, crushing clouds.",
    facts: ["It spins backwards — the Sun rises in the west.", "Its surface is hotter than Mercury's: 465 °C.", "A day on Venus is longer than its year."],
    stats: [["Diameter", "12,104 km"], ["Day", "243 days"], ["Year", "225 days"], ["Moons", "0"]] },
  { id: "earth", name: "Earth", style: "earth", r: 1.8, orbit: 28, speed: 0.2, spin: 0.15, tilt: 0.41, color: "#6bb6ff", tag: "The pale blue home of every dreamer.",
    facts: ["71% of its surface is liquid ocean.", "The only world known to hold life.", "Its Moon is slowly drifting away, 3.8 cm each year."],
    stats: [["Diameter", "12,742 km"], ["Day", "24 hours"], ["Year", "365.25 days"], ["Moons", "1"]], moons: [{ d: 3.6, s: 0.45, sp: 0.9, c: "#bdbdc4" }] },
  { id: "mars", name: "Mars", style: "mars", r: 1.2, orbit: 36, speed: 0.16, spin: 0.14, tilt: 0.44, color: "#e0925a", tag: "The rust-red frontier.",
    facts: ["Olympus Mons is nearly three times taller than Everest.", "Sunsets on Mars glow blue.", "Evidence shows rivers once ran across its surface."],
    stats: [["Diameter", "6,779 km"], ["Day", "24h 37m"], ["Year", "687 days"], ["Moons", "2"]], moons: [{ d: 2.2, s: 0.16, sp: 2.2, c: "#8a7a6a" }, { d: 3.2, s: 0.12, sp: 1.4, c: "#7a6a5a" }] },
  { id: "jupiter", name: "Jupiter", style: "jupiter", r: 5.2, orbit: 58, speed: 0.09, spin: 0.35, tilt: 0.05, color: "#e5c9a1", tag: "King of storms, keeper of 95 moons.",
    facts: ["The Great Red Spot is a storm wider than Earth.", "It could swallow 1,300 Earths.", "A day lasts under 10 hours — the fastest spin of any planet."],
    stats: [["Diameter", "139,820 km"], ["Day", "9h 56m"], ["Year", "11.9 years"], ["Moons", "95"]], moons: [{ d: 8, s: 0.45, sp: 1.2, c: "#e8d48a" }, { d: 10, s: 0.4, sp: 0.8, c: "#c9b8a0" }, { d: 12.5, s: 0.55, sp: 0.55, c: "#a99a8a" }] },
  { id: "saturn", name: "Saturn", style: "saturn", r: 4.4, orbit: 84, speed: 0.065, spin: 0.3, tilt: 0.47, color: "#efdcab", tag: "Lord of the luminous rings.",
    facts: ["Its rings are mostly ice, 10 metres thick in places.", "Saturn is less dense than water — it would float.", "Winds at the equator reach 1,800 km/h."],
    stats: [["Diameter", "116,460 km"], ["Day", "10h 33m"], ["Year", "29.4 years"], ["Moons", "146"]], rings: true, moons: [{ d: 12.5, s: 0.5, sp: 0.5, c: "#d8b27a" }] },
  { id: "uranus", name: "Uranus", style: "uranus", r: 2.9, orbit: 108, speed: 0.045, spin: -0.2, tilt: 1.7, color: "#8fe3ea", tag: "The sideways dreamer — our namesake.",
    facts: ["It rolls around the Sun tilted on its side.", "Its pale cyan colour comes from methane.", "Uranus has 13 faint rings and 28 known moons."],
    stats: [["Diameter", "50,724 km"], ["Day", "17h 14m"], ["Year", "84 years"], ["Moons", "28"]], rings: true },
  { id: "neptune", name: "Neptune", style: "neptune", r: 2.8, orbit: 130, speed: 0.035, spin: 0.22, tilt: 0.5, color: "#5f8cff", tag: "Deep blue winds at the edge of the Sun.",
    facts: ["Supersonic winds blow at over 2,000 km/h.", "It was found by mathematics before telescopes.", "One Neptunian year equals 165 Earth years."],
    stats: [["Diameter", "49,244 km"], ["Day", "16h 6m"], ["Year", "165 years"], ["Moons", "16"]], moons: [{ d: 5, s: 0.35, sp: 0.7, c: "#c9d4e8" }] },
];

const CONSTS = [
  { name: "Orion", az: 0.2, el: 0.35, s: 380, pts: [[-0.3, 0.8], [0.3, 0.75], [-0.15, 0], [0, 0.02], [0.15, 0], [-0.3, -0.75], [0.35, -0.7], [0, 0.95]], e: [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [0, 7], [1, 7]] },
  { name: "Cassiopeia", az: 2.0, el: 0.55, s: 330, pts: [[-0.8, 0.2], [-0.4, -0.3], [0, 0.1], [0.4, -0.35], [0.8, 0.15]], e: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { name: "Ursa Major", az: -1.6, el: 0.45, s: 380, pts: [[-0.9, 0.4], [-0.6, 0.25], [-0.3, 0.15], [-0.05, 0], [0.05, -0.45], [0.55, -0.4], [0.6, 0.05]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
  { name: "Cygnus", az: 3.6, el: 0.3, s: 360, pts: [[0, 0.9], [0, 0.3], [0, -0.9], [-0.6, 0.2], [0.6, 0.2]], e: [[0, 1], [1, 2], [3, 1], [1, 4]] },
];

function Constellations({ show }: { show: boolean }) {
  const groups = useRef<(THREE.LineSegments | null)[]>([]);
  const data = useMemo(() => CONSTS.map((c) => {
    const cdir = new THREE.Vector3(Math.cos(c.el) * Math.sin(c.az), Math.sin(c.el), -Math.cos(c.el) * Math.cos(c.az));
    const right = new THREE.Vector3().crossVectors(cdir, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, cdir).normalize();
    const P = c.pts.map(([x, y]) => cdir.clone().multiplyScalar(1900).addScaledVector(right, x * c.s).addScaledVector(up, y * c.s));
    const arr: number[] = []; c.e.forEach(([a, b]) => arr.push(P[a].x, P[a].y, P[a].z, P[b].x, P[b].y, P[b].z));
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(arr, 3));
    const sp = new Float32Array(P.length * 3); P.forEach((p, i) => sp.set([p.x, p.y, p.z], i * 3));
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    return { g, sg, label: P[0].clone().lerp(P[P.length - 1], 0.5), name: c.name, n: c.e.length * 2 };
  }), []);
  const map = useMemo(() => glowTexture(0, "glow"), []);
  useFrame(({ clock }) => {
    data.forEach((d, i) => {
      const l = groups.current[i]; if (!l) return;
      const p = (((clock.elapsedTime * 0.12 + i * 0.37) % 1.6)); const k = Math.min(1, p);
      d.g.setDrawRange(0, Math.floor(k * d.n / 2) * 2);
      (l.material as THREE.LineBasicMaterial).opacity = p > 1.3 ? (1.6 - p) / 0.3 * 0.7 : 0.7;
    });
  });
  if (!show) return null;
  return <>{data.map((d, i) => (
    <group key={i}>
      <lineSegments ref={(l) => { groups.current[i] = l; }} geometry={d.g} frustumCulled={false}><lineBasicMaterial color="#9fc4ff" transparent opacity={0.7} depthWrite={false} blending={THREE.AdditiveBlending} /></lineSegments>
      <points geometry={d.sg} frustumCulled={false}><pointsMaterial map={map} color="#dfeaff" size={24} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} /></points>
      <Html position={d.label} center style={{ pointerEvents: "none" }}><span className="font-serif text-sm italic tracking-widest whitespace-nowrap text-[#9fc4ff]/60">{d.name}</span></Html>
    </group>))}</>;
}

function Cluster({ pos, color, n = 400, r = 22 }: { pos: [number, number, number]; color: string; n?: number; r?: number }) {
  const geo = useMemo(() => {
    const rnd = seededRng(Math.floor(pos[0] + 999)); const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const d = Math.pow(rnd(), 1.7) * r, u = rnd() * 2 - 1, t = rnd() * 6.283, s = Math.sqrt(1 - u * u); a.set([s * Math.cos(t) * d, u * d, s * Math.sin(t) * d], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(a, 3)); return g;
  }, [pos, n, r]);
  const map = useMemo(() => glowTexture(0, "glow"), []);
  return (
    <group position={pos}>
      <points geometry={geo}><pointsMaterial map={map} color={color} size={2.6} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} /></points>
      <Glow color={color} size={r * 3.2} opacity={0.45} />
    </group>
  );
}

function Hidden({ id, title, text, pos, color = "#9fd4ff", size = 5, children }: { id: string; title: string; text: string; pos: [number, number, number]; color?: string; size?: number; children?: React.ReactNode }) {
  const { discover, found } = useApp();
  const g = useRef<THREE.Group>(null!);
  const isFound = found.includes(id);
  useFrame(({ clock }) => { g.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 2.2 + pos[0]) * 0.2); });
  return (
    <group position={pos}>
      <group ref={g}><Glow color={isFound ? "#ffd98a" : color} size={size} opacity={isFound ? 0.9 : 0.6} /></group>
      {children}
      <mesh onClick={(e) => { e.stopPropagation(); if (e.delta < 5) discover(id, title, text); }}
        onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
        <sphereGeometry args={[size * 0.5, 8, 8]} /><meshBasicMaterial visible={false} />
      </mesh>
    </group>
  );
}

function Comet({ ts }: { ts: React.MutableRefObject<number> }) {
  const g = useRef<THREE.Group>(null!); const a = useRef(0);
  const { discover, found } = useApp();
  const trail = useMemo(() => { const arr = new Float32Array(60 * 3); const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(arr, 3)); return geo; }, []);
  const map = useMemo(() => glowTexture(0, "glow"), []);
  const hist = useRef<THREE.Vector3[]>([]);
  useFrame((_, dt) => {
    a.current += dt * 0.06 * Math.max(0.2, ts.current);
    const t = a.current; const x = Math.cos(t) * 160, z = Math.sin(t) * 70 - 30, y = Math.sin(t) * 40;
    g.current.position.set(x, y, z);
    hist.current.unshift(new THREE.Vector3(x, y, z)); hist.current.length = Math.min(hist.current.length, 60);
    const arr = trail.attributes.position.array as Float32Array;
    hist.current.forEach((v, i) => { arr[i * 3] = v.x - x; arr[i * 3 + 1] = v.y - y; arr[i * 3 + 2] = v.z - z; });
    for (let i = hist.current.length; i < 60; i++) { arr[i * 3] = arr[i * 3 + 1] = arr[i * 3 + 2] = 0; }
    trail.attributes.position.needsUpdate = true;
  });
  return (
    <group ref={g}>
      <Glow color="#bfe6ff" size={5} opacity={found.includes("galaxy-comet") ? 1 : 0.85} />
      <points geometry={trail}><pointsMaterial map={map} color="#8fd0ff" size={2.2} sizeAttenuation transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} /></points>
      <mesh onClick={(e) => { e.stopPropagation(); if (e.delta < 5) discover("galaxy-comet", "Comet Aurelia", "A wandering ice-wanderer on a 4,000-year orbit. You caught her at perihelion."); }}
        onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
        <sphereGeometry args={[3, 8, 8]} /><meshBasicMaterial visible={false} />
      </mesh>
    </group>
  );
}

function Belt({ ts }: { ts: React.MutableRefObject<number> }) {
  const ref = useRef<THREE.Points>(null!);
  const geo = useMemo(() => {
    const rnd = seededRng(5); const n = 2200; const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const r = 44 + rnd() * 9, t = rnd() * 6.283; a.set([Math.cos(t) * r, (rnd() - 0.5) * 1.8, Math.sin(t) * r], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(a, 3)); return g;
  }, []);
  useFrame((_, dt) => { ref.current.rotation.y += dt * 0.02 * ts.current; });
  return <points ref={ref} geometry={geo}><pointsMaterial color="#b8aa98" size={0.35} sizeAttenuation transparent opacity={0.8} depthWrite={false} /></points>;
}

function BodyNode({ b, ts, posMap, onPick, showOrbit, showLabel, selected }: {
  b: Body; ts: React.MutableRefObject<number>; posMap: React.MutableRefObject<Record<string, THREE.Group>>; onPick: (id: string) => void; showOrbit: boolean; showLabel: boolean; selected: boolean;
}) {
  const g = useRef<THREE.Group>(null!);
  const ang = useRef(useMemo(() => seededRng(b.name.length * 97 + b.orbit)() * 6.28, [b]));
  const moonRefs = useRef<THREE.Mesh[]>([]);
  const moonMaps = useMemo(() => makeMoonMaps(256), []);
  const q = useQ();
  const orbitGeo = useMemo(() => { const pts: number[] = []; for (let i = 0; i < 160; i++) { const t = (i / 160) * 6.2832; pts.push(Math.cos(t) * b.orbit, 0, Math.sin(t) * b.orbit); } const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); return gg; }, [b.orbit]);
  const sunPos = useMemo(() => new THREE.Vector3(0, 0, 0), []);
  useFrame(({ clock }, dt) => {
    ang.current += dt * b.speed * ts.current;
    g.current.position.set(Math.cos(ang.current) * b.orbit, 0, Math.sin(ang.current) * b.orbit);
    posMap.current[b.id] = g.current;
    moonRefs.current.forEach((m, i) => { if (m && b.moons) { const mm = b.moons[i]; const t = clock.elapsedTime * mm.sp * Math.max(0.3, ts.current); m.position.set(Math.cos(t) * mm.d, Math.sin(t * 0.5) * 0.3, Math.sin(t) * mm.d); } });
  });
  return (
    <>
      {b.orbit > 0 && showOrbit && <lineLoop geometry={orbitGeo}><lineBasicMaterial color={selected ? "#ffffff" : b.color} transparent opacity={selected ? 0.35 : 0.13} depthWrite={false} /></lineLoop>}
      <group ref={g}>
        <Planet style={STYLES[b.style]} radius={b.r} spin={b.spin} tilt={b.tilt} sunAt={b.id === "sun" ? undefined : sunPos} seg={q.seg}>
          {b.rings && b.id === "saturn" && <PlanetRings inner={b.r * 1.35} outer={b.r * 2.4} tilt={0.0} />}
          {b.rings && b.id === "uranus" && <mesh rotation={[Math.PI / 2, 0, 0]}><ringGeometry args={[b.r * 1.6, b.r * 1.75, 64]} /><meshBasicMaterial color="#bfeeee" transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} /></mesh>}
        </Planet>
        {b.moons?.map((m, i) => (
          <mesh key={i} ref={(el) => { if (el) moonRefs.current[i] = el; }}><sphereGeometry args={[m.s, 16, 12]} /><meshStandardMaterial map={moonMaps.color} bumpMap={moonMaps.bump} bumpScale={0.055} color={m.c} roughness={1} /></mesh>
        ))}
        <mesh onClick={(e) => { e.stopPropagation(); if (e.delta < 5) onPick(b.id); }}
          onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
          <sphereGeometry args={[Math.max(b.r * 1.5, 2.4), 12, 8]} /><meshBasicMaterial visible={false} />
        </mesh>
        {showLabel && <Html position={[0, b.r + 1.6, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
          <span className="font-display text-[9px] tracking-[0.3em] whitespace-nowrap uppercase" style={{ color: selected ? "#fff" : "rgba(255,255,255,.55)" }}>{b.name.replace("The ", "")}</span>
        </Html>}
      </group>
    </>
  );
}

type Dest = string | "overview" | "deep";
function Director({ dest, posMap, onArrive, ctlRef }: { dest: Dest; posMap: React.MutableRefObject<Record<string, THREE.Group>>; onArrive: () => void; ctlRef: React.MutableRefObject<any> }) {
  const { camera } = useThree();
  const st = useRef({ t: 1, from: new THREE.Vector3(), fromT: new THREE.Vector3(), prev: new THREE.Vector3(), follow: false, dest: "" as string, minD: 6 });
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), pn: new THREE.Vector3(), perp: new THREE.Vector3(), cam: new THREE.Vector3(), tgt: new THREE.Vector3() }), []);
  const { reduced } = useApp();
  useEffect(() => {
    const c = ctlRef.current; if (!c) return;
    st.current.t = 0; st.current.from.copy(camera.position); st.current.fromT.copy(c.target); st.current.follow = false; st.current.dest = dest;
    audio.sfx("thrust");
  }, [dest]); // eslint-disable-line
  useFrame((_, dtr) => {
    const c = ctlRef.current; if (!c) return; const s = st.current; const dt = Math.min(dtr, 0.05);
    const body = BODIES.find((b) => b.id === s.dest);
    let cam: THREE.Vector3, tgt: THREE.Vector3;
    if (body && posMap.current[body.id]) {
      posMap.current[body.id].getWorldPosition(tmp.p);
      const dist = Math.max(body.r * 4.4, 7);
      tmp.pn.copy(tmp.p).setY(0); if (tmp.pn.lengthSq() < 0.01) tmp.pn.set(1, 0, 0); tmp.pn.normalize();
      tmp.perp.set(-tmp.pn.z, 0, tmp.pn.x);
      tmp.cam.copy(tmp.p).addScaledVector(tmp.pn, -dist * 0.78).addScaledVector(tmp.perp, dist * 0.62).add(new THREE.Vector3(0, dist * 0.28, 0));
      cam = tmp.cam; tgt = tmp.p; c.minDistance = body.r * 1.5; s.minD = body.r * 1.5;
    } else if (s.dest === "deep") { cam = tmp.cam.set(120, 260, 620); tgt = tmp.tgt.set(0, -200, -1000); c.minDistance = 2; }
    else { cam = tmp.cam.set(0, 70, 190); tgt = tmp.tgt.set(0, 0, 0); c.minDistance = 2; }
    if (s.t < 1) {
      s.t = Math.min(1, s.t + dt / (reduced ? 0.5 : 3.6));
      const e = s.t < 0.5 ? 4 * s.t ** 3 : 1 - Math.pow(-2 * s.t + 2, 3) / 2;
      camera.position.lerpVectors(s.from, cam, e); c.target.lerpVectors(s.fromT, tgt, e);
      if (s.t >= 1) { s.follow = !!body; if (body) s.prev.copy(tmp.p); onArrive(); }
    } else if (s.follow && body) {
      tmp.tgt.copy(tmp.p).sub(s.prev); camera.position.add(tmp.tgt); c.target.copy(tmp.p); s.prev.copy(tmp.p);
    }
  });
  return null;
}

function FlightRig({ enabled, controlsRef }: { enabled: boolean; controlsRef: React.MutableRefObject<any> }) {
  const { camera } = useThree();
  const ship = useRef<THREE.Group>(null!);
  const keys = useRef<Record<string, boolean>>({});
  const tmp = useMemo(() => ({ forward: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), move: new THREE.Vector3() }), []);

  useEffect(() => {
    if (!enabled) return;
    const ctl = controlsRef.current;
    camera.position.set(0, 70, 190);
    if (ctl) { ctl.target.set(0, 0, 0); ctl.update(); }
    camera.lookAt(0, 0, 0);
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) { keys.current[k] = true; e.preventDefault(); }
    };
    const up = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [enabled, camera, controlsRef]);

  useFrame((_, dt) => {
    if (!enabled || !ship.current) return;
    const d = Math.min(dt, 0.05), k = keys.current;
    camera.getWorldDirection(tmp.forward);
    tmp.right.crossVectors(tmp.forward, camera.up).normalize();
    tmp.move.set(0, 0, 0)
      .addScaledVector(tmp.forward, (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0))
      .addScaledVector(tmp.right, (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0))
      .addScaledVector(camera.up, (k.e ? 1 : 0) - (k.q ? 1 : 0));
    if (tmp.move.lengthSq() > 0.0001) {
      tmp.move.normalize().multiplyScalar(38 * d);
      camera.position.add(tmp.move);
      if (controlsRef.current) controlsRef.current.target.add(tmp.move);
    }
    camera.getWorldDirection(tmp.forward);
    tmp.right.crossVectors(tmp.forward, camera.up).normalize();
    ship.current.position.copy(camera.position).addScaledVector(tmp.forward, 7).addScaledVector(tmp.right, 1.5).addScaledVector(camera.up, -1.25);
    ship.current.quaternion.copy(camera.quaternion);
  });

  if (!enabled) return null;
  return (
    <group ref={ship}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} castShadow><capsuleGeometry args={[0.38, 1.35, 5, 10]} /><meshStandardMaterial color="#d9e2f5" metalness={0.72} roughness={0.28} /></mesh>
      <mesh position={[0, 0, -1.05]} rotation={[-Math.PI / 2, 0, 0]}><coneGeometry args={[0.39, 1.05, 10]} /><meshStandardMaterial color="#8fb5dc" metalness={0.7} roughness={0.24} /></mesh>
      <mesh position={[0, 0.2, -0.18]}><sphereGeometry args={[0.31, 18, 12]} /><meshStandardMaterial color="#67d9e8" metalness={0.55} roughness={0.12} emissive="#176a9a" emissiveIntensity={0.45} /></mesh>
      <mesh position={[0, -0.08, 0.28]}><boxGeometry args={[2.15, 0.1, 0.7]} /><meshStandardMaterial color="#657b9b" metalness={0.7} roughness={0.34} /></mesh>
      {[-0.28, 0.28].map((x) => <mesh key={x} position={[x, -0.05, 1.05]}><sphereGeometry args={[0.12, 12, 8]} /><meshBasicMaterial color="#5fe8ff" /></mesh>)}
      <pointLight position={[0, 0, 1.1]} color="#6bdfff" intensity={3} distance={12} />
    </group>
  );
}

function FlightTouchPad() {
  const send = (key: string, down: boolean) => window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { key }));
  const btn = (key: string, label: string) => <button key={key} className="glass h-10 w-10 rounded-xl text-sm" onPointerDown={(e) => { e.preventDefault(); send(key, true); }} onPointerUp={() => send(key, false)} onPointerCancel={() => send(key, false)} onPointerLeave={() => send(key, false)} aria-label={label}>{label}</button>;
  return <div className="absolute bottom-24 left-3 z-20 grid grid-cols-3 gap-1 sm:hidden"><span />{btn("w", "↑")}<span />{btn("a", "←")}{btn("s", "↓")}{btn("d", "→")}<span />{btn("q", "−")}{btn("e", "+")}</div>;
}

function Scene({ dest, ts, posMap, onPick, show, onArrive, flightMode }: {
  dest: Dest; ts: React.MutableRefObject<number>; posMap: React.MutableRefObject<Record<string, THREE.Group>>; onPick: (id: string) => void; show: { orbit: boolean; label: boolean; const: boolean }; onArrive: () => void; flightMode: boolean;
}) {
  const q = useQ();
  const ctl = useRef<any>(null);
  const neb = useMemo(() => [
    { pos: [-600, 200, -900] as [number, number, number], scale: 1100, color: "#6b3cff", seed: 31, opacity: 0.45 },
    { pos: [700, -150, -1100] as [number, number, number], scale: 1200, color: "#14b8c4", seed: 33, opacity: 0.32 },
    { pos: [100, 500, -1400] as [number, number, number], scale: 1500, color: "#ff4fa8", seed: 35, opacity: 0.3 },
    { pos: [-400, -300, 600] as [number, number, number], scale: 900, color: "#3a5cff", seed: 37, opacity: 0.28 },
  ], []);
  return (
    <>
      <color attach="background" args={["#01020a"]} />
      <ambientLight intensity={0.12} color="#8090ff" />
      <pointLight position={[0, 0, 0]} intensity={900} decay={1.2} distance={0} color="#fff0d8" />
      <StarField count={q.stars} radius={2600} size={2.4} />
      <group position={[0, -260, -1250]} rotation={[0.55, 0.2, 0.15]}><SpiralGalaxy count={q.galaxy} radius={760} size={4.5} speed={0.025} /></group>
      <NebulaClouds items={neb} />
      <Cluster pos={[-420, 150, -600]} color="#9ec2ff" n={q.galaxy > 20000 ? 700 : 350} r={34} />
      <Cluster pos={[520, -80, -520]} color="#ffc9a0" n={q.galaxy > 20000 ? 600 : 300} r={28} />
      <Cluster pos={[260, 300, -900]} color="#ff9ed2" n={400} r={40} />
      <Constellations show={show.const} />
      {BODIES.map((b) => <BodyNode key={b.id} b={b} ts={ts} posMap={posMap} onPick={onPick} showOrbit={show.orbit} showLabel={show.label} selected={dest === b.id} />)}
      <Belt ts={ts} />
      <Comet ts={ts} />
      <Hidden id="galaxy-ghost" title="The Ghost Star" text="A star that burned out long ago — you are seeing its last light." pos={[340, 210, -420]} color="#8fb0ff" size={26} />
      <Hidden id="galaxy-voyager" title="Voyager's Echo" text="A tiny golden probe, still whispering a greeting to anyone who listens." pos={[150, -10, -90]} color="#ffd98a" size={5}>
        <mesh><boxGeometry args={[0.8, 0.5, 0.5]} /><meshStandardMaterial color="#d3a53b" metalness={0.9} roughness={0.3} /></mesh>
      </Hidden>
      <Hidden id="galaxy-seed" title="The Seed Ship" text="A drifting garden vessel. Its greenhouse lights are still on." pos={[-95, 28, 70]} color="#7affb0" size={6} />
      <SecretPortal id="galaxy-portal" target="dream" position={[-170, 30, 120]} size={8} color="#ff9ed2" />
      {!flightMode && <Director dest={dest} posMap={posMap} onArrive={onArrive} ctlRef={ctl} />}
      <OrbitControls ref={ctl} makeDefault enableDamping dampingFactor={0.06} minDistance={2} maxDistance={2400} minPolarAngle={0.025} maxPolarAngle={Math.PI - 0.025} rotateSpeed={0.6} zoomSpeed={0.9} enablePan={false} />
      <FlightRig enabled={flightMode} controlsRef={ctl} />
    </>
  );
}

export default function Galaxy() {
  const { params, photo, found } = useApp();
  const [dest, setDest] = useState<Dest>(params.focus && params.focus !== "" ? params.focus : "overview");
  const [shown, setShown] = useState<string | null>(null);
  const [arrived, setArrived] = useState(true);
  const [show, setShow] = useState({ orbit: true, label: true, const: true });
  const [speed, setSpeed] = useState(1);
  const [flightMode, setFlightMode] = useState(false);
  const ts = useRef(1);
  const posMap = useRef<Record<string, THREE.Group>>({});
  useEffect(() => { ts.current = speed; }, [speed]);
  useEffect(() => { audio.setScene("galaxy"); }, []);
  const body = BODIES.find((b) => b.id === shown);
  const cnt = found.filter((f) => f.startsWith("galaxy-")).length;

  const go = (d: Dest) => { setFlightMode(false); setDest(d); setArrived(false); setShown(BODIES.some((b) => b.id === d) ? d : null); };
  useEffect(() => { if (params.focus) setArrived(false); }, [params.focus]);

  return (
    <div className="absolute inset-0">
      <SceneCanvas camera={{ position: [0, 70, 190], fov: 50, far: 6000 }}>
        <Scene dest={dest} ts={ts} posMap={posMap} onPick={(id) => go(id)} show={show} onArrive={() => setArrived(true)} flightMode={flightMode} />
      </SceneCanvas>

      {!photo && (
        <>
          <div className="pointer-events-none absolute left-4 top-20 z-10 max-w-xs sm:left-10 sm:top-28">
            <div className="font-display text-[11px] tracking-[0.5em] text-[#7aa8ff] uppercase">Interactive solar system</div>
            <h1 className="mt-2 font-display text-3xl tracking-[0.12em] sm:text-5xl">GALAXY <span className="text-gradient">EXPLORER</span></h1>
            <p className="mt-3 font-serif text-lg leading-snug text-white/65">{flightMode ? "Pilot your explorer craft: WASD / arrows to fly, Q/E to rise or descend, and drag to look around." : `Tap any world to fly there, or launch your own explorer craft. Faint glimmers hide secrets — ${cnt}/4 found.`}</p>
            {!arrived && <div className="mt-3 flex items-center gap-2 text-[11px] tracking-[0.3em] text-[#3fe0d0] uppercase" style={{ animation: "pulseGlow 1s infinite" }}><Compass size={14} /> In transit…</div>}
          </div>

          <AnimatePresence mode="wait">
            {body && (
              <motion.aside key={body.id} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} transition={{ duration: 0.6 }}
                className="glass absolute right-3 top-36 z-10 hidden max-h-[56vh] w-[330px] overflow-y-auto rounded-3xl p-6 thin-scroll sm:block lg:right-8" style={{ boxShadow: `0 0 80px -20px ${body.color}88` }}>
                <PlanetCard body={body} close={() => go("overview")} />
              </motion.aside>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {body && (
              <motion.aside key={"m" + body.id} initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} className="glass absolute inset-x-2 bottom-[84px] z-10 max-h-[38vh] overflow-y-auto rounded-3xl p-4 thin-scroll sm:hidden">
                <PlanetCard body={body} close={() => go("overview")} />
              </motion.aside>
            )}
          </AnimatePresence>

          <div className="absolute right-3 top-20 z-10 flex gap-2 sm:right-8 sm:top-24 sm:hidden">
            <button className={`chip rounded-full px-3 py-2 text-[10px] tracking-[0.2em] uppercase ${flightMode ? "active" : ""}`} onClick={() => { setFlightMode((v) => !v); if (!flightMode) { setDest("overview"); setShown(null); setArrived(true); } }}>{flightMode ? "Exit Flight" : "Fly"}</button>
            <button className="chip rounded-full px-3 py-2 text-[10px] tracking-[0.2em] uppercase" onClick={() => setShow({ ...show, orbit: !show.orbit })}>Orbits</button>
          </div>
          {flightMode && <FlightTouchPad /> }

          <div className="safe-b absolute inset-x-0 bottom-2 z-10 flex flex-col items-center gap-2 px-2 sm:bottom-6">
            <div className="glass-dark hidden items-center gap-4 rounded-full px-5 py-2 sm:flex">
              <span className="text-[10px] tracking-[0.25em] text-white/50 uppercase">Time</span>
              <input type="range" min={0} max={5} step={0.1} value={speed} onChange={(e) => setSpeed(+e.target.value)} className="w-32" aria-label="Orbit speed" />
              <button className={`chip flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] tracking-[0.2em] uppercase ${flightMode ? "active" : ""}`} onClick={() => { setFlightMode((v) => !v); if (!flightMode) { setDest("overview"); setShown(null); setArrived(true); } }}><Rocket size={12} /> {flightMode ? "Exit Flight" : "Free Flight"}</button>
              <button className="chip flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] tracking-[0.2em] uppercase" onClick={() => setShow({ ...show, orbit: !show.orbit })}><Orbit size={12} /> Orbits</button>
              <button className="chip flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] tracking-[0.2em] uppercase" onClick={() => setShow({ ...show, label: !show.label })}>{show.label ? <Eye size={12} /> : <EyeOff size={12} />} Labels</button>
              <button className="chip rounded-full px-3 py-1.5 text-[10px] tracking-[0.2em] uppercase" onClick={() => setShow({ ...show, const: !show.const })}>✦ Constellations</button>
            </div>
            <div className="glass-dark thin-scroll flex max-w-full gap-1.5 overflow-x-auto rounded-full p-1.5">
              <button onClick={() => go("overview")} className={`chip shrink-0 rounded-full px-4 py-2 text-[10px] tracking-[0.2em] uppercase ${dest === "overview" ? "active" : ""}`}>Overview</button>
              {BODIES.map((b) => (
                <button key={b.id} onClick={() => go(b.id)} className={`chip flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-[10px] tracking-[0.2em] uppercase ${dest === b.id ? "active" : ""}`}>
                  <span className="h-2 w-2 rounded-full" style={{ background: b.color, boxShadow: `0 0 8px ${b.color}` }} />{b.name.replace("The ", "")}
                </button>
              ))}
              <button onClick={() => go("deep")} className={`chip shrink-0 rounded-full px-4 py-2 text-[10px] tracking-[0.2em] uppercase ${dest === "deep" ? "active" : ""}`}>Deep Space</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function PlanetCard({ body, close }: { body: Body; close: () => void }) {
  return (
    <div>
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[10px] tracking-[0.4em] uppercase" style={{ color: body.color }}>{body.id === "sun" ? "Star" : "Planet"}</div>
          <h2 className="mt-1 font-display text-2xl tracking-[0.15em] uppercase sm:text-3xl">{body.name}</h2>
        </div>
        <button onClick={close} className="chip rounded-full px-3 py-1 text-[10px] tracking-[0.2em] uppercase">Back</button>
      </div>
      <p className="mt-2 font-serif text-lg italic leading-snug text-white/80">{body.tag}</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {body.stats.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
            <div className="text-[9px] tracking-[0.3em] text-white/40 uppercase">{k}</div>
            <div className="font-display text-sm tracking-wider">{v}</div>
          </div>
        ))}
      </div>
      <ul className="mt-4 space-y-2.5">
        {body.facts.map((f) => (
          <li key={f} className="flex gap-3 font-serif text-[17px] leading-snug text-white/70"><span style={{ color: body.color }}>✦</span>{f}</li>
        ))}
      </ul>
    </div>
  );
}
