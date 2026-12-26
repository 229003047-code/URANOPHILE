import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";
import * as THREE from "three";
import { Minus, Orbit, Plus, Rocket } from "lucide-react";
import { seededRng, useApp, useQ } from "../lib/app";
import { audio } from "../lib/audio";
import { makeMoonMaps } from "../lib/textures";
import { Astronaut, Glow, MoonMesh, NebulaClouds, Planet, STYLES, SceneCanvas, SecretPortal, ShootingStars, StarField } from "../three/common";

const R = 6;
const DISC = [
  { id: "moon-tranquility", title: "Tranquility Base", text: "In July 1969 humankind first stood here. The footprints are still perfect.", lat: 4, lon: 24 },
  { id: "moon-crystal", title: "Lunar Crystal Grotto", text: "A faint violet shimmer pulses beneath the regolith.", lat: 38, lon: -62 },
  { id: "moon-whisper", title: "Whispering Crater", text: "Listen closely — some say it hums in the key of A.", lat: -28, lon: 118 },
  { id: "moon-monolith", title: "The Quiet Monolith", text: "Someone left a perfectly black slab at the pole. Nobody knows who.", lat: 62, lon: -150 },
  { id: "moon-lantern", title: "The Silver Lantern", text: "A buried beacon, still glowing for travellers who haven't arrived yet.", lat: -52, lon: -38 },
];
const SURF_TOTAL = 4;
const TOTAL = DISC.length + SURF_TOTAL;

const PHASES = ["New Moon", "Waxing Crescent", "First Quarter", "Waxing Gibbous", "Full Moon", "Waning Gibbous", "Last Quarter", "Waning Crescent"];
const phaseName = (p: number) => PHASES[Math.round(p * 8) % 8];
const todayPhase = () => ((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000 / 29.530588) % 1;
const llToVec = (lat: number, lon: number, r: number) => {
  const a = (lat * Math.PI) / 180, b = (lon * Math.PI) / 180;
  return new THREE.Vector3(r * Math.cos(a) * Math.sin(b), r * Math.sin(a), r * Math.cos(a) * Math.cos(b));
};

// ------------------------------------------------------------- terrain math
const h2 = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const vn = (x: number, y: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};
const CRATERS = (() => {
  const r = seededRng(12); const out: { x: number; z: number; r: number; d: number }[] = [];
  for (let i = 0; i < 26; i++) {
    const ang = r() * 6.283, dist = 22 + r() * 95;
    out.push({ x: Math.cos(ang) * dist, z: Math.sin(ang) * dist, r: 4 + Math.pow(r(), 2) * 20, d: 0.6 + r() * 1.6 });
  }
  return out;
})();
export function terrainH(x: number, z: number) {
  const flat = Math.min(1, Math.hypot(x, z) / 28);
  let h = ((vn(x * 0.025, z * 0.025) - 0.5) * 7 + (vn(x * 0.09, z * 0.09) - 0.5) * 1.4 + (vn(x * 0.5, z * 0.5) - 0.5) * 0.12) * flat;
  for (const c of CRATERS) {
    const d = Math.hypot(x - c.x, z - c.z) / c.r;
    if (d < 0.86) h -= c.d * (1 - Math.pow(d / 0.86, 2));
    else if (d < 1.3) h += c.d * 0.28 * Math.sin(((d - 0.86) / 0.44) * Math.PI);
  }
  return h;
}

// ------------------------------------------------------------- orbit scene
function MarkerSprite({ d, found, onPick }: { d: typeof DISC[number]; found: boolean; onPick: () => void }) {
  const pos = useMemo(() => llToVec(d.lat, d.lon, R * 1.012), [d]);
  const m = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => { m.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 2.4 + d.lat) * 0.22); });
  return (
    <group position={pos}>
      <group ref={m}><Glow color={found ? "#ffd98a" : "#9fd4ff"} size={found ? 0.9 : 0.6} opacity={found ? 0.9 : 0.55} /></group>
      <mesh onClick={(e) => { e.stopPropagation(); if (e.delta < 5) onPick(); }}
        onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
        <sphereGeometry args={[0.45, 8, 8]} /><meshBasicMaterial visible={false} />
      </mesh>
    </group>
  );
}

