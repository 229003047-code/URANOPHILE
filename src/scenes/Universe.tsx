import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { ChevronDown, ChevronUp, Dices, Plus, RotateCcw, Trash2, Rocket, Globe2, Save, FolderOpen, X, Compass, Building2, Target, Trophy, Download, Upload, Atom, BookOpen, Gauge, Shield, Sparkles, Waves, Zap } from "lucide-react";
import { loadJSON, saveJSON, useApp, useQ } from "../lib/app";
import { audio } from "../lib/audio";
import { makeMoonMaps } from "../lib/textures";
import { NebulaClouds, Planet, PlanetRings, STYLES, SceneCanvas, SpiralGalaxy, StarField, type PlanetStyle } from "../three/common";

type Kind = "earth" | "mars" | "jupiter" | "saturn" | "neptune" | "venus";
type ExplorerKind = "astronaut" | "stargazer" | "pilot";
type ShipKind = "scout" | "cruiser" | "comet";
interface ExplorerProfile { name: string; kind: ExplorerKind; color: string; ship: ShipKind; shipColor: string }
const DEFAULT_EXPLORER: ExplorerProfile = { name: "Stargazer", kind: "astronaut", color: "#8ce8e0", ship: "scout", shipColor: "#9d7bff" };
interface UPlanet { id: number; kind: Kind; size: number; orbit: number; speed: number; hue: number; ring: boolean; moon: boolean }
interface UState { name: string; stars: number; nebHue: number; nebI: number; galaxy: boolean; sunHue: number; sunSize: number; planets: UPlanet[] }
const DEFAULT: UState = { name: "My Little Universe", stars: 0.7, nebHue: 0.72, nebI: 0.6, galaxy: true, sunHue: 0, sunSize: 5, planets: [
  { id: 1, kind: "earth", size: 1.6, orbit: 16, speed: 0.25, hue: 0, ring: false, moon: true },
  { id: 2, kind: "mars", size: 1.1, orbit: 25, speed: 0.18, hue: 0, ring: false, moon: false },
  { id: 3, kind: "saturn", size: 3.2, orbit: 40, speed: 0.1, hue: 0, ring: true, moon: false },
] };
const KINDS: { k: Kind; label: string; color: string }[] = [
  { k: "earth", label: "Ocean", color: "#4aa0ff" }, { k: "mars", label: "Rocky", color: "#e0925a" }, { k: "jupiter", label: "Gas giant", color: "#e5c9a1" },
  { k: "saturn", label: "Ringed", color: "#efdcab" }, { k: "neptune", label: "Ice", color: "#5f8cff" }, { k: "venus", label: "Cloud", color: "#f0c98a" },
];
const shiftHex = (hex: string, h: number) => { const c = new THREE.Color(hex), o = { h: 0, s: 0, l: 0 }; c.getHSL(o); c.setHSL((((o.h + h) % 1) + 1) % 1, o.s, o.l); return "#" + c.getHexString(); };
const shiftStyle = (s: PlanetStyle, h: number): PlanetStyle => (h === 0 ? s : { ...s, c: s.c.map((x) => shiftHex(x, h)) as PlanetStyle["c"], atmo: shiftHex(s.atmo, h) });

function PNode({ p, selected, onPick }: { p: UPlanet; selected: boolean; onPick: () => void }) {
  const g = useRef<THREE.Group>(null!); const ang = useRef(p.id * 1.7); const moon = useRef<THREE.Mesh>(null!);
  const moonMaps = useMemo(() => makeMoonMaps(256), []);
  const q = useQ();
  const style = useMemo(() => shiftStyle(STYLES[p.kind], p.hue), [p.kind, p.hue]);
  const orbitGeo = useMemo(() => { const a: number[] = []; for (let i = 0; i < 128; i++) { const t = (i / 128) * 6.2832; a.push(Math.cos(t) * p.orbit, 0, Math.sin(t) * p.orbit); } const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); return gg; }, [p.orbit]);
  const sun = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, dt) => {
    ang.current += dt * p.speed; g.current.position.set(Math.cos(ang.current) * p.orbit, 0, Math.sin(ang.current) * p.orbit);
    if (moon.current) { const t = clock.elapsedTime * 1.2; moon.current.position.set(Math.cos(t) * (p.size + 1.2), 0.2, Math.sin(t) * (p.size + 1.2)); }
  });
  return (
    <>
      <lineLoop geometry={orbitGeo}><lineBasicMaterial color={selected ? "#fff" : "#8fa8ff"} transparent opacity={selected ? 0.5 : 0.14} depthWrite={false} /></lineLoop>
      <group ref={g}>
        <Planet key={p.kind + p.hue} style={style} radius={p.size} spin={0.25} tilt={0.3} sunAt={sun} seg={q.seg}>
          {p.ring && <PlanetRings inner={p.size * 1.4} outer={p.size * 2.3} tilt={0} colorA={shiftHex("#d8c49a", p.hue)} colorB={shiftHex("#8f7a58", p.hue)} />}
        </Planet>
        {p.moon && <mesh ref={moon}><sphereGeometry args={[Math.max(0.25, p.size * 0.22), 16, 12]} /><meshStandardMaterial map={moonMaps.color} bumpMap={moonMaps.bump} bumpScale={0.045} color="#edf0f6" roughness={1} /></mesh>}
        {selected && <mesh rotation={[Math.PI / 2, 0, 0]}><ringGeometry args={[p.size * 1.6, p.size * 1.68, 64]} /><meshBasicMaterial color="#ffd98a" transparent opacity={0.8} side={THREE.DoubleSide} /></mesh>}
        <mesh onClick={(e) => { e.stopPropagation(); if (e.delta < 5) onPick(); }} onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}>
          <sphereGeometry args={[Math.max(p.size * 1.5, 2), 10, 8]} /><meshBasicMaterial visible={false} />
        </mesh>
      </group>
    </>
  );
}


function ExplorerAvatar({ profile }: { profile: ExplorerProfile }) {
  const root = useRef<THREE.Group>(null!);
  const armL = useRef<THREE.Group>(null!);
  const armR = useRef<THREE.Group>(null!);
  const suit = profile.kind === "stargazer" ? "#34275f" : profile.kind === "pilot" ? "#263a58" : "#e7eaf2";
  useFrame(({ clock }) => {
    if (!root.current) return;
    root.current.position.y = -2.4 + Math.sin(clock.elapsedTime * 0.8) * 0.13;
    root.current.rotation.y = Math.sin(clock.elapsedTime * 0.35) * 0.12;
    if (armL.current) armL.current.rotation.z = Math.sin(clock.elapsedTime * 0.8) * 0.08 - 0.08;
    if (armR.current) armR.current.rotation.z = -Math.sin(clock.elapsedTime * 0.8) * 0.08 + 0.08;
  });
  return (
    <group ref={root} position={[0, -2.4, 9]} scale={1.65}>
      <mesh position={[0, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.35, 1.5, 0.18, 48]} /><meshStandardMaterial color="#17203a" metalness={0.65} roughness={0.3} /></mesh>
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[1.18, 0.035, 8, 48]} /><meshBasicMaterial color={profile.color} /></mesh>
      <mesh position={[0, 0.95, 0]} castShadow><capsuleGeometry args={[0.34, 0.68, 5, 12]} /><meshStandardMaterial color={suit} roughness={0.62} /></mesh>
      <mesh position={[0, 1.88, 0]} castShadow><sphereGeometry args={[0.36, 24, 20]} /><meshStandardMaterial color={profile.kind === "stargazer" ? "#44366e" : "#dfe4ef"} roughness={0.5} /></mesh>
      <mesh position={[0, 1.9, 0.25]} scale={[0.82, 0.72, 0.42]}><sphereGeometry args={[0.28, 24, 20]} /><meshPhysicalMaterial color={profile.color} emissive={profile.color} emissiveIntensity={0.16} metalness={0.48} roughness={0.16} clearcoat={1} /></mesh>
      <mesh position={[0, 0.92, 0.34]}><boxGeometry args={[0.24, 0.18, 0.045]} /><meshStandardMaterial color={profile.color} emissive={profile.color} emissiveIntensity={0.65} /></mesh>
      <group ref={armL} position={[-0.43, 1.22, 0]}><mesh position={[0, -0.24, 0]}><capsuleGeometry args={[0.11, 0.43, 4, 10]} /><meshStandardMaterial color={suit} /></mesh></group>
      <group ref={armR} position={[0.43, 1.22, 0]}><mesh position={[0, -0.24, 0]}><capsuleGeometry args={[0.11, 0.43, 4, 10]} /><meshStandardMaterial color={suit} /></mesh></group>
      <mesh position={[-0.16, 0.22, 0]}><capsuleGeometry args={[0.12, 0.42, 4, 10]} /><meshStandardMaterial color={suit} /></mesh>
      <mesh position={[0.16, 0.22, 0]}><capsuleGeometry args={[0.12, 0.42, 4, 10]} /><meshStandardMaterial color={suit} /></mesh>
      {profile.kind === "pilot" && <mesh position={[0.28, 2.3, 0]}><cylinderGeometry args={[0.025, 0.025, 0.42, 8]} /><meshStandardMaterial color={profile.color} emissive={profile.color} emissiveIntensity={0.7} /></mesh>}
      {profile.kind === "stargazer" && <mesh position={[0, 2.15, -0.05]}><coneGeometry args={[0.48, 0.5, 12]} /><meshStandardMaterial color="#231a48" roughness={0.9} /></mesh>}
      <pointLight position={[0, 2, 0.5]} color={profile.color} intensity={2.2} distance={6} />
    </group>
  );
}