function FloatingAstronaut({ onClick }: { onClick: () => void }) {
  const g = useRef<THREE.Group>(null!);
  const [wave, setWave] = useState(false);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.12;
    g.current.position.set(Math.cos(t) * 10.5, Math.sin(t * 1.7) * 2.2 + 1.5, Math.sin(t) * 10.5);
    g.current.rotation.set(Math.sin(t * 5) * 0.4, t * 2, Math.cos(t * 4) * 0.5);
  });
  return (
    <group ref={g} onClick={(e) => { e.stopPropagation(); setWave(true); setTimeout(() => setWave(false), 2600); onClick(); }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      <Astronaut scale={0.7} wave={wave} />
      <mesh visible={false}><sphereGeometry args={[1.1, 8, 8]} /><meshBasicMaterial /></mesh>
    </group>
  );
}

function Lander({ target, onFlash, onDone }: { target: THREE.Vector3; onFlash: () => void; onDone: () => void }) {
  const { camera } = useThree();
  useEffect(() => {
    const start = camera.position.clone();
    const end = target.clone().normalize().multiplyScalar(R + 1.6);
    const o = { t: 0 }; let fl = false;
    const look = new THREE.Vector3();
    const tw = gsap.to(o, {
      t: 1, duration: 3.4, ease: "power2.inOut",
      onUpdate: () => {
        camera.position.lerpVectors(start, end, o.t);
        look.copy(target).multiplyScalar(o.t);
        camera.lookAt(look);
        if (o.t > 0.82 && !fl) { fl = true; onFlash(); }
      },
      onComplete: onDone,
    });
    return () => { tw.kill(); };
  }, []); // eslint-disable-line
  return null;
}

function Orbital({ phase, autoRotate, apiRef, landing, onFlash, onLanded, onFound }: {
  phase: number; autoRotate: boolean; apiRef: React.MutableRefObject<{ zoom: (f: number) => void }>; landing: THREE.Vector3 | null;
  onFlash: () => void; onLanded: () => void; onFound: (d: typeof DISC[number]) => void;
}) {
  const q = useQ();
  const { found, discover, notify, reduced } = useApp();
  const { camera } = useThree();
  const light = useRef<THREE.DirectionalLight>(null!);
  const ctl = useRef<any>(null);
  const [hover, setHover] = useState(false);
  const ang = phase * Math.PI * 2;
  const L = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => { camera.position.set(0, 3, 22); camera.lookAt(0, 0, 0); }, [camera]);
  const nebula = useMemo(() => [
    { pos: [-120, 40, -300] as [number, number, number], scale: 420, color: "#5b3cff", seed: 21, opacity: 0.35 },
    { pos: [140, -30, -320] as [number, number, number], scale: 380, color: "#18b9c4", seed: 23, opacity: 0.22 },
  ], []);
  useEffect(() => {
    apiRef.current.zoom = (f: number) => {
      const t = ctl.current?.target ?? new THREE.Vector3();
      const d = camera.position.clone().sub(t).multiplyScalar(f);
      d.setLength(THREE.MathUtils.clamp(d.length(), 8.5, 40));
      camera.position.copy(t).add(d);
    };
  }, [camera, apiRef]);
  useFrame((_, dt) => {
    L.set(Math.sin(ang), 0.14, -Math.cos(ang)).multiplyScalar(60);
    light.current.position.lerp(L, 1 - Math.exp(-5 * dt));
  });
  useEffect(() => { document.body.style.cursor = hover && !landing ? "pointer" : ""; return () => { document.body.style.cursor = ""; }; }, [hover, landing]);

  return (
    <>
      <color attach="background" args={["#01020a"]} />
      <ambientLight intensity={0.07} color="#7c8cff" />
      <directionalLight ref={light} intensity={3.6} color="#fff6ea" position={[0, 8, -60]} />
      <StarField count={q.stars} />
      <NebulaClouds items={nebula} />
      <MoonMesh radius={R} spin={0.01} onClick={(e) => { if (landing || e.delta > 5) return; e.stopPropagation(); audio.sfx("wish"); onFound({ id: "__land", title: "", text: "", lat: 0, lon: 0 }); (window as any).__landPoint = e.point.clone(); }}
        onOver={() => setHover(true)} onOut={() => setHover(false)}>
        {DISC.map((d) => <MarkerSprite key={d.id} d={d} found={found.includes(d.id)} onPick={() => { discover(d.id, d.title, d.text); }} />)}
      </MoonMesh>
      <group position={[78, -14, -130]}><Planet style={STYLES.earth} radius={10} spin={0.03} lightDir={[0.8, 0.2, 0.6]} seg={q.seg} /></group>
      <FloatingAstronaut onClick={() => { audio.sfx("collect"); notify("Hello, traveller", "“The Earth is a small blue pearl. Stay a while.”"); }} />
      <SecretPortal id="moon-portal" target="beach" params={{ time: 4 }} position={[-9, -4.5, 7]} size={0.55} color="#3fe0d0" />
      <ShootingStars rate={0.45} dist={60} />
      {landing ? <Lander target={landing} onFlash={onFlash} onDone={onLanded} /> : (
        <OrbitControls ref={ctl} enablePan={false} enableDamping dampingFactor={0.06} minDistance={8.5} maxDistance={40} rotateSpeed={0.55} zoomSpeed={0.7} autoRotate={autoRotate && !reduced} autoRotateSpeed={0.8} />
      )}
    </>
  );
}

// ------------------------------------------------------------- surface scene
function Terrain() {
  const q = useQ();
  const maps = useMemo(() => makeMoonMaps(1024), []);
  const [map, bump] = useMemo(() => {
    const a = maps.color.clone(), b = maps.bump.clone();
    [a, b].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 7); t.needsUpdate = true; });
    return [a, b];
  }, [maps]);
  const geo = useMemo(() => {
    const seg = q.seg * 2;
    const g = new THREE.PlaneGeometry(280, 280, seg, seg);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, terrainH(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, [q.seg]);
  return <mesh geometry={geo} receiveShadow><meshStandardMaterial map={map} bumpMap={bump} bumpScale={1.2} roughness={1} color="#cfcac4" /></mesh>;
}

function Rocks() {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useEffect(() => {
    const r = seededRng(88); const m = new THREE.Matrix4(); const e = new THREE.Euler(); const qn = new THREE.Quaternion();
    for (let i = 0; i < 160; i++) {
      const x = (r() - 0.5) * 220, z = (r() - 0.5) * 220; if (Math.hypot(x, z) < 4) { m.identity(); m.makeScale(0, 0, 0); ref.current.setMatrixAt(i, m); continue; }
      const s = 0.15 + Math.pow(r(), 3) * 1.6;
      e.set(r() * 3, r() * 3, r() * 3); qn.setFromEuler(e);
      m.compose(new THREE.Vector3(x, terrainH(x, z) + s * 0.25, z), qn, new THREE.Vector3(s * (0.8 + r() * 0.6), s * 0.7, s * (0.8 + r() * 0.6)));
      ref.current.setMatrixAt(i, m);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  }, []);
  return <instancedMesh ref={ref} args={[undefined, undefined, 160]} castShadow receiveShadow><dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#8f8a86" roughness={1} flatShading /></instancedMesh>;
}

function Prop({ at, id, title, text, children }: { at: [number, number]; id: string; title: string; text: string; children: React.ReactNode }) {
  const { discover } = useApp();
  const y = terrainH(at[0], at[1]);
  return (
    <group position={[at[0], y, at[1]]}
      onClick={(e) => { e.stopPropagation(); if (e.delta < 5) discover(id, title, text); }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
      {children}
    </group>
  );
}

function Surface({ onLeave }: { onLeave: () => void }) {
  void onLeave;
  const q = useQ();
  const { camera, controls } = useThree() as any;
  const astro = useRef<THREE.Group>(null!);
  const sun = useRef<THREE.DirectionalLight>(null!);
  const prints = useRef<THREE.InstancedMesh>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const st = useRef({ pos: new THREE.Vector3(0, 0, 0), yaw: 0, vy: 0, y: 0, target: null as THREE.Vector3 | null, walking: false, pc: 0, pt: 0, side: 1, prev: new THREE.Vector3() });
  const keys = useRef<Record<string, boolean>>({});
  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  const [walking, setWalking] = useState(false);
  const tmp = useMemo(() => ({ f: new THREE.Vector3(), r: new THREE.Vector3(), d: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), up: new THREE.Vector3(0, 1, 0) }), []);
  const { found, discover, notify } = useApp();
  void found;

  useEffect(() => {
    camera.position.set(0, 3.2, 9); camera.fov = 55; camera.updateProjectionMatrix();
    st.current.prev.set(0, 0, 0);
    { const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < 120; i++) prints.current.setMatrixAt(i, z); prints.current.instanceMatrix.needsUpdate = true; }
    const kd = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = true; if (e.key === " ") e.preventDefault(); };
    const ku = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };
    window.addEventListener("keydown", kd); window.addEventListener("keyup", ku);
    return () => { window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); camera.fov = 50; camera.updateProjectionMatrix(); };
  }, [camera]);

  useFrame(({ clock }, dtr) => {
    const dt = Math.min(dtr, 0.05);
    const s = st.current, k = keys.current;
    const ix = (k["d"] || k["arrowright"] ? 1 : 0) - (k["a"] || k["arrowleft"] ? 1 : 0);
    const iz = (k["w"] || k["arrowup"] ? 1 : 0) - (k["s"] || k["arrowdown"] ? 1 : 0);
    camera.getWorldDirection(tmp.f); tmp.f.y = 0; tmp.f.normalize();
    tmp.r.crossVectors(tmp.f, tmp.up);
    tmp.d.set(0, 0, 0);
    if (ix || iz) { tmp.d.addScaledVector(tmp.f, iz).addScaledVector(tmp.r, ix); s.target = null; }
    else if (s.target) { tmp.d.copy(s.target).sub(s.pos); tmp.d.y = 0; if (tmp.d.length() < 0.4) { s.target = null; tmp.d.set(0, 0, 0); } }
    const moving = tmp.d.lengthSq() > 0.0001;
    if (moving) { tmp.d.normalize(); s.pos.addScaledVector(tmp.d, 3.4 * dt); const ty = Math.atan2(tmp.d.x, tmp.d.z); let dy = ty - s.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); s.yaw += dy * Math.min(1, dt * 9); }
    if (moving !== s.walking) { s.walking = moving; setWalking(moving); }
    const ground = terrainH(s.pos.x, s.pos.z);
    if (k[" "] && s.y <= ground + 0.02) s.vy = 3.4;
    s.vy -= 1.62 * dt; s.y += s.vy * dt;
    if (s.y < ground) { s.y = ground; s.vy = 0; }
    astro.current.position.set(s.pos.x, s.y + 0.62, s.pos.z);
    astro.current.rotation.y = s.yaw;
    // camera follow
    tmp.d.copy(astro.current.position).sub(s.prev); s.prev.copy(astro.current.position);
    camera.position.add(tmp.d);
    if (controls) { controls.target.add(tmp.d); controls.target.y += (astro.current.position.y + 0.8 - controls.target.y) * 0.1; }
    if (camera.position.y < terrainH(camera.position.x, camera.position.z) + 0.6) camera.position.y = terrainH(camera.position.x, camera.position.z) + 0.6;
    // sun follows
    sun.current.position.set(s.pos.x + 40, 36, s.pos.z + 22); sunTarget.position.copy(s.pos); sunTarget.updateMatrixWorld();
    // footprints
    if (moving && s.y <= ground + 0.05) {
      s.pt += dt;
      if (s.pt > 0.32) {
        s.pt = 0; s.side *= -1;
        const i = s.pc++ % 120;
        tmp.e.set(-Math.PI / 2, 0, -s.yaw);
        tmp.q.setFromEuler(tmp.e);
        const ox = Math.cos(s.yaw) * 0.16 * s.side, oz = -Math.sin(s.yaw) * 0.16 * s.side;
        tmp.m.compose(new THREE.Vector3(s.pos.x + ox, terrainH(s.pos.x, s.pos.z) + 0.03, s.pos.z + oz), tmp.q, new THREE.Vector3(0.14, 0.32, 1));
        prints.current.setMatrixAt(i, tmp.m); prints.current.instanceMatrix.needsUpdate = true;
      }
    }
    if (ring.current) { ring.current.visible = !!s.target; if (s.target) { ring.current.position.set(s.target.x, terrainH(s.target.x, s.target.z) + 0.08, s.target.z); const p = 1 + Math.sin(clock.elapsedTime * 6) * 0.15; ring.current.scale.setScalar(p); } }
  });

  return (
    <>
      <color attach="background" args={["#000103"]} />
      <fog attach="fog" args={["#05060c", 90, 260]} />
      <ambientLight intensity={0.12} color="#8a98ff" />
      <directionalLight ref={sun} target={sunTarget} intensity={3.4} color="#fff4e4" castShadow shadow-mapSize={[q.seg > 48 ? 2048 : 1024, q.seg > 48 ? 2048 : 1024]} shadow-camera-left={-26} shadow-camera-right={26} shadow-camera-top={26} shadow-camera-bottom={-26} shadow-camera-near={1} shadow-camera-far={140} shadow-bias={-0.0006} />
      <primitive object={sunTarget} />
      <StarField count={q.stars} />
      <ShootingStars rate={0.35} dist={90} />
      <group position={[-110, 78, -190]}><Planet style={STYLES.earth} radius={22} spin={0.02} lightDir={[0.9, 0.2, 0.5]} seg={64} /></group>
      <Glow position={[400, 260, 220]} color="#fff3dd" size={120} opacity={0.9} />
      <Terrain />
      <Rocks />
      <TerrainClicker onPick={(p) => { st.current.target = p; audio.sfx("click"); }} />

      <instancedMesh ref={prints} args={[undefined, undefined, 120]} frustumCulled={false}>
        <planeGeometry args={[1, 1]} /><meshBasicMaterial color="#3b3a40" transparent opacity={0.6} depthWrite={false} polygonOffset polygonOffsetFactor={-4} />
      </instancedMesh>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false}><ringGeometry args={[0.35, 0.45, 32]} /><meshBasicMaterial color="#9fd4ff" transparent opacity={0.8} depthWrite={false} /></mesh>

      <group ref={astro}><Astronaut scale={0.8} walking={walking} /></group>

      {/* props & discoveries */}
      <Prop at={[6, -4]} id="moon-flag" title="The Flag" text="Stiff as a painting. There is no wind here to wave it.">
        <mesh castShadow position={[0, 1.2, 0]}><cylinderGeometry args={[0.025, 0.025, 2.4, 8]} /><meshStandardMaterial color="#ddd" metalness={0.8} roughness={0.3} /></mesh>
        <mesh castShadow position={[0.55, 2.0, 0]}><boxGeometry args={[1.1, 0.7, 0.02]} /><meshStandardMaterial color="#5b3cff" emissive="#2a1a80" emissiveIntensity={0.5} /></mesh>
      </Prop>
      <group position={[-9, terrainH(-9, -7) + 0.9, -7]} castShadow>
        <mesh castShadow><boxGeometry args={[2.2, 1.6, 2.2]} /><meshStandardMaterial color="#d3a53b" metalness={0.8} roughness={0.35} /></mesh>
        <mesh castShadow position={[0, 1.1, 0]}><cylinderGeometry args={[0.8, 1.1, 0.7, 8]} /><meshStandardMaterial color="#c8c8cf" metalness={0.5} roughness={0.4} /></mesh>
        {[[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].map(([x, z], i) => (
          <mesh key={i} castShadow position={[x, -0.5, z]} rotation={[z * 0.25, 0, -x * 0.25]}><cylinderGeometry args={[0.05, 0.05, 1.9, 6]} /><meshStandardMaterial color="#aaa" /></mesh>
        ))}
      </group>
      <Prop at={[-26, 30]} id="moon-slab" title="The Black Monolith" text="Perfectly smooth. Perfectly silent. Perfectly out of place.">
        <mesh castShadow position={[0, 2.2, 0]}><boxGeometry args={[1.1, 4.4, 0.35]} /><meshStandardMaterial color="#050507" metalness={1} roughness={0.08} /></mesh>
      </Prop>
      <Prop at={[30, 22]} id="moon-crystals" title="Whispering Crystals" text="They chime softly when you stand close. Of course they do.">
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} castShadow position={[Math.cos(i * 1.4) * 0.6, 0.7, Math.sin(i * 1.4) * 0.6]} rotation={[Math.sin(i) * 0.4, 0, Math.cos(i) * 0.4]} scale={[0.35, 1 + (i % 3) * 0.5, 0.35]}>
            <octahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#b79bff" emissive="#7c4dff" emissiveIntensity={1.6} transparent opacity={0.92} />
          </mesh>
        ))}
        <pointLight color="#9d7bff" intensity={14} distance={12} position={[0, 1, 0]} />
      </Prop>
      <Prop at={[-38, -26]} id="moon-capsule" title="Time Capsule" text="Inside: a single postcard that reads ‘Wish you were here.’">
        <mesh castShadow position={[0, 0.35, 0]}><cylinderGeometry args={[0.35, 0.35, 0.8, 16]} /><meshStandardMaterial color="#ffb347" metalness={0.9} roughness={0.25} emissive="#ff8a4c" emissiveIntensity={0.25} /></mesh>
      </Prop>
      <SecretPortal id="moon-surface-portal" target="dream" position={[44, terrainH(44, -40) + 2.2, -40]} size={1.4} color="#ff9ed2" />
      {void notify}{void discover}
    </>
  );
}