/** A lightweight procedural ship: no external model downloads or texture dependencies. */
function ExplorerShip({ profile }: { profile: ExplorerProfile }) {
  const root = useRef<THREE.Group>(null!);
  const engine = useRef<THREE.Mesh>(null!);
  const cruiser = profile.ship === "cruiser";
  const comet = profile.ship === "comet";
  useFrame(({ clock }) => {
    if (!root.current) return;
    root.current.position.y = -2.6 + Math.sin(clock.elapsedTime * 0.9 + 1.2) * 0.16;
    root.current.rotation.y = Math.sin(clock.elapsedTime * 0.3) * 0.16;
    root.current.rotation.z = Math.sin(clock.elapsedTime * 0.65) * 0.025;
    if (engine.current) engine.current.scale.y = 0.8 + (Math.sin(clock.elapsedTime * 12) + 1) * 0.22;
  });
  const hull = comet ? "#e9f1ff" : cruiser ? "#c4d2e9" : "#9aa8c8";
  return (
    <group ref={root} position={[4.4, -2.6, 8.5]} rotation={[0.12, -0.42, 0.04]} scale={cruiser ? 1.25 : 1}>
      <mesh castShadow><coneGeometry args={[comet ? 0.55 : 0.72, cruiser ? 2.8 : 2.15, 8]} /><meshStandardMaterial color={hull} metalness={0.82} roughness={0.24} /></mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} position={[0, -0.28, 0]}><boxGeometry args={[cruiser ? 2.8 : 2.15, 0.12, 0.42]} /><meshStandardMaterial color={profile.shipColor} metalness={0.62} roughness={0.3} emissive={profile.shipColor} emissiveIntensity={0.16} /></mesh>
      <mesh position={[0, 0.48, 0.28]}><sphereGeometry args={[0.25, 16, 12]} /><meshPhysicalMaterial color={profile.shipColor} emissive={profile.shipColor} emissiveIntensity={0.5} metalness={0.3} roughness={0.12} clearcoat={1} /></mesh>
      <mesh ref={engine} position={[0, -1.08, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.2, comet ? 1.15 : 0.78, 16]} /><meshBasicMaterial color={profile.shipColor} transparent opacity={0.72} /></mesh>
      <mesh position={[0, -0.95, 0]}><torusGeometry args={[0.24, 0.035, 8, 24]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.8} /></mesh>
      {cruiser && <><mesh position={[-1.1, 0, 0]}><boxGeometry args={[0.9, 0.08, 0.3]} /><meshStandardMaterial color="#52627f" metalness={0.7} /></mesh><mesh position={[1.1, 0, 0]}><boxGeometry args={[0.9, 0.08, 0.3]} /><meshStandardMaterial color="#52627f" metalness={0.7} /></mesh></>}
      <pointLight position={[0, -1.35, 0]} color={profile.shipColor} intensity={2.4} distance={5} />
    </group>
  );
}


type FlightKeys = Record<string, boolean>;
function FlightScene({ color, ship }: { color: string; ship: ShipKind }) {
  const craft = useRef<THREE.Group>(null!);
  const velocity = useRef(new THREE.Vector3());
  const keys = useRef<FlightKeys>({});
  const [speed, setSpeed] = useState(0);
  const telemetryAt = useRef(0);
  useEffect(() => {
    const down = (e: KeyboardEvent) => { const k=e.key.toLowerCase(); if (["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright","q","e","shift"].includes(k)) { keys.current[k]=true; if(k.startsWith("arrow") || k===" ") e.preventDefault(); } };
    const up = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()]=false; };
    const blur = () => { keys.current={}; };
    window.addEventListener("keydown",down); window.addEventListener("keyup",up); window.addEventListener("blur",blur);
    return () => { window.removeEventListener("keydown",down); window.removeEventListener("keyup",up); window.removeEventListener("blur",blur); };
  }, []);
  useFrame(({ camera, clock }, dt) => {
    if (!craft.current) return;
    const k=keys.current, turn=1.25*dt, thrust=(k.shift?34:18)*dt;
    if(k.a||k.arrowleft) craft.current.rotation.y += turn;
    if(k.d||k.arrowright) craft.current.rotation.y -= turn;
    if(k.q) craft.current.rotation.x += turn*0.7;
    if(k.e) craft.current.rotation.x -= turn*0.7;
    if(k.w||k.arrowup) velocity.current.add(new THREE.Vector3(0,0,-thrust).applyQuaternion(craft.current.quaternion));
    if(k.s||k.arrowdown) velocity.current.add(new THREE.Vector3(0,0,thrust*0.65).applyQuaternion(craft.current.quaternion));
    velocity.current.multiplyScalar(Math.pow(0.985,dt*60));
    const max=k.shift?42:24; if(velocity.current.length()>max) velocity.current.setLength(max);
    craft.current.position.addScaledVector(velocity.current,dt);
    craft.current.position.x=THREE.MathUtils.clamp(craft.current.position.x,-240,240);
    craft.current.position.y=THREE.MathUtils.clamp(craft.current.position.y,-130,130);
    craft.current.position.z=THREE.MathUtils.clamp(craft.current.position.z,-360,120);
    const desired=new THREE.Vector3(0,5,15).applyQuaternion(craft.current.quaternion).add(craft.current.position);
    camera.position.lerp(desired,1-Math.pow(0.001,dt));
    const look=craft.current.position.clone().add(new THREE.Vector3(0,0,-18).applyQuaternion(craft.current.quaternion));
    camera.lookAt(look);
    if (clock.elapsedTime - telemetryAt.current > 0.18) { telemetryAt.current = clock.elapsedTime; setSpeed(Math.round(velocity.current.length()*3.6)); }
  });
  const wide=ship==="cruiser", sleek=ship==="comet";
  return <>
    <ambientLight intensity={0.55}/><pointLight position={[0,30,20]} intensity={220} color="#b9caff"/>
    <StarField count={5000} radius={1100} size={2.5}/>
    <NebulaClouds items={[{pos:[-150,80,-260],scale:340,color:"#7355d8",seed:81,opacity:.55},{pos:[180,-60,-420],scale:420,color:"#267e9c",seed:82,opacity:.4}]}/>
    <group ref={craft} position={[0,0,0]}>
      <mesh rotation={[-Math.PI/2,0,0]} castShadow><coneGeometry args={[sleek?.62:.78,wide?4.2:3.1,10]}/><meshStandardMaterial color={sleek?"#e8f2ff":"#aebbd2"} metalness={.85} roughness={.22}/></mesh>
      <mesh position={[0,0.08,.1]}><boxGeometry args={[wide?3.7:2.5,.18,.9]}/><meshStandardMaterial color={color} metalness={.65} roughness={.25} emissive={color} emissiveIntensity={.35}/></mesh>
      <mesh position={[0,.42,-.42]}><sphereGeometry args={[.43,20,16]}/><meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={.3} roughness={.12} metalness={.35} clearcoat={1}/></mesh>
      {[-.72,.72].map(x=><group key={x} position={[x,0,1.25]}><mesh rotation={[Math.PI,0,0]}><coneGeometry args={[.22,1.25,12]}/><meshBasicMaterial color={color} transparent opacity={.7}/></mesh><pointLight color={color} intensity={2.4} distance={8}/></group>)}
    </group>
    {Array.from({length:34},(_,i)=>{const a=i*2.399, r=35+(i%7)*23; return <mesh key={i} position={[Math.cos(a)*r,Math.sin(a*1.7)*35,-50-(i*29)%520]} rotation={[a,a*.7,0]}><dodecahedronGeometry args={[1.5+(i%4)*1.4,0]}/><meshStandardMaterial color={i%3===0?"#8d819f":"#555b70"} roughness={1}/></mesh>;})}
    <Html fullscreen style={{pointerEvents:"none"}}><div className="absolute left-4 top-4 rounded-2xl border border-white/15 bg-black/35 px-4 py-3 text-white backdrop-blur-md"><div className="text-[9px] tracking-[.35em] text-cyan-200 uppercase">Flight telemetry</div><div className="mt-1 font-display text-xl">{speed.toLocaleString()} <span className="text-xs text-white/50">km/h</span></div><div className="mt-1 text-[9px] tracking-widest text-white/45 uppercase">{ship} · deep space</div></div></Html>
  </>;
}

function StationScene({ color, onConsole, motion = true }: { color: string; onConsole: () => void; motion?: boolean }) {
  const ring = useRef<THREE.Group>(null!);
  const beacon = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }, dt) => {
    if (ring.current) ring.current.rotation.z += dt * 0.045;
    if (beacon.current) beacon.current.scale.setScalar(0.9 + Math.sin(clock.elapsedTime * 2.2) * 0.08);
  });
  return <>
    <color attach="background" args={["#020612"]}/><fog attach="fog" args={["#020612", 90, 620]}/>
    <ambientLight intensity={0.45}/><directionalLight position={[40,70,25]} intensity={2.1} color="#b8d7ff"/>
    <pointLight position={[0,0,0]} intensity={18} distance={90} color={color}/>
    <StarField count={4200} radius={1400} size={2.1}/>
    <NebulaClouds items={[{pos:[-180,90,-300],scale:360,color:"#5541a5",seed:301,opacity:.42},{pos:[230,-100,-420],scale:440,color:"#176b87",seed:302,opacity:.3}]}/>
    {/* central habitat */}
    <group position={[0,0,0]}>
      <mesh castShadow><cylinderGeometry args={[7.5,8.2,10,32,1,true]}/><meshPhysicalMaterial color="#253550" metalness={.82} roughness={.26} side={THREE.DoubleSide}/></mesh>
      <mesh position={[0,5.1,0]}><cylinderGeometry args={[7.8,7.8,.35,40]}/><meshStandardMaterial color="#9bb5d8" metalness={.8} roughness={.22} emissive="#1d385b" emissiveIntensity={.5}/></mesh>
      <mesh position={[0,-5.1,0]}><cylinderGeometry args={[8.2,8.2,.45,40]}/><meshStandardMaterial color="#7185a8" metalness={.8} roughness={.25}/></mesh>
      {Array.from({length:16},(_,i)=>{const a=i*Math.PI/8;return <group key={i} rotation={[0,a,0]}><mesh position={[0,0,7.65]}><boxGeometry args={[1.35,5.8,.25]}/><meshPhysicalMaterial color="#9cc8ed" metalness={.45} roughness={.12} transmission={.28} transparent opacity={.62}/></mesh><mesh position={[0,0,8.05]}><boxGeometry args={[1.48,6,.12]}/><meshStandardMaterial color="#b8d9f4" emissive={color} emissiveIntensity={.22}/></mesh></group>;})}
      <mesh ref={beacon} position={[0,6.2,0]}><octahedronGeometry args={[1.1,1]}/><meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={2.1} metalness={.3} roughness={.1}/></mesh>
      <pointLight position={[0,7,0]} color={color} intensity={6} distance={35}/>
      <group ref={ring}>
        <mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[19,.62,12,128]}/><meshStandardMaterial color="#a8b8d2" metalness={.9} roughness={.22}/></mesh>
        <mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[20.15,.12,8,128]}/><meshBasicMaterial color={color}/></mesh>
        {Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return <mesh key={i} position={[Math.cos(a)*19,0,Math.sin(a)*19]}><boxGeometry args={[2.2,1.2,4.5]}/><meshStandardMaterial color="#536a8c" metalness={.8} roughness={.3}/></mesh>;})}
      </group>
      {[-1,1].map(side=><group key={side} position={[side*27,0,0]}><mesh><boxGeometry args={[22,1.8,4.2]}/><meshStandardMaterial color="#435777" metalness={.78} roughness={.28}/></mesh><mesh position={[side*10,0,0]}><boxGeometry args={[3,5.5,7]}/><meshStandardMaterial color="#7187a9" metalness={.75}/></mesh><mesh position={[side*10,3.1,0]}><boxGeometry args={[2.6,.18,6.2]}/><meshBasicMaterial color={color}/></mesh></group>)}
      {/* docking pylons */}
      {Array.from({length:4},(_,i)=>{const a=i*Math.PI/2;return <group key={i} position={[Math.cos(a)*31,0,Math.sin(a)*31]} rotation={[0,-a,0]}><mesh><cylinderGeometry args={[1.2,1.8,13,8]}/><meshStandardMaterial color="#667c9f" metalness={.82}/></mesh><mesh position={[0,6.7,0]}><torusGeometry args={[2.2,.22,8,24]}/><meshBasicMaterial color={color}/></mesh></group>;})}
      {/* interactive mission console */}
      <group position={[0,-6.4,10]} onClick={(e)=>{e.stopPropagation();onConsole();}} onPointerOver={()=>{document.body.style.cursor="pointer";}} onPointerOut={()=>{document.body.style.cursor="";}}>
        <mesh><boxGeometry args={[5.8,1.4,2.1]}/><meshStandardMaterial color="#182743" metalness={.65} roughness={.24}/></mesh>
        <mesh position={[0,1.1,-.35]} rotation={[-.28,0,0]}><boxGeometry args={[4.8,1.8,.12]}/><meshPhysicalMaterial color="#51d7e9" emissive="#147caa" emissiveIntensity={1.2} transparent opacity={.82}/></mesh>
        <mesh position={[0,2.1,0]}><torusGeometry args={[1.1,.07,8,36]}/><meshBasicMaterial color={color}/></mesh>
        <pointLight position={[0,1.5,1]} color="#39d9ee" intensity={2} distance={10}/>
      </group>
    </group>
    <OrbitControls enablePan enableDamping minDistance={22} maxDistance={125} autoRotate={motion} autoRotateSpeed={.18}/>
    <Html fullscreen style={{pointerEvents:"none"}}><div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full border border-white/15 bg-black/45 px-5 py-2 text-center text-[9px] tracking-[.24em] text-cyan-100 uppercase backdrop-blur-xl">Drag to orbit · scroll to explore · click the glowing mission console</div></Html>
  </>;
}

function DeepSpaceScene({ color, motion = true }: { color: string; motion?: boolean }) {
  const disk = useRef<THREE.Group>(null!); const lens = useRef<THREE.Mesh>(null!);
  useFrame(({clock},dt)=>{ if(disk.current) disk.current.rotation.z += dt*.12; if(lens.current) lens.current.scale.setScalar(1+Math.sin(clock.elapsedTime*1.7)*.018); });
  return <>
    <color attach="background" args={["#01020a"]}/><fog attach="fog" args={["#01020a",180,1500]}/>
    <ambientLight intensity={.18}/><pointLight position={[0,0,-35]} color={color} intensity={5} distance={90}/><StarField count={6500} radius={1800} size={2.2}/>
    <NebulaClouds items={[{pos:[-220,100,-360],scale:460,color:"#6c3caa",seed:411,opacity:.5},{pos:[260,-120,-520],scale:540,color:"#176b8c",seed:412,opacity:.38}]}/>
    <group position={[0,0,-35]}>
      <mesh ref={lens} scale={[1,1,.55]}><sphereGeometry args={[10,48,32]}/><meshBasicMaterial color="#000005"/></mesh>
      <mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[10.8,.75,16,160]}/><meshBasicMaterial color="#ffb35c" transparent opacity={.95}/></mesh>
      <group ref={disk} rotation={[.22,.15,.18]}>
        {[0,1,2,3,4].map(i=><mesh key={i} rotation={[Math.PI/2,0,0]}><torusGeometry args={[13+i*2.1,.28+i*.035,10,160]}/><meshStandardMaterial color={["#ffb45f","#f36a9b","#9d7bff","#4fc9e7","#ffd98a"][i]} emissive={["#ff7a2f","#a83276","#5839ba","#16799c","#b77a28"][i]} emissiveIntensity={1.2-i*.12} metalness={.25} roughness={.24}/></mesh>)}
      </group>
      <pointLight position={[0,0,0]} color="#ff9d5c" intensity={28} distance={130}/>
      {Array.from({length:90},(_,i)=>{const a=i*2.399,r=28+(i%13)*5;return <mesh key={i} position={[Math.cos(a)*r,Math.sin(a*1.6)*7,Math.sin(a)*r]}><dodecahedronGeometry args={[.35+(i%4)*.22,0]}/><meshStandardMaterial color="#8d8ba9" emissive="#46376d" emissiveIntensity={.22} roughness={.85}/></mesh>;})}
    </group>
    <OrbitControls enableDamping minDistance={24} maxDistance={240} autoRotate={motion} autoRotateSpeed={.12}/>
    <Html fullscreen style={{pointerEvents:"none"}}><div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full border border-orange-200/20 bg-black/45 px-5 py-2 text-center text-[9px] tracking-[.22em] text-orange-100 uppercase backdrop-blur-xl">Deep-space anomaly · keep a safe distance · drag to orbit</div></Html>
  </>;
}

function CivilizationScene({ color, motion = true }: { color: string; motion?: boolean }) {
  const skyline=useRef<THREE.Group>(null!);
  useFrame(({clock})=>{if(skyline.current) skyline.current.rotation.y=Math.sin(clock.elapsedTime*.08)*.035;});
  const buildings=useMemo(()=>Array.from({length:52},(_,i)=>{const a=i*2.399,r=24+(i%5)*9;return {x:Math.cos(a)*r,z:Math.sin(a)*r,h:5+(i*7%17),w:2.5+(i%4)*.65,rot:a};}),[]);
  return <>
    <color attach="background" args={["#071024"]}/><fog attach="fog" args={["#071024",65,260]}/>
    <ambientLight intensity={.48}/><hemisphereLight args={["#9acbff","#17102d",1.15]}/><directionalLight position={[30,55,20]} intensity={2.4} color="#b6d9ff"/>
    <StarField count={1800} radius={600} size={1.7}/>
    <NebulaClouds items={[{pos:[-90,65,-170],scale:180,color:"#7548b8",seed:501,opacity:.35},{pos:[120,55,-220],scale:210,color:"#1a7d9b",seed:502,opacity:.3}]}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.3,0]}><circleGeometry args={[85,96]}/><meshStandardMaterial color="#101b32" metalness={.32} roughness={.65}/></mesh>
    <gridHelper args={[170,42,"#276078","#182746"]} position={[0,-.2,0]}/>
    <group ref={skyline}>
      {buildings.map((b,i)=><group key={i} position={[b.x,b.h/2,b.z]} rotation={[0,b.rot,0]}>
        <mesh castShadow><boxGeometry args={[b.w,b.h,b.w]}/><meshPhysicalMaterial color={i%4===0?"#405c7b":"#253b5a"} metalness={.72} roughness={.28} clearcoat={.7}/></mesh>
        {Array.from({length:Math.max(2,Math.floor(b.h/3))},(_,j)=><mesh key={j} position={[0,-b.h/2+1.5+j*2.6,b.w/2+.012]}><planeGeometry args={[b.w*.62,.55]}/><meshBasicMaterial color={i%3===0?"#ffb86b":color} transparent opacity={.82}/></mesh>)}
        <mesh position={[0,b.h/2+.35,0]}><cylinderGeometry args={[.12,.22,.7,8]}/><meshBasicMaterial color={color}/></mesh>
      </group>)}
      <mesh position={[0,12,0]}><cylinderGeometry args={[5,8,24,12]}/><meshPhysicalMaterial color="#6687a7" metalness={.75} roughness={.22} emissive="#163c65" emissiveIntensity={.4}/></mesh>
      <mesh position={[0,24,0]}><torusGeometry args={[8,.28,10,64]}/><meshBasicMaterial color={color}/></mesh>
      {Array.from({length:7},(_,i)=><mesh key={i} position={[Math.cos(i*.9)*13,1.2,Math.sin(i*.9)*13]}><sphereGeometry args={[1.3,12,10]}/><meshStandardMaterial color="#2d816f" emissive="#164f51" emissiveIntensity={.4}/></mesh>)}
    </group>
    <OrbitControls enableDamping minDistance={25} maxDistance={150} target={[0,8,0]} autoRotate={motion} autoRotateSpeed={.1}/>
    <Html fullscreen style={{pointerEvents:"none"}}><div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full border border-cyan-200/20 bg-black/45 px-5 py-2 text-center text-[9px] tracking-[.22em] text-cyan-100 uppercase backdrop-blur-xl">First contact city · explore the skyline</div></Html>
  </>;
}