// ground click catcher aligned to terrain
function TerrainClicker({ onPick }: { onPick: (p: THREE.Vector3) => void }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(240, 240, 80, 80); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, terrainH(p.getX(i), p.getZ(i)));
    return g;
  }, []);
  return <mesh geometry={geo} onClick={(e) => { if (e.delta > 5) return; onPick(e.point.clone()); }}><meshBasicMaterial visible={false} /></mesh>;
}

// ------------------------------------------------------------- page
function PhaseDisc({ p }: { p: number }) {
  const waxing = p < 0.5; const pp = waxing ? p : 1 - p;
  const xm = Math.cos(pp * Math.PI * 2) * 40; const rx = Math.abs(xm); const sweep = xm < 0 ? 1 : 0;
  const d = `M50 10 A40 40 0 0 1 50 90 A${rx} 40 0 0 ${sweep} 50 10 Z`;
  return (
    <svg viewBox="0 0 100 100" className="h-20 w-20 drop-shadow-[0_0_14px_rgba(200,220,255,.5)]">
      <circle cx="50" cy="50" r="40" fill="#10162e" stroke="rgba(255,255,255,.25)" />
      <g transform={waxing ? "" : "translate(100,0) scale(-1,1)"}><path d={d} fill="#e8eeff" /></g>
    </svg>
  );
}