function RacingScene({ color, onLap, motion = true }: { color: string; onLap: () => void; motion?: boolean }) {
  const ship=useRef<THREE.Group>(null!); const track=useRef<THREE.Group>(null!);
  const keys=useRef<Record<string,boolean>>({}); const progress=useRef(0); const lane=useRef(0); const lastHud=useRef(0);
  const [speed,setSpeed]=useState(0); const [lap,setLap]=useState(0);
  useEffect(()=>{
    const down=(e:KeyboardEvent)=>{const k=e.key.toLowerCase();if(["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright"].includes(k)){keys.current[k]=true;e.preventDefault();}};
    const up=(e:KeyboardEvent)=>{keys.current[e.key.toLowerCase()]=false;}; const blur=()=>{keys.current={};};
    window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",blur);
    return()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",blur);};
  },[]);
  useFrame(({clock},dt)=>{
    const k=keys.current; const boost=k.w||k.arrowup; const brake=k.s||k.arrowdown;
    const pace=boost?1.35:brake?.38:.78; progress.current+=dt*pace;
    if(k.a||k.arrowleft)lane.current=Math.max(-5,lane.current-dt*12);if(k.d||k.arrowright)lane.current=Math.min(5,lane.current+dt*12);
    if(!k.a&&!k.arrowleft&&!k.d&&!k.arrowright)lane.current*=Math.pow(.94,dt*60);
    if(progress.current>=Math.PI*2){progress.current-=Math.PI*2;setLap(v=>v+1);onLap();}
    const a=progress.current; const radius=29+lane.current;
    if(track.current)track.current.rotation.z=Math.sin(clock.elapsedTime*.13)*.025;
    if(ship.current){ship.current.position.set(Math.cos(a)*radius,Math.sin(a*2)*2.4,Math.sin(a)*radius);ship.current.rotation.y=-a;ship.current.rotation.z=-lane.current*.035;}
    if(clock.elapsedTime-lastHud.current>.15){lastHud.current=clock.elapsedTime;setSpeed(Math.round((boost?1180:brake?340:720)+Math.abs(lane.current)*18));}
  });
  const gates=Array.from({length:12},(_,i)=>{const a=i*Math.PI/6;return [Math.cos(a)*29,Math.sin(a*2)*3,Math.sin(a)*29] as [number,number,number];});
  return <>
    <color attach="background" args={["#02040d"]}/><ambientLight intensity={.3}/><pointLight position={[0,35,0]} color={color} intensity={120}/><StarField count={3400} radius={850}/>
    <NebulaClouds items={[{pos:[-120,40,-180],scale:240,color:"#773caa",seed:601,opacity:.4},{pos:[140,-40,-260],scale:260,color:"#146b91",seed:602,opacity:.32}]}/>
    <group ref={track}>
      <mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[29,1.15,12,160]}/><meshStandardMaterial color="#293b5a" metalness={.8} roughness={.26}/></mesh>
      <mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[31,.12,8,160]}/><meshBasicMaterial color={color}/></mesh>
      {gates.map((pos,i)=><group key={i} position={pos}><mesh><torusGeometry args={[4.3,.22,10,40]}/><meshBasicMaterial color={i%2?"#8b7bff":"#58e4e0"}/></mesh><pointLight color={color} intensity={1.3} distance={10}/></group>)}
      {Array.from({length:46},(_,i)=>{const a=i*2.399,r=44+(i%6)*8;return <mesh key={i} position={[Math.cos(a)*r,Math.sin(a*1.4)*18,Math.sin(a)*r]}><dodecahedronGeometry args={[1+(i%3),0]}/><meshStandardMaterial color="#59647d" roughness={.9}/></mesh>;})}
    </group>
    <group ref={ship}>
      <mesh rotation={[-Math.PI/2,0,0]} castShadow><coneGeometry args={[1.1,4.4,10]}/><meshStandardMaterial color="#d8e6fa" metalness={.82} roughness={.2}/></mesh>
      <mesh position={[0,.3,.1]}><boxGeometry args={[3.3,.22,1]}/><meshStandardMaterial color={color} metalness={.5} emissive={color} emissiveIntensity={.8}/></mesh>
      <mesh position={[0,.5,-1.7]}><coneGeometry args={[.42,2.2,12]}/><meshBasicMaterial color="#52d8ff" transparent opacity={.75}/></mesh>
    </group>
    <Html fullscreen style={{pointerEvents:"none"}}><div className="absolute left-4 top-4 rounded-2xl border border-white/15 bg-black/45 px-4 py-3 backdrop-blur-xl"><div className="text-[9px] tracking-[.3em] text-cyan-200 uppercase">Cosmic race · lap {lap+1}</div><div className="mt-1 font-display text-2xl">{speed.toLocaleString()} <span className="text-xs text-white/45">km/h</span></div><div className="text-[9px] text-white/45">W / ↑ accelerate · S / ↓ brake · A / D change lane</div></div></Html>
    <OrbitControls enableDamping minDistance={28} maxDistance={120} autoRotate={motion} autoRotateSpeed={.16}/>
  </>;
}

function AlienCreature({ index, onDiscover }: { index: number; onDiscover: () => void }) {
  const root = useRef<THREE.Group>(null!);
  const glow = useRef<THREE.Mesh>(null!);
  const x = Math.sin(index*17.2)*105, z = Math.cos(index*12.8)*105;
  useFrame(({clock})=>{if(root.current){root.current.position.y=2+Math.sin(clock.elapsedTime*1.3+index)*.65;root.current.rotation.y=clock.elapsedTime*.28+index;}if(glow.current)glow.current.scale.setScalar(1+Math.sin(clock.elapsedTime*2+index)*.12);});
  const hues = ["#8fffd7","#ff9ed2","#bca2ff"];
  const c = hues[index%hues.length];
  return <group ref={root} position={[x,2,z]}>
    <mesh onClick={(e)=>{e.stopPropagation();onDiscover();}} onPointerOver={()=>{document.body.style.cursor="pointer";}} onPointerOut={()=>{document.body.style.cursor="";}}>
      <sphereGeometry args={[3.4,18,14]}/><meshBasicMaterial transparent opacity={0} depthWrite={false}/>
    </mesh>
    <mesh position={[0,.6,0]} scale={[1.05,1.2,.9]} castShadow><icosahedronGeometry args={[1.35,1]}/><meshPhysicalMaterial color={c} emissive={c} emissiveIntensity={.34} roughness={.28} metalness={.18} clearcoat={1}/></mesh>
    <mesh position={[0,2.1,.15]}><sphereGeometry args={[.85,18,14]}/><meshPhysicalMaterial color="#172a42" emissive={c} emissiveIntensity={.3} roughness={.12} clearcoat={1}/></mesh>
    {[-1,1].map(side=><group key={side} position={[side*1.2,.1,0]} rotation={[0,0,side*.3]}><mesh position={[side*.48,-.45,0]}><capsuleGeometry args={[.18,.95,4,8]}/><meshStandardMaterial color={c} emissive={c} emissiveIntensity={.22}/></mesh><mesh position={[side*.65,-1.05,0]}><sphereGeometry args={[.25,10,8]}/><meshStandardMaterial color="#172a42"/></mesh></group>)}
    {[-.32,.32].map((eye)=><mesh key={eye} position={[eye,2.15,.88]}><sphereGeometry args={[.12,12,10]}/><meshBasicMaterial color="#ffffff"/></mesh>)}
    <mesh ref={glow} position={[0,-1.3,0]}><torusGeometry args={[1.6,.06,8,32]}/><meshBasicMaterial color={c} transparent opacity={.75}/></mesh>
    <pointLight position={[0,1,0]} color={c} intensity={2.2} distance={14}/>
  </group>;
}

function SurfaceScene({ color, kind, onMissionEvent }: { color: string; kind: Kind; onMissionEvent: (event: "crystal" | "lifeform") => void }) {
  const { discover } = useApp();
  const explorer=useRef<THREE.Group>(null!); const keys=useRef<Record<string,boolean>>({});
  const terrain=useMemo(()=>{const g=new THREE.PlaneGeometry(520,520,100,100);g.rotateX(-Math.PI/2);const a=g.attributes.position as THREE.BufferAttribute;for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i);const h=Math.sin(x*.035)*2.8+Math.cos(z*.027)*3.4+Math.sin((x+z)*.012)*5+Math.cos(Math.hypot(x,z)*.045)*2;a.setY(i,h);}g.computeVertexNormals();return g;},[]);
  useEffect(()=>{const d=(e:KeyboardEvent)=>{keys.current[e.key.toLowerCase()]=true;},u=(e:KeyboardEvent)=>{keys.current[e.key.toLowerCase()]=false;},b=()=>{keys.current={};};window.addEventListener("keydown",d);window.addEventListener("keyup",u);window.addEventListener("blur",b);return()=>{window.removeEventListener("keydown",d);window.removeEventListener("keyup",u);window.removeEventListener("blur",b);};},[]);
  useFrame(({camera},dt)=>{if(!explorer.current)return;const k=keys.current;const dir=new THREE.Vector3((k.a||k.arrowleft?-1:0)+(k.d||k.arrowright?1:0),0,(k.w||k.arrowup?-1:0)+(k.s||k.arrowdown?1:0));if(dir.lengthSq()){dir.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),explorer.current.rotation.y);explorer.current.position.addScaledVector(dir,dt*15);explorer.current.rotation.y=Math.atan2(dir.x,dir.z)+Math.PI;}explorer.current.position.x=THREE.MathUtils.clamp(explorer.current.position.x,-210,210);explorer.current.position.z=THREE.MathUtils.clamp(explorer.current.position.z,-210,210);const target=explorer.current.position.clone().add(new THREE.Vector3(0,7,13).applyAxisAngle(new THREE.Vector3(0,1,0),explorer.current.rotation.y));camera.position.lerp(target,1-Math.pow(.001,dt));camera.lookAt(explorer.current.position.x,explorer.current.position.y+2,explorer.current.position.z);});
  const rockColor=kind==="mars"?"#9c5b48":kind==="earth"?"#687b73":kind==="venus"?"#a98a58":kind==="neptune"?"#526c91":"#827c72";
  return <><color attach="background" args={["#090d19"]}/><fog attach="fog" args={["#090d19",70,390]}/><ambientLight intensity={.5}/><directionalLight position={[80,100,30]} intensity={2.1} color={color}/><StarField count={1800} radius={900} size={1.7}/>
    <mesh geometry={terrain} receiveShadow><meshStandardMaterial color={rockColor} roughness={.96} metalness={.05}/></mesh>
    {Array.from({length:70},(_,i)=>{const x=Math.sin(i*91.7)*205,z=Math.cos(i*47.3)*205,s=.8+(i%6)*.65;return <mesh key={i} position={[x,s*.42,z]} rotation={[i*.17,i*.31,i*.12]} scale={[s,s*(.7+(i%3)*.2),s]} castShadow><dodecahedronGeometry args={[1,1]}/><meshStandardMaterial color={i%5===0?color:rockColor} emissive={i%5===0?color:"#000000"} emissiveIntensity={i%5===0?.12:0} roughness={1}/></mesh>;})}
    {Array.from({length:12},(_,i)=>{const x=Math.sin(i*17.2)*125,z=Math.cos(i*12.8)*125;return <group key={i} position={[x,1,z]}><mesh onClick={(e)=>{e.stopPropagation();const fresh=discover(`surface-${kind}-${i}`,`Luminous ${kind} crystal`,`A rare energy formation discovered on your ${kind} expedition.`); if(fresh)onMissionEvent("crystal");}} onPointerOver={()=>{document.body.style.cursor="pointer";}} onPointerOut={()=>{document.body.style.cursor="";}}><cylinderGeometry args={[.08,.2,2.5+(i%4),6]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.2}/></mesh><mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[.55,.025,6,24]}/><meshBasicMaterial color={color} transparent opacity={.65}/></mesh><pointLight color={color} intensity={1.1} distance={13}/></group>;})}
    {Array.from({length:34},(_,i)=>{const x=Math.sin(i*12.7)*175,z=Math.cos(i*8.3)*175,h=2.5+(i%5)*1.15,c=["#63d9bb","#9d7bff","#ff9ed2"][i%3];return <group key={`flora-${i}`} position={[x,0,z]} rotation={[0,i*.73,0]}><mesh position={[0,h/2,0]}><cylinderGeometry args={[.12,.24,h,7]}/><meshStandardMaterial color="#263d43" roughness={.9}/></mesh>{[0,1,2].map(j=><mesh key={j} position={[Math.sin(j*2.1)*.75,h*.65+j*.35,Math.cos(j*2.1)*.75]} rotation={[0,0,(j-1)*.45]}><sphereGeometry args={[.48,10,8]}/><meshPhysicalMaterial color={c} emissive={c} emissiveIntensity={.75} roughness={.22}/></mesh>)}<pointLight position={[0,h,0]} color={c} intensity={.45} distance={7}/></group>;})}
    {Array.from({length:3},(_,i)=><AlienCreature key={`life-${i}`} index={i+1} onDiscover={()=>{const fresh=discover(`lifeform-${kind}-${i}`,`Unknown ${kind} lifeform`,`You documented a living organism on this world.`);if(fresh)onMissionEvent("lifeform");}}/>)}
    <group ref={explorer} position={[0,5.4,0]}><mesh position={[0,1.15,0]}><capsuleGeometry args={[.42,.9,5,12]}/><meshStandardMaterial color="#dce4f4" roughness={.6}/></mesh><mesh position={[0,2.1,0]}><sphereGeometry args={[.42,20,16]}/><meshPhysicalMaterial color={color} emissive={color} emissiveIntensity={.25} roughness={.15} clearcoat={1}/></mesh><pointLight position={[0,2,0]} color={color} intensity={1.6} distance={9}/></group>
  </>;
}