function TouchMoveButton({ keyName, label }: { keyName: string; label: string }) {
  const press = (e: React.PointerEvent<HTMLButtonElement>) => { e.preventDefault(); window.dispatchEvent(new KeyboardEvent("keydown", { key: keyName })); };
  const release = () => window.dispatchEvent(new KeyboardEvent("keyup", { key: keyName }));
  return <button className="glass h-11 w-11 rounded-xl text-lg" onPointerDown={press} onPointerUp={release} onPointerCancel={release} onPointerLeave={release} aria-label={label}>{label}</button>;
}

export default function MoonWorld() {
  const { go, found, photo, setPhoto, quality } = useApp();
  const [phase, setPhase] = useState(0.5);
  const [mode, setMode] = useState<"orbit" | "surface">("orbit");
  const [landing, setLanding] = useState<THREE.Vector3 | null>(null);
  const [flash, setFlash] = useState(false);
  const [auto, setAuto] = useState(false);
  const api = useRef<{ zoom: (f: number) => void }>({ zoom: () => {} });
  const count = found.filter((f) => f.startsWith("moon-")).length;
  useEffect(() => { audio.setScene("moon"); }, []);

  const onPick = useCallback((d: { id: string }) => {
    if (d.id === "__land") setLanding(((window as any).__landPoint as THREE.Vector3).clone());
  }, []);

  return (
    <div className="absolute inset-0">
      <SceneCanvas shadows={quality !== "low"} camera={{ position: [0, 3, 22], fov: 48 }}>
        {mode === "orbit"
          ? <Orbital phase={phase} autoRotate={auto} apiRef={api} landing={landing} onFlash={() => setFlash(true)} onLanded={() => { setMode("surface"); setLanding(null); setTimeout(() => setFlash(false), 700); }} onFound={onPick} />
          : <>
              <OrbitControls makeDefault enablePan={false} enableDamping minDistance={3} maxDistance={22} minPolarAngle={0.025} maxPolarAngle={Math.PI - 0.025} target={[0, 1.2, 0]} rotateSpeed={0.6} />
              <Surface onLeave={() => setMode("orbit")} />
            </>}
      </SceneCanvas>

      {mode === "surface" && !photo && (
        <div className="absolute bottom-24 left-4 z-20 grid grid-cols-3 gap-1.5 sm:hidden" onContextMenu={(e) => e.preventDefault()}>
          <span /><TouchMoveButton keyName="w" label="↑" /><span />
          <TouchMoveButton keyName="a" label="←" /><TouchMoveButton keyName="s" label="↓" /><TouchMoveButton keyName="d" label="→" />
        </div>
      )}

      <AnimatePresence>{flash && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.9 }} className="pointer-events-none absolute inset-0 z-30 bg-[#e8eeff]" />}</AnimatePresence>

      {!photo && (
        <>
          <div className="pointer-events-none absolute left-4 top-20 z-10 max-w-xs sm:left-10 sm:top-28">
            <div className="font-display text-[11px] tracking-[0.5em] text-[#9fb8ff] uppercase">{mode === "orbit" ? "Lunar orbit" : "Tranquil surface"}</div>
            <h1 className="mt-2 font-display text-3xl tracking-[0.12em] sm:text-5xl">MOON <span className="text-gradient">WORLD</span></h1>
            <p className="mt-3 font-serif text-lg leading-snug text-white/65">{mode === "orbit" ? "Explore the Moon in 360°: drag to orbit and scroll to zoom. Click the Moon to descend, or tap a glimmer to uncover a secret." : "Tap the ground to walk, use WASD / arrows (or the touch pad), and press Space to leap in low gravity."}</p>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full glass px-4 py-1.5 text-[11px] tracking-[0.25em] text-[#ffd98a] uppercase">✦ Discoveries {count}/{TOTAL}</div>
          </div>

          {mode === "orbit" ? (
            <div className="glass absolute bottom-24 left-1/2 z-10 w-[min(92vw,360px)] -translate-x-1/2 rounded-3xl p-4 sm:bottom-8 sm:left-auto sm:right-8 sm:top-28 sm:h-fit sm:translate-x-0">
              <div className="flex items-center gap-4">
                <PhaseDisc p={phase} />
                <div className="flex-1">
                  <div className="font-display text-sm tracking-[0.2em] uppercase">{phaseName(phase)}</div>
                  <div className="font-serif text-white/60">{Math.round(((1 - Math.cos(phase * Math.PI * 2)) / 2) * 100)}% illuminated</div>
                </div>
              </div>
              <input type="range" min={0} max={0.999} step={0.001} value={phase} onChange={(e) => setPhase(+e.target.value)} className="mt-4" aria-label="Moon phase" />
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="chip rounded-full px-3 py-1.5 text-[10px] tracking-[0.2em] uppercase" onClick={() => setPhase(todayPhase())}>Tonight</button>
                <button className="chip rounded-full px-3 py-1.5 text-[10px] tracking-[0.2em] uppercase" onClick={() => setPhase(0.5)}>Full</button>
                <button className="chip rounded-full px-3 py-1.5 text-[10px] tracking-[0.2em] uppercase" onClick={() => setPhase(0.12)}>Crescent</button>
              </div>
            </div>
          ) : null}

          <div className="safe-b absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 sm:bottom-8">
            {mode === "orbit" ? (
              <>
                <button className="glass flex h-11 w-11 items-center justify-center rounded-full" onClick={() => api.current.zoom(0.8)} aria-label="Zoom in"><Plus size={18} /></button>
                <button className="glass flex h-11 w-11 items-center justify-center rounded-full" onClick={() => api.current.zoom(1.25)} aria-label="Zoom out"><Minus size={18} /></button>
                <button className={`glass flex h-11 items-center gap-2 rounded-full px-5 text-[11px] tracking-[0.2em] uppercase ${auto ? "bg-white/15" : ""}`} onClick={() => setAuto(!auto)}><Orbit size={16} /> Cinematic</button>
                <button className="btn-glow flex h-11 items-center gap-2 rounded-full px-5 text-[11px]" onClick={() => { const v = new THREE.Vector3(0.3, 0.2, 1).normalize().multiplyScalar(R); setLanding(v); }}><Rocket size={15} /> Land</button>
              </>
            ) : (
              <>
                <button className="btn-glow rounded-full px-6 py-3 text-[11px]" onClick={() => { setMode("orbit"); }}>Return to orbit</button>
                <button className="glass rounded-full px-5 py-3 text-[11px] tracking-[0.2em] uppercase" onClick={() => setPhoto(true)}>Photo</button>
                <button className="glass rounded-full px-5 py-3 text-[11px] tracking-[0.2em] uppercase" onClick={() => go("galaxy")}>Galaxy →</button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