function TouchKeys({ keys }: { keys: string[] }) { return <div className="pointer-events-auto fixed bottom-24 left-1/2 z-30 flex -translate-x-1/2 gap-2 sm:hidden">{keys.map(k=><button key={k} className="glass h-12 w-12 rounded-2xl text-sm uppercase" onPointerDown={(e)=>{e.currentTarget.setPointerCapture(e.pointerId);window.dispatchEvent(new KeyboardEvent("keydown",{key:k,bubbles:true}));}} onPointerUp={()=>window.dispatchEvent(new KeyboardEvent("keyup",{key:k,bubbles:true}))} onPointerCancel={()=>window.dispatchEvent(new KeyboardEvent("keyup",{key:k,bubbles:true}))}>{k}</button>)}</div>; }

function Slider({ label, value, min, max, step = 0.01, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <div className="mb-1.5 flex justify-between text-[10px] tracking-[0.25em] text-white/55 uppercase"><span>{label}</span><span>{value.toFixed(step < 0.1 ? 2 : 1)}</span></div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} aria-label={label} />
    </label>
  );
}

export default function Universe() {
  const { photo, notify, found } = useApp();
  const q = useQ();
  const [u, setU] = useState<UState>(() => loadJSON("uranophile.universe", DEFAULT));
  const [profile, setProfile] = useState<ExplorerProfile>(() => ({ ...DEFAULT_EXPLORER, ...loadJSON<Partial<ExplorerProfile>>("uranophile.explorer", {}) }));
  const [sel, setSel] = useState<number | null>(null);
  const [open, setOpen] = useState(true);
  const [mode, setMode] = useState<"orbit" | "flight" | "surface" | "station" | "deep" | "city" | "race">("orbit");
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  type MissionState = { station: boolean; flight: boolean; landing: boolean; crystals: number; lifeforms: number };
  const [missionState, setMissionState] = useState<MissionState>(() => loadJSON("uranophile.missions.v22", { station:false, flight:false, landing:false, crystals:0, lifeforms:0 }));
  const [achievements, setAchievements] = useState<string[]>(() => loadJSON("uranophile.achievements.v22", []));
  const [savedSystems, setSavedSystems] = useState<{id:string;name:string;state:UState}[]>(() => loadJSON("uranophile.systems", []));
  const [showSystems, setShowSystems] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [storyChapter, setStoryChapter] = useState<number>(() => loadJSON("uranophile.story.chapter", 0));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quality, setQuality] = useState<"balanced"|"cinematic">(() => loadJSON("uranophile.visual.quality", "cinematic"));
  const [motion, setMotion] = useState<boolean>(() => loadJSON("uranophile.visual.motion", true));
  const [survival, setSurvival] = useState(() => loadJSON("uranophile.survival", { oxygen:100, suit:100, samples:0 }));
  const [raceBest, setRaceBest] = useState<number>(() => loadJSON("uranophile.race.best", 0));
  const [systemName, setSystemName] = useState("");
  useEffect(() => { saveJSON("uranophile.universe", u); }, [u]);
  useEffect(() => { saveJSON("uranophile.explorer", profile); }, [profile]);
  useEffect(() => { saveJSON("uranophile.missions.v22", missionState); }, [missionState]);
  useEffect(() => { saveJSON("uranophile.achievements.v22", achievements); }, [achievements]);
  useEffect(() => { saveJSON("uranophile.story.chapter", storyChapter); }, [storyChapter]);
  useEffect(() => { saveJSON("uranophile.visual.quality", quality); saveJSON("uranophile.visual.motion", motion); }, [quality,motion]);
  useEffect(() => { saveJSON("uranophile.survival", survival); }, [survival]);
  useEffect(() => { saveJSON("uranophile.race.best", raceBest); }, [raceBest]);
  const missionEvent = (event: "crystal" | "lifeform") => { setMissionState((m) => event === "crystal" ? { ...m, crystals: m.crystals + 1 } : { ...m, lifeforms: m.lifeforms + 1 }); setSurvival((v:any)=>({...v, samples:(v.samples||0)+1, oxygen:Math.max(0,v.oxygen-2), suit:Math.max(0,v.suit-1)})); };
  const missionList = [
    { id:"station", title:"Welcome Aboard", detail:"Visit the orbital space station.", done:missionState.station },
    { id:"flight", title:"Pilot's First Journey", detail:"Take your personal ship into deep space.", done:missionState.flight },
    { id:"landing", title:"A New World", detail:"Land on any planet and begin an expedition.", done:missionState.landing },
    { id:"crystals", title:"Energy Prospector", detail:"Collect 3 luminous crystals.", done:missionState.crystals>=3, progress:Math.min(3,missionState.crystals), total:3 },
    { id:"lifeforms", title:"First Contact", detail:"Document 2 alien lifeforms.", done:missionState.lifeforms>=2, progress:Math.min(2,missionState.lifeforms), total:2 },
  ];
  useEffect(() => {
    const newly = missionList.filter((m) => m.done && !achievements.includes(m.id)).map((m) => m.id);
    if (newly.length) { setAchievements((a) => [...a, ...newly]); notify("Achievement unlocked", missionList.find((m) => m.id === newly[0])?.title); }
  }, [missionState]);
  useEffect(() => { audio.setScene("universe"); }, []);
  const sunStyle = useMemo(() => shiftStyle(STYLES.sun, u.sunHue), [u.sunHue]);
  const set = (p: Partial<UState>) => setU((s) => ({ ...s, ...p }));
  const upd = (id: number, p: Partial<UPlanet>) => setU((s) => ({ ...s, planets: s.planets.map((x) => (x.id === id ? { ...x, ...p } : x)) }));
  const add = (k: Kind) => {
    if (u.planets.length >= 8) { notify("A full orrery", "Eight planets is the limit — remove one to add another."); return; }
    const id = Date.now() % 1e9; const last = u.planets.reduce((m, p) => Math.max(m, p.orbit), 8);
    set({ planets: [...u.planets, { id, kind: k, size: k === "jupiter" || k === "saturn" ? 3 : 1.5, orbit: Math.min(70, last + 9), speed: 0.2, hue: 0, ring: k === "saturn", moon: false }] }); setSel(id); audio.sfx("collect");
  };
  const rnd = () => {
    const kinds = KINDS.map((k) => k.k); const n = 3 + Math.floor(Math.random() * 5);
    set({ stars: 0.4 + Math.random() * 0.6, nebHue: Math.random(), nebI: 0.3 + Math.random() * 0.6, sunHue: (Math.random() - 0.5) * 0.4, sunSize: 3.5 + Math.random() * 4, name: "Wandering Cosmos",
      planets: Array.from({ length: n }, (_, i) => { const k = kinds[Math.floor(Math.random() * kinds.length)]; return { id: i + 1, kind: k, size: 0.9 + Math.random() * 2.4, orbit: 13 + i * 9 + Math.random() * 3, speed: 0.08 + Math.random() * 0.3, hue: Math.random() < 0.5 ? 0 : Math.random(), ring: k === "saturn" || Math.random() < 0.15, moon: Math.random() < 0.4 }; }) });
    setSel(null); audio.sfx("wish");
  };
  const cur = u.planets.find((p) => p.id === sel);
  const saveSystem = () => {
    const name = (systemName.trim() || u.name || "My Universe").slice(0,30);
    const entry = { id: String(Date.now()), name, state: { ...u, name } };
    const next = [entry, ...savedSystems].slice(0,8);
    setSavedSystems(next); saveJSON("uranophile.systems", next); setSystemName(""); notify("Universe archived", `${name} is saved in your personal system library.`);
  };
  const loadSystem = (entry: {id:string;name:string;state:UState}) => { setU(entry.state); setSel(null); setMode("orbit"); setShowSystems(false); notify("Universe restored", `${entry.name} is ready to explore.`); };
  const deleteSystem = (id:string) => { const next=savedSystems.filter(x=>x.id!==id); setSavedSystems(next); saveJSON("uranophile.systems",next); };
  const exportProgress = () => {
    const payload = { version: 1, exportedAt: new Date().toISOString(), universe: u, explorer: profile, systems: savedSystems, missions: missionState, achievements, storyChapter, survival, raceBest, local: { found: loadJSON<string[]>("uranophile.found", []), portals: loadJSON<string[]>("uranophile.portals", []), visited: loadJSON<string[]>("uranophile.visited.v35", ["home"]), journalFavorites: loadJSON<string[]>("uranophile.journal.favorites.v36", []), journalNotes: loadJSON<Array<{id:string;text:string;createdAt:string}>>("uranophile.journal.notes.v36", []), introVolume: loadJSON<number>("uranophile.audio.intro.v38", 0.38), ambienceVolume: loadJSON<number>("uranophile.audio.ambience.v38", 0.72), sfxVolume: loadJSON<number>("uranophile.audio.sfx.v38", 0.38) } };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "uranophile-explorer-backup.json"; a.click(); URL.revokeObjectURL(url); notify("Explorer backup created", "Your local universe data has been exported.");
  };
  const importProgress = async (file?: File) => {
    if (!file) return;
    try { const data = JSON.parse(await file.text()); if (data.version !== 1 || !data.universe || !data.explorer) throw new Error("Invalid backup");
      setU(data.universe); setProfile({ ...DEFAULT_EXPLORER, ...data.explorer }); if (Array.isArray(data.systems)) { const restoredSystems = data.systems.slice(0,8); setSavedSystems(restoredSystems); saveJSON("uranophile.systems", restoredSystems); } if (data.missions) setMissionState(data.missions); if (Array.isArray(data.achievements)) setAchievements(data.achievements); if(Number.isFinite(data.storyChapter)) setStoryChapter(data.storyChapter); if(data.survival) setSurvival(data.survival); if(Number.isFinite(data.raceBest)) setRaceBest(data.raceBest); if(data.local && typeof data.local === "object") { const local = data.local; if(Array.isArray(local.found)) saveJSON("uranophile.found", local.found); if(Array.isArray(local.portals)) saveJSON("uranophile.portals", local.portals); if(Array.isArray(local.visited)) saveJSON("uranophile.visited.v35", local.visited); if(Array.isArray(local.journalFavorites)) saveJSON("uranophile.journal.favorites.v36", local.journalFavorites); if(Array.isArray(local.journalNotes)) saveJSON("uranophile.journal.notes.v36", local.journalNotes); if(Number.isFinite(local.introVolume)) saveJSON("uranophile.audio.intro.v38", local.introVolume); if(Number.isFinite(local.ambienceVolume)) saveJSON("uranophile.audio.ambience.v38", local.ambienceVolume); if(Number.isFinite(local.sfxVolume)) saveJSON("uranophile.audio.sfx.v38", local.sfxVolume); window.dispatchEvent(new Event("uranophile:restore-local-state")); } notify("Universe restored", "Your explorer, journal, discoveries and preferences have been restored.");
    } catch { notify("Backup not recognised", "Choose a valid URANOPHILE explorer backup JSON file."); }
  };
  const nebC = useMemo(() => [new THREE.Color().setHSL(u.nebHue, 0.75, 0.5), new THREE.Color().setHSL(u.nebHue + 0.15, 0.75, 0.5), new THREE.Color().setHSL(u.nebHue + 0.5, 0.65, 0.5)].map((c) => "#" + c.getHexString()), [u.nebHue]);
  const sunPos = useMemo(() => new THREE.Vector3(), []);
  void sunPos;

  return (
    <div className="absolute inset-0">
      <SceneCanvas camera={mode === "flight" ? { position: [0, 5, 15], fov: 68, far: 1600 } : mode === "surface" ? { position: [0, 7, 13], fov: 64, far: 1200 } : mode === "station" ? { position: [55, 32, 68], fov: 54, far: 1800 } : mode === "deep" ? { position: [0, 28, 100], fov: 54, far: 2200 } : mode === "city" ? { position: [65, 35, 80], fov: 52, far: 900 } : mode === "race" ? { position: [0, 45, 95], fov: 58, far: 1000 } : { position: [0, 38, 62], fov: 50, far: 4000 }}>
        {mode === "flight" ? <FlightScene color={profile.shipColor} ship={profile.ship} /> : mode === "surface" ? <SurfaceScene color={cur ? shiftHex(STYLES[cur.kind].atmo,cur.hue) : "#8ce8e0"} kind={cur?.kind || "earth"} onMissionEvent={missionEvent} /> : mode === "station" ? <StationScene color={profile.shipColor} motion={motion} onConsole={()=>{notify("Mission control", "Your station console is online. Check the mission log for your next expedition.");}} /> : mode === "deep" ? <DeepSpaceScene color={profile.shipColor} motion={motion}/> : mode === "city" ? <CivilizationScene color={profile.shipColor} motion={motion}/> : mode === "race" ? <RacingScene color={profile.shipColor} motion={motion} onLap={()=>setRaceBest((b)=>b+1)}/> : <>
          <color attach="background" args={["#02030a"]} />
          <ambientLight intensity={0.15} /><pointLight intensity={700} decay={1.2} color="#fff0d8" />
          <StarField count={Math.round(q.stars * u.stars * (quality === "cinematic" ? 1 : 0.55))} radius={1500} />
          {u.galaxy && <group position={[0, -120, -700]} rotation={[0.6, 0.2, 0.1]}><SpiralGalaxy count={q.galaxy} radius={420} size={4} speed={0.03} outer={nebC[1]} mid={nebC[0]} /></group>}
          <NebulaClouds items={[{ pos: [-300, 90, -450], scale: 800, color: nebC[0], seed: 61, opacity: 0.55 * u.nebI }, { pos: [350, -60, -500], scale: 850, color: nebC[1], seed: 63, opacity: 0.45 * u.nebI }, { pos: [0, 250, -600], scale: 900, color: nebC[2], seed: 65, opacity: 0.35 * u.nebI }]} />
          <Planet key={"sun" + u.sunHue} style={sunStyle} radius={u.sunSize} spin={0.03} />
          {u.planets.map((p) => <PNode key={p.id} p={p} selected={sel === p.id} onPick={() => { setSel(p.id); setOpen(true); }} />)}
          <ExplorerAvatar profile={profile} /><ExplorerShip profile={profile} />
          <OrbitControls enablePan={false} enableDamping minDistance={14} maxDistance={400} autoRotate={motion} autoRotateSpeed={0.25} />
        </>}
      </SceneCanvas>

      {!photo && (
        <>
          <div className="pointer-events-none absolute left-4 top-20 z-10 sm:left-10 sm:top-28">
            <div className="font-display text-[11px] tracking-[0.5em] text-[#ff9ed2] uppercase">{mode === "flight" ? "Pilot your personal craft" : mode === "surface" ? "Planetary expedition" : mode === "station" ? "Your orbital home" : mode === "deep" ? "Beyond the event horizon" : mode === "city" ? "A civilization among the stars" : mode === "race" ? "Cosmic velocity challenge" : "Your pocket cosmos"}</div>
            <h1 className="mt-2 font-display text-3xl tracking-[0.1em] sm:text-5xl">{mode === "flight" ? <>SPACE <span className="text-gradient">FLIGHT</span></> : mode === "surface" ? <>PLANET <span className="text-gradient">SURFACE</span></> : mode === "station" ? <>COSMIC <span className="text-gradient">STATION</span></> : mode === "deep" ? <>DEEP <span className="text-gradient">SPACE</span></> : mode === "city" ? <>ALIEN <span className="text-gradient">CIVILIZATION</span></> : mode === "race" ? <>COSMIC <span className="text-gradient">RACING</span></> : <>MY <span className="text-gradient">UNIVERSE</span></>}</h1>
            <p className="mt-2 max-w-[260px] truncate font-serif text-xl italic text-white/70 sm:max-w-sm">{u.name}</p>
            <p className="mt-1 text-[9px] tracking-[0.24em] text-[#ff9ed2]/75 uppercase">Explorer · {profile.name || "Stargazer"}</p>
          </div>

          <div className="pointer-events-auto absolute left-4 top-[190px] z-20 flex max-w-[calc(100vw-2rem)] flex-wrap gap-2 sm:left-10 sm:top-[230px]">
            <button onClick={()=>setMode("orbit")} className={`chip flex items-center gap-2 rounded-full px-4 py-2 text-[9px] tracking-[.18em] uppercase ${mode==="orbit"?"active":""}`}><Globe2 size={13}/> Orbit</button>
            <button onClick={()=>{setMode("flight");setMissionState(m=>({...m,flight:true}));}} className={`chip flex items-center gap-2 rounded-full px-4 py-2 text-[9px] tracking-[.18em] uppercase ${mode==="flight"?"active":""}`}><Rocket size={13}/> Flight</button>
            <button onClick={()=>{setMode("station");setMissionState(m=>({...m,station:true}));}} className={`chip flex items-center gap-2 rounded-full px-4 py-2 text-[9px] tracking-[.18em] uppercase ${mode==="station"?"active":""}`}><Building2 size={13}/> Station</button>
            <button onClick={()=>setMode("deep")} className={`chip flex items-center gap-2 rounded-full px-4 py-2 text-[9px] tracking-[.18em] uppercase ${mode==="deep"?"active":""}`}><Atom size={13}/> Deep space</button>
            <button onClick={()=>setMode("city")} className={`chip flex items-center gap-2 rounded-full px-4 py-2 text-[9px] tracking-[.18em] uppercase ${mode==="city"?"active":""}`}><Sparkles size={13}/> Civilization</button>
            <button onClick={()=>setMode("race")} className={`chip flex items-center gap-2 rounded-full px-4 py-2 text-[9px] tracking-[.18em] uppercase ${mode==="race"?"active":""}`}><Gauge size={13}/> Race</button>
            <button onClick={()=>setStoryOpen(v=>!v)} className={`chip flex items-center gap-2 rounded-full px-4 py-2 text-[9px] tracking-[.18em] uppercase ${storyOpen?"active":""}`}><BookOpen size={13}/> Story</button>
            <button onClick={()=>setSettingsOpen(v=>!v)} className={`chip flex items-center gap-2 rounded-full px-4 py-2 text-[9px] tracking-[.18em] uppercase ${settingsOpen?"active":""}`}><Zap size={13}/> Immersion</button>
            <button onClick={()=>setMissionsOpen(v=>!v)} className={`chip flex items-center gap-2 rounded-full px-4 py-2 text-[9px] tracking-[.18em] uppercase ${missionsOpen?"active":""}`}><Target size={13}/> Missions</button>
            <button onClick={()=>setAchievementsOpen(v=>!v)} className={`chip flex items-center gap-2 rounded-full px-4 py-2 text-[9px] tracking-[.18em] uppercase ${achievementsOpen?"active":""}`}><Trophy size={13}/> Awards {achievements.length}</button>
            {cur && <button onClick={()=>setMode("surface")} className={`chip flex items-center gap-2 rounded-full px-4 py-2 text-[9px] tracking-[.18em] uppercase ${mode==="surface"?"active":""}`}><Compass size={13}/> Explore {cur.kind}</button>}
            <button onClick={()=>setShowSystems(v=>!v)} className={`chip flex items-center gap-2 rounded-full px-4 py-2 text-[9px] tracking-[.18em] uppercase ${showSystems?"active":""}`}><FolderOpen size={13}/> My systems</button>
          </div>
          {mode === "flight" && <><div className="pointer-events-none fixed bottom-5 left-1/2 z-20 hidden -translate-x-1/2 rounded-full border border-white/10 bg-black/35 px-5 py-2 text-[9px] tracking-[.2em] text-white/60 uppercase backdrop-blur sm:block">W / ↑ thrust · A D / ← → steer · Q / E pitch · Shift boost</div><TouchKeys keys={["a","w","d","s","q","e"]}/></>}
          {mode === "surface" && <><div className="pointer-events-none fixed bottom-5 left-1/2 z-20 hidden -translate-x-1/2 rounded-full border border-white/10 bg-black/35 px-5 py-2 text-[9px] tracking-[.2em] text-white/60 uppercase backdrop-blur sm:block">WASD / arrows to explore · move toward glowing crystal formations</div><TouchKeys keys={["a","w","d","s"]}/></>}
          {storyOpen && <div className="glass absolute left-4 top-[245px] z-40 w-[min(92vw,380px)] rounded-3xl p-4 sm:left-10 sm:top-[285px]"><div className="flex items-center justify-between"><span className="flex items-center gap-2 font-display text-xs tracking-[.22em]"><BookOpen size={14}/> THE LOST CONSTELLATION</span><button onClick={()=>setStoryOpen(false)} className="chip rounded-full p-2"><X size={13}/></button></div><div className="mt-3 text-[9px] tracking-[.25em] text-violet-200 uppercase">Chapter {Math.min(4,storyChapter+1)} of 4</div><h3 className="mt-2 font-display text-lg">{["A signal in the dark","The silent city","Echoes beneath the ice","The heart of the nebula"][Math.min(3,storyChapter)]}</h3><p className="mt-2 font-serif text-sm italic leading-relaxed text-white/65">{["A forgotten beacon has awakened beyond the mapped stars. Your ship is the only craft close enough to investigate.","The signal leads to a city whose lights still glow, though no voice answers. Search its towers for the memory core.","A second clue lies beneath a frozen ocean. The planet remembers a civilization that vanished from the sky.","The final coordinates point to a luminous nebula. The choice you make will determine what the explorers remember."][Math.min(3,storyChapter)]}</p><div className="mt-4 flex items-center justify-between"><span className="text-[9px] text-white/40">Saved locally · no account required</span><button onClick={()=>{if(storyChapter<3){setStoryChapter(c=>c+1);notify("Chapter unlocked","Your journey continues.");}else { setStoryChapter(0); notify("Campaign replay","The Lost Constellation is ready for another journey."); }}} className="btn-glow rounded-full px-4 py-2 text-[9px] uppercase">{storyChapter<3?"Continue story":"Replay finale"}</button></div></div>}
          {settingsOpen && <div className="glass absolute right-4 top-[245px] z-40 w-[min(92vw,330px)] rounded-3xl p-4 sm:right-10 sm:top-[285px]"><div className="flex items-center justify-between"><span className="flex items-center gap-2 font-display text-xs tracking-[.22em]"><Zap size={14}/> IMMERSION SETTINGS</span><button onClick={()=>setSettingsOpen(false)} className="chip rounded-full p-2"><X size={13}/></button></div><div className="mt-4 space-y-4"><div><div className="mb-2 text-[9px] tracking-[.2em] text-white/50 uppercase">Rendering profile</div><div className="grid grid-cols-2 gap-2"><button onClick={()=>setQuality("balanced")} className={`chip rounded-xl py-2 text-[9px] uppercase ${quality==="balanced"?"active":""}`}>Balanced</button><button onClick={()=>setQuality("cinematic")} className={`chip rounded-xl py-2 text-[9px] uppercase ${quality==="cinematic"?"active":""}`}>Cinematic</button></div></div><label className="flex items-center justify-between text-[10px] tracking-[.15em] text-white/65 uppercase">Ambient motion <input type="checkbox" checked={motion} onChange={e=>setMotion(e.target.checked)} className="h-4 w-4 accent-[#9d7bff]"/></label><div className="rounded-xl border border-white/10 bg-white/5 p-3"><div className="flex items-center gap-2 text-[10px] text-cyan-100"><Waves size={14}/> Performance tip</div><p className="mt-1 text-[10px] leading-relaxed text-white/45">Choose Balanced on mobile or older devices. Cinematic is intended for capable desktops.</p></div></div></div>}
          {mode === "surface" && <div className="glass absolute left-4 bottom-[54vh] z-30 w-[min(92vw,260px)] rounded-2xl p-3 sm:bottom-8 sm:left-10"><div className="mb-2 flex items-center gap-2 text-[9px] tracking-[.2em] text-emerald-200 uppercase"><Shield size={13}/> Expedition survival</div><div className="space-y-2">{[{label:"Oxygen",v:survival.oxygen},{label:"Suit energy",v:survival.suit}].map(x=><div key={x.label}><div className="mb-1 flex justify-between text-[9px] text-white/55"><span>{x.label}</span><span>{Math.round(x.v)}%</span></div><div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-cyan-300" style={{width:`${x.v}%`}}/></div></div>)}</div><div className="mt-2 flex items-center justify-between text-[9px] text-white/45"><span>Samples collected</span><strong className="text-amber-200">{survival.samples}</strong></div><button onClick={()=>setSurvival({oxygen:100,suit:100,samples:survival.samples})} className="chip mt-3 w-full rounded-full py-2 text-[9px] uppercase">Recharge suit at base</button></div>}
          {mode === "race" && <div className="glass absolute bottom-5 left-1/2 z-20 -translate-x-1/2 rounded-full px-4 py-2 text-[9px] tracking-[.18em] text-cyan-100 uppercase">Fly the glowing ring · photo mode ready</div>}
          {missionsOpen && <div className="glass absolute right-4 top-[245px] z-40 w-[min(92vw,360px)] rounded-3xl p-4 sm:right-[370px] sm:top-[285px]"><div className="mb-3 flex items-center justify-between"><span className="flex items-center gap-2 font-display text-xs tracking-[.25em]"><Target size={14}/> EXPEDITION LOG</span><button onClick={()=>setMissionsOpen(false)} className="chip rounded-full p-2"><X size={13}/></button></div><div className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-cyan-300 to-violet-400" style={{width:`${missionList.filter(m=>m.done).length/missionList.length*100}%`}}/></div><div className="space-y-2">{missionList.map(m=><div key={m.id} className="rounded-2xl border border-white/10 bg-white/5 p-3"><div className="flex items-center justify-between gap-2"><span className="text-xs text-white/90">{m.title}</span><span className={`text-[9px] uppercase ${m.done?"text-emerald-300":"text-white/40"}`}>{m.done?"Complete":"In progress"}</span></div><p className="mt-1 text-[10px] text-white/45">{m.detail}</p>{m.total&&<div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-cyan-300" style={{width:`${(m.progress||0)/m.total*100}%`}}/></div>}</div>)}</div><p className="mt-3 text-[9px] tracking-wider text-white/35">Progress saves on this device.</p></div>}
          {achievementsOpen && <div className="glass absolute right-4 top-[245px] z-40 w-[min(92vw,360px)] rounded-3xl p-4 sm:right-[370px] sm:top-[285px]"><div className="mb-3 flex items-center justify-between"><span className="flex items-center gap-2 font-display text-xs tracking-[.25em]"><Trophy size={14}/> EXPLORER HONOURS</span><button onClick={()=>setAchievementsOpen(false)} className="chip rounded-full p-2"><X size={13}/></button></div><div className="grid grid-cols-2 gap-2">{missionList.map(m=><div key={m.id} className={`rounded-2xl border p-3 ${m.done?"border-amber-200/30 bg-amber-200/10":"border-white/10 bg-white/5 opacity-55"}`}><Trophy size={16} className={m.done?"text-amber-200":"text-white/35"}/><div className="mt-2 text-[10px]">{m.title}</div><div className="mt-1 text-[9px] uppercase text-white/40">{m.done?"Unlocked":"Locked"}</div></div>)}</div><div className="mt-4 flex gap-2"><button onClick={exportProgress} className="btn-glow flex flex-1 items-center justify-center gap-2 rounded-full py-2 text-[9px] uppercase"><Download size={13}/> Backup</button><label className="chip flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full py-2 text-[9px] uppercase"><Upload size={13}/> Restore<input type="file" accept="application/json,.json" className="hidden" onChange={e=>void importProgress(e.target.files?.[0])}/></label></div><p className="mt-3 text-[9px] text-white/35">Backup includes your explorer, systems and expedition progress.</p></div>}
          {showSystems && <div className="glass absolute left-4 top-[245px] z-30 w-[min(92vw,360px)] rounded-3xl p-4 sm:left-10 sm:top-[285px]"><div className="mb-3 flex items-center justify-between"><span className="font-display text-xs tracking-[.25em]">UNIVERSE LIBRARY</span><button onClick={()=>setShowSystems(false)} className="chip rounded-full p-2"><X size={13}/></button></div><div className="flex gap-2"><input value={systemName} onChange={e=>setSystemName(e.target.value)} placeholder="Name this universe" maxLength={30} className="min-w-0 flex-1 rounded-full border border-white/15 bg-black/25 px-3 py-2 text-xs outline-none"/><button onClick={saveSystem} className="btn-glow rounded-full px-3 text-[9px]"><Save size={13}/></button></div><div className="mt-3 max-h-48 space-y-2 overflow-y-auto thin-scroll">{savedSystems.length===0?<p className="font-serif text-sm italic text-white/45">Save a universe to build your own collection.</p>:savedSystems.map(item=><div key={item.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2"><button onClick={()=>loadSystem(item)} className="min-w-0 flex-1 text-left"><div className="truncate text-xs">{item.name}</div><div className="text-[9px] text-white/40">{item.state.planets.length} planets · saved locally</div></button><button onClick={()=>deleteSystem(item.id)} className="chip rounded-full p-2" aria-label={`Delete ${item.name}`}><Trash2 size={12}/></button></div>)}</div></div>}
          <div className="glass thin-scroll absolute inset-x-2 bottom-2 z-10 max-h-[52vh] overflow-y-auto rounded-3xl p-4 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:top-28 sm:max-h-none sm:w-[330px]">
            {mode !== "orbit" ? <div className="space-y-3"><div className="flex items-center justify-between"><span className="font-display text-xs tracking-[.25em]">{mode === "flight" ? "FLIGHT DECK" : mode === "station" ? "ORBITAL HABITAT" : mode === "deep" ? "ANOMALY OBSERVATORY" : mode === "city" ? "FIRST CONTACT DISTRICT" : mode === "race" ? "RACE CIRCUIT" : `${cur?.kind.toUpperCase() || "PLANET"} EXPEDITION`}</span><button onClick={()=>setMode("orbit")} className="chip rounded-full px-3 py-1.5 text-[9px] uppercase">Exit</button></div><p className="font-serif text-sm italic text-white/60">{mode === "flight" ? "Your selected ship is ready. Accelerate, steer and explore the asteroid field." : mode === "station" ? "Welcome to your orbital home. Orbit the habitat, inspect the docking pylons and visit the glowing mission console." : mode === "deep" ? "Observe the event horizon and luminous accretion disk from a safe orbit." : mode === "city" ? "Explore a procedurally assembled alien skyline, luminous towers and the central beacon." : mode === "race" ? "Race the orbital circuit: W/↑ accelerate, S/↓ brake, A/D change lane. Complete laps to record your run." : `Explore the surface of ${cur?.kind || "your planet"}. Find luminous crystals and watch for unfamiliar lifeforms.`}</p><div className="text-[9px] tracking-[.2em] text-white/40 uppercase">{mode === "flight" ? "WASD · Q/E · Shift boost" : mode === "station" ? "Drag to orbit · Scroll to zoom · Click mission console" : mode === "deep" || mode === "city" || mode === "race" ? mode === "race" ? "W/↑ accelerate · S/↓ brake · A/D change lane" : "Drag to orbit · Scroll to zoom" : "WASD · Arrow keys · Touch controls"}</div>{mode === "race" && <div className="text-[9px] text-amber-200/70">Race completions recorded: {raceBest}</div>}</div> : <><button onClick={() => setOpen(!open)} className="mb-1 flex w-full items-center justify-between text-[11px] tracking-[0.3em] uppercase text-white/70"><span>Customize</span>{open ? <ChevronDown size={16} /> : <ChevronUp size={16} />}</button>
            {open && mode === "orbit" && (
              <div className="space-y-5 pt-2">
                <input value={u.name} onChange={(e) => set({ name: e.target.value.slice(0, 30) })} aria-label="Universe name" className="w-full rounded-full border border-white/15 bg-white/5 px-4 py-2 font-serif text-lg outline-none focus:border-white/40" />
                <section className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                  <div className="text-[10px] tracking-[0.35em] text-[#ff9ed2] uppercase">Explorer identity</div>
                  <input value={profile.name} maxLength={24} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} aria-label="Explorer name" placeholder="Your explorer name" className="w-full rounded-full border border-white/15 bg-black/20 px-4 py-2 font-serif text-lg outline-none focus:border-white/40" />
                  <div className="grid grid-cols-3 gap-1.5">
                    {(["astronaut", "stargazer", "pilot"] as ExplorerKind[]).map((kind) => <button key={kind} onClick={() => setProfile((p) => ({ ...p, kind }))} className={`chip rounded-xl px-2 py-2 text-[9px] tracking-wider uppercase ${profile.kind === kind ? "active" : ""}`}>{kind}</button>)}
                  </div>
                  <div className="flex items-center justify-between gap-3"><span className="text-[9px] tracking-[0.2em] text-white/50 uppercase">Suit glow</span><div className="flex gap-2">{["#8ce8e0", "#ff9ed2", "#ffd98a", "#9d7bff", "#8fc7ff"].map((c) => <button key={c} onClick={() => setProfile((p) => ({ ...p, color: c }))} aria-label={`Set suit glow ${c}`} className={`h-7 w-7 rounded-full border-2 ${profile.color === c ? "border-white" : "border-white/20"}`} style={{ background: c, boxShadow: profile.color === c ? `0 0 14px ${c}` : "none" }} />)}</div></div>
                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <div className="text-[9px] tracking-[0.25em] text-[#8fc7ff] uppercase">Personal spaceship</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(["scout", "cruiser", "comet"] as ShipKind[]).map((ship) => <button key={ship} onClick={() => setProfile((p) => ({ ...p, ship }))} className={`chip rounded-xl px-2 py-2 text-[9px] tracking-wider uppercase ${profile.ship === ship ? "active" : ""}`}>{ship}</button>)}
                    </div>
                    <div className="flex items-center justify-between gap-3"><span className="text-[9px] tracking-[0.2em] text-white/50 uppercase">Ship energy</span><div className="flex gap-2">{["#9d7bff", "#3fe0d0", "#ff9ed2", "#ffd98a", "#8fc7ff"].map((c) => <button key={c} onClick={() => setProfile((p) => ({ ...p, shipColor: c }))} aria-label={`Set ship energy ${c}`} className={`h-6 w-6 rounded-full border-2 ${profile.shipColor === c ? "border-white" : "border-white/20"}`} style={{ background: c, boxShadow: profile.shipColor === c ? `0 0 12px ${c}` : "none" }} />)}</div></div>
                    <p className="font-serif text-xs italic text-white/40">Your ship follows your explorer across your pocket cosmos.</p>
                  </div>
                  <div className="flex items-center justify-between text-[10px] tracking-[0.18em] text-white/50 uppercase"><span>Discoveries recorded</span><strong className="font-display text-lg text-[#ffd98a]">{found.length}</strong></div>
                  <p className="font-serif text-sm italic text-white/40">Your explorer identity is saved on this device.</p>
                </section>
                <section className="space-y-3">
                  <div className="text-[10px] tracking-[0.35em] text-[#ffd98a] uppercase">Star &amp; sky</div>
                  <Slider label="Star size" value={u.sunSize} min={3} max={9} step={0.1} onChange={(v) => set({ sunSize: v })} />
                  <Slider label="Star colour" value={u.sunHue} min={-0.5} max={0.5} onChange={(v) => set({ sunHue: v })} />
                  <Slider label="Star density" value={u.stars} min={0.1} max={1} onChange={(v) => set({ stars: v })} />
                  <Slider label="Nebula hue" value={u.nebHue} min={0} max={1} onChange={(v) => set({ nebHue: v })} />
                  <Slider label="Nebula glow" value={u.nebI} min={0} max={1} onChange={(v) => set({ nebI: v })} />
                  <label className="flex items-center justify-between text-[10px] tracking-[0.25em] text-white/60 uppercase">Spiral galaxy backdrop<input type="checkbox" checked={u.galaxy} onChange={(e) => set({ galaxy: e.target.checked })} className="h-4 w-4 accent-[#9d7bff]" /></label>
                </section>
                <section>
                  <div className="mb-2 text-[10px] tracking-[0.35em] text-[#ffd98a] uppercase">Add a planet ({u.planets.length}/8)</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {KINDS.map((k) => <button key={k.k} onClick={() => add(k.k)} className="chip flex items-center justify-center gap-1 rounded-xl px-2 py-2 text-[10px] tracking-wider uppercase"><Plus size={10} style={{ color: k.color }} />{k.label}</button>)}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {u.planets.map((p, i) => <button key={p.id} onClick={() => setSel(p.id === sel ? null : p.id)} className={`chip rounded-full px-3 py-1.5 text-[10px] tracking-widest uppercase ${sel === p.id ? "active" : ""}`}>{i + 1}. {KINDS.find((k) => k.k === p.kind)?.label}</button>)}
                  </div>
                </section>
                {cur && (
                  <section className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-3">
                    <div className="flex items-center justify-between"><div className="text-[10px] tracking-[.25em] text-[#8fc7ff] uppercase">Selected world · {cur.kind}</div><button onClick={()=>{setMode("surface");setMissionState(m=>({...m,landing:true}));}} className="chip rounded-full px-3 py-2 text-[9px] uppercase">Land & explore</button></div>
                    <Slider label="Size" value={cur.size} min={0.6} max={4.5} step={0.1} onChange={(v) => upd(cur.id, { size: v })} />
                    <Slider label="Orbit distance" value={cur.orbit} min={10} max={75} step={0.5} onChange={(v) => upd(cur.id, { orbit: v })} />
                    <Slider label="Orbit speed" value={cur.speed} min={0.02} max={0.6} onChange={(v) => upd(cur.id, { speed: v })} />
                    <Slider label="Colour shift" value={cur.hue} min={0} max={1} onChange={(v) => upd(cur.id, { hue: v })} />
                    <div className="flex gap-2">
                      <button onClick={() => upd(cur.id, { ring: !cur.ring })} className={`chip flex-1 rounded-full py-2 text-[10px] tracking-[0.2em] uppercase ${cur.ring ? "active" : ""}`}>Rings</button>
                      <button onClick={() => upd(cur.id, { moon: !cur.moon })} className={`chip flex-1 rounded-full py-2 text-[10px] tracking-[0.2em] uppercase ${cur.moon ? "active" : ""}`}>Moon</button>
                      <button onClick={() => { set({ planets: u.planets.filter((p) => p.id !== cur.id) }); setSel(null); }} className="chip flex h-9 w-9 items-center justify-center rounded-full" aria-label="Delete planet"><Trash2 size={14} /></button>
                    </div>
                  </section>
                )}
                <div className="flex gap-2">
                  <button onClick={rnd} className="btn-glow flex flex-1 items-center justify-center gap-2 rounded-full py-3 text-[10px]"><Dices size={14} /> Surprise me</button>
                  <button onClick={() => { setU(DEFAULT); setSel(null); }} className="chip flex h-11 w-11 items-center justify-center rounded-full" aria-label="Reset"><RotateCcw size={15} /></button>
                </div>
                <p className="font-serif text-sm italic text-white/40">Saved automatically. Use the camera icon to capture it.</p>
              </div>
            )}</>}
          </div>
        </>
      )}
    </div>
  );
}
