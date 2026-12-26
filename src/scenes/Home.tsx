import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import { AnimatePresence, motion } from "framer-motion";
import * as THREE from "three";
import { ArrowUpRight, Camera, ChevronDown, Compass, Moon, Music2, Rocket, Sparkles, Waves } from "lucide-react";
import { NAV, RITUALS, useApp, useQ, type View } from "../lib/app";
import { audio } from "../lib/audio";
import { Halo, MoonMesh, NebulaClouds, Planet, PlanetRings, STYLES, SceneCanvas, SecretPortal, ShootingStars, SpiralGalaxy, StarField, type PlanetStyle } from "../three/common";
import Loader from "../ui/Loader";

const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const GIANT: PlanetStyle = { type: 1, c: ["#e6b8ff", "#7d5bd6", "#ffd6ec", "#3fd0e0"], scale: 2, bands: 13, atmo: "#d9a8ff", atmoStrength: 0.8 };

/** A clickable 3D gateway with layered, animated energy rings. */
function WorldGate({ target, label, position, color }: { target: View; label: string; position: [number, number, number]; color: string }) {
  const { go } = useApp();
  const ring = useRef<THREE.Group>(null!);
  const outer = useRef<THREE.Mesh>(null!);
  const inner = useRef<THREE.Mesh>(null!);
  const core = useRef<THREE.Mesh>(null!);
  const [hovered, setHovered] = useState(false);
  useEffect(() => () => { document.body.style.cursor = ""; }, []);
  useFrame(({ clock, camera }) => {
    if (!ring.current) return;
    ring.current.quaternion.copy(camera.quaternion);
    const t = clock.elapsedTime;
    if (outer.current) outer.current.rotation.z = t * 0.22;
    if (inner.current) inner.current.rotation.z = -t * 0.38;
    if (core.current) {
      core.current.rotation.z = t * 0.16;
      const pulse = 0.92 + Math.sin(t * 2.1) * 0.045;
      core.current.scale.setScalar(pulse * (hovered ? 1.08 : 1));
    }
  });
  return (
    <group position={position}>
      <group ref={ring}
        onClick={(e) => { e.stopPropagation(); go(target); }}
        onPointerOver={() => { setHovered(true); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { setHovered(false); document.body.style.cursor = ""; }}>
        <mesh ref={outer}><torusGeometry args={[1.08, 0.075, 12, 72]} /><meshBasicMaterial color={color} transparent opacity={hovered ? 1 : 0.82} /></mesh>
        <mesh ref={inner} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.83, 0.025, 8, 64]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.72} /></mesh>
        <mesh ref={core}><circleGeometry args={[0.94, 64]} /><meshBasicMaterial color={color} transparent opacity={hovered ? 0.22 : 0.12} side={THREE.DoubleSide} depthWrite={false} /></mesh>
        <mesh rotation={[0, 0, Math.PI / 4]}><ringGeometry args={[0.42, 0.47, 6]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.42} side={THREE.DoubleSide} /></mesh>
        <pointLight color={color} intensity={hovered ? 2.8 : 1.25} distance={5} />
        <Html position={[0, -1.48, 0]} center distanceFactor={17} style={{ pointerEvents: "none" }}>
          <div className={`rounded-full border px-3 py-1.5 text-[9px] tracking-[0.22em] uppercase shadow-lg backdrop-blur-md whitespace-nowrap transition-all ${hovered ? "border-white/50 bg-[#11162c]/95 text-white" : "border-white/15 bg-[#080b1b]/80 text-white/90"}`}>{label}</div>
        </Html>
      </group>
    </group>
  );
}

const KEYS = [
  { p: new THREE.Vector3(0.5, 1.2, 17.5), l: new THREE.Vector3(3.2, -0.6, 0) },
  { p: new THREE.Vector3(12, 5, 13), l: new THREE.Vector3(0, 0, 0) },
  { p: new THREE.Vector3(-8, 3, 4), l: new THREE.Vector3(-42, 10, -100) },
  { p: new THREE.Vector3(-4, 14, -70), l: new THREE.Vector3(0, 20, -260) },
];

function Scene({ entered, scroll, enterAt, onFirst, controlsElement }: {
  entered: boolean; scroll: MutableRefObject<number>; enterAt: MutableRefObject<number>; onFirst: () => void; controlsElement: MutableRefObject<HTMLDivElement | null>;
}) {
  const { camera, pointer } = useThree();
  const q = useQ();
  const { reduced } = useApp();
  const t0 = useRef<number | null>(null);
  const [stars, setStars] = useState(false);
  const [hubOrbitReady, setHubOrbitReady] = useState(false);
  useEffect(() => {
    if (!entered) { setHubOrbitReady(false); return; }
    const delay = enterAt.current === 0 ? 0 : 3450;
    const timer = window.setTimeout(() => setHubOrbitReady(true), delay);
    return () => window.clearTimeout(timer);
  }, [entered]);
  const R = useRef({ star: 0, gal: 0, neb: 0, planet: 0, moonLight: 0 });
  const rStar = useMemo(() => ({ get current() { return R.current.star; } }), []);
  const rGal = useMemo(() => ({ get current() { return R.current.gal; } }), []);
  const rNeb = useMemo(() => ({ get current() { return R.current.neb; } }), []);
  const rPlanet = useMemo(() => ({ get current() { return R.current.planet; } }), []);
  const sun = useRef<THREE.DirectionalLight>(null!);
  const cur = useRef({ p: new THREE.Vector3(0, 2, 90), l: new THREE.Vector3(0, 0, 0) });
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), l: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() }), []);
  // A deliberate cinematic flight: approach the Moon, skim past it, then travel
  // through the spiral galaxy before settling into the interactive hub.
  const introCamera = useMemo(() => new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2, 96),
    new THREE.Vector3(-2, 1, 54),
    new THREE.Vector3(5, -2, 23),
    new THREE.Vector3(7, 7, -28),
    new THREE.Vector3(-12, 18, -112),
    new THREE.Vector3(0, 18, -218),
    new THREE.Vector3(34, 23, -300),
  ]), []);
  const introLook = useMemo(() => new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(3, -1, 0),
    new THREE.Vector3(6, -3, 0),
    new THREE.Vector3(0, 12, -90),
    new THREE.Vector3(0, 18, -245),
    new THREE.Vector3(0, 18, -260),
    new THREE.Vector3(0, 18, -260),
  ]), []);
  const nebula = useMemo(() => [
    { pos: [-90, 34, -210] as [number, number, number], scale: 300, color: "#7a3cff", seed: 3, opacity: 0.55 },
    { pos: [100, -26, -230] as [number, number, number], scale: 340, color: "#19c9c0", seed: 5, opacity: 0.4 },
    { pos: [10, 60, -330] as [number, number, number], scale: 420, color: "#ff5fb4", seed: 8, opacity: 0.38 },
    { pos: [-30, -40, -120] as [number, number, number], scale: 160, color: "#4b64ff", seed: 11, opacity: 0.35 },
  ], []);

  useFrame(({ clock }, dt) => {
    if (t0.current === null) { t0.current = clock.elapsedTime; onFirst(); setTimeout(() => setStars(true), 2400); }
    const t = entered && enterAt.current === 0 ? 99 : clock.elapsedTime - t0.current;
    const k = reduced ? 3 : 1; // reduced motion → faster, calmer reveal
    R.current.star = sstep(0.3, 2.6 / k, t);
    R.current.gal = sstep(1.0, 4.2 / k, t);
    R.current.neb = sstep(1.8, 5.5 / k, t);
    R.current.planet = sstep(3.0, 6.0 / k, t);
    R.current.moonLight = sstep(1.4, 4.6 / k, t);
    if (sun.current) sun.current.intensity = 3.4 * R.current.moonLight;

    // Cinematic camera flight. Reduced-motion users get the same destination
    // without the long travelling sequence.
    const introProgress = reduced ? 1 : sstep(0, 1, t / 22);
    tmp.p.copy(introCamera.getPoint(introProgress));
    tmp.l.copy(introLook.getPoint(introProgress));
    // hub path
    const s = scroll.current * (KEYS.length - 1);
    const i = Math.min(KEYS.length - 2, Math.floor(s));
    const f = sstep(0, 1, s - i);
    tmp.a.lerpVectors(KEYS[i].p, KEYS[i + 1].p, f);
    const hubL = tmp.b.lerpVectors(KEYS[i].l, KEYS[i + 1].l, f);
    const b = entered ? sstep(0, 1, Math.min(1, (clock.elapsedTime - enterAt.current) / 3.2)) : 0;
    const bb = enterAt.current === 0 && entered ? 1 : b;
    tmp.p.lerp(tmp.a, bb); tmp.l.lerp(hubL, bb);
    if (hubOrbitReady) return;
    const px = reduced ? 0 : pointer.x, py = reduced ? 0 : pointer.y;
    tmp.p.x += px * 1.1; tmp.p.y += py * 0.7;
    cur.current.p.x = THREE.MathUtils.damp(cur.current.p.x, tmp.p.x, 4, dt);
    cur.current.p.y = THREE.MathUtils.damp(cur.current.p.y, tmp.p.y, 4, dt);
    cur.current.p.z = THREE.MathUtils.damp(cur.current.p.z, tmp.p.z, 4, dt);
    cur.current.l.lerp(tmp.l, 1 - Math.exp(-4 * dt));
    camera.position.copy(cur.current.p);
    camera.lookAt(cur.current.l);
  });

  return (
    <>
      <color attach="background" args={["#02030a"]} />
      <ambientLight intensity={0.05} color="#6a7bff" />
      <directionalLight ref={sun} position={[40, 14, 30]} intensity={0} color="#fff4e6" />
      <directionalLight position={[-30, -6, -20]} intensity={0.35} color="#5a74ff" />

      <StarField count={q.stars} reveal={rStar} />
      <group position={[0, 18, -260]} rotation={[0.95, 0.3, 0.35]}>
        <SpiralGalaxy count={q.galaxy} radius={170} reveal={rGal} size={3.2} />
      </group>
      <NebulaClouds items={nebula} reveal={rNeb} />

      <group position={[6.5, -3.2, 0]} rotation={[0.1, 0, 0.05]}>
        <MoonMesh radius={6.5} spin={0.012} />
        <Halo color="#9fb8ff" size={6.5 * 2.55} inner={0.78} opacity={0.35} fade={rGal} />
      </group>
      <SecretPortal id="home-portal" target="moon" position={[-5.5, 4.4, 4]} size={0.45} color="#9d7bff" />
      <WorldGate target="moon" label="Moon World" position={[-15, 7, -3]} color="#dbe7ff" />
      <WorldGate target="beach" label="Sunset Paradise" position={[17, 5, -7]} color="#ffb477" />
      <WorldGate target="galaxy" label="Galaxy Explorer" position={[-19, -4, -12]} color="#91a9ff" />
      <WorldGate target="dream" label="Dreamscape" position={[2, -13, -9]} color="#ff9ed2" />
      <WorldGate target="arcade" label="Cosmic Arcade" position={[18, -9, -19]} color="#63e6d6" />
      <WorldGate target="universe" label="My Universe" position={[1, 19, -25]} color="#d8b4fe" />

      <group position={[-58, 14, -130]}>
        <Planet style={GIANT} radius={15} spin={0.02} tilt={0.35} lightDir={[1, 0.25, 0.7]} fade={rPlanet} seg={q.seg}>
          <PlanetRings inner={1.45} outer={2.5} colorA="#f1d9ff" colorB="#8e72c8" tilt={0.3} opacity={0.75} />
        </Planet>
      </group>
      <group position={[34, 12, -60]}>
        <Planet style={STYLES.earth} radius={2.2} spin={0.05} lightDir={[1, 0.3, 0.7]} fade={rPlanet} seg={48} />
      </group>
      {stars && <ShootingStars rate={0.45} dist={70} />}
      {entered && hubOrbitReady && <OrbitControls makeDefault domElement={controlsElement.current ?? undefined} enablePan={false} enableZoom={false} rotateSpeed={0.48} zoomSpeed={0.72} enableDamping dampingFactor={0.06} minDistance={9} maxDistance={95} minPolarAngle={0.025} maxPolarAngle={Math.PI - 0.025} target={[3.2, -0.6, 0]} />}
    </>
  );
}

const MOODS = [
  { id: "relax", title: "Relax", sub: "A moonlit beach at the edge of the world.", icon: Waves, grad: "from-[#0f3d5e] via-[#1f2b6e] to-[#3b1b66]", glow: "#3fe0d0" },
  { id: "adventure", title: "Adventure", sub: "A deep-space voyage past burning suns.", icon: Rocket, grad: "from-[#3a1060] via-[#6b1d6b] to-[#b4443a]", glow: "#ff8a4c" },
  { id: "dream", title: "Dream", sub: "Floating islands, aurora and glowing forests.", icon: Sparkles, grad: "from-[#1e2a78] via-[#5b2a9a] to-[#c24aa8]", glow: "#ff9ed2" },
  { id: "explore", title: "Explore", sub: "Planets, nebulae and secrets between stars.", icon: Compass, grad: "from-[#10244f] via-[#1c3f8a] to-[#4a2d8f]", glow: "#7aa8ff" },
] as const;

export default function Home({ entered, onEnter }: { entered: boolean; onEnter: () => void }) {
  const { go, setPhoto, portals, found, quality, muted, toggleMute } = useApp();
  const [ready, setReady] = useState(false);
  const [first, setFirst] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const rootEl = useRef<HTMLDivElement>(null);
  const scroll = useRef(0);
  const enterAt = useRef(entered ? 0 : -1);
  const [didEnter, setDidEnter] = useState(entered);
  const [musicEnabled, setMusicEnabled] = useState(false);
  const [musicError, setMusicError] = useState(false);
  const [musicOptOut, setMusicOptOut] = useState(false);

  useEffect(() => { const t = setTimeout(() => setReady(true), 140); return () => clearTimeout(t); }, []);
  useEffect(() => {
    audio.setScene("home");
    let active = true;
    // Try the intro score on arrival. Browsers may block audible autoplay;
    // the visible music control provides the required first interaction.
    audio.startIntro().then((ok) => {
      if (active) { setMusicEnabled(ok); setMusicError(!ok); }
    });
    return () => { active = false; audio.stopIntro(900); };
  }, []);

  const enableMusic = async () => {
    if (muted) toggleMute();
    else audio.setMuted(false);
    void audio.unlock();
    const ok = await audio.startIntro();
    setMusicEnabled(ok);
    setMusicError(!ok);
    setMusicOptOut(false);
  };

  const enter = async () => {
    // Start the supplied track directly inside the click gesture (browser autoplay policy).
    // The same track continues through the home arrival, then fades out on world navigation.
    const introAttempt = !audio.introStarted && !audio.muted && !musicOptOut ? audio.startIntro() : null;
    void audio.unlock();
    audio.sfx("wish");
    if (introAttempt) {
      const ok = await introAttempt;
      setMusicEnabled(ok);
      setMusicError(!ok);
    }
    enterAt.current = -1;
    setDidEnter(true);
    onEnter();
  };
  // sync enterAt to canvas clock: use performance-based offset via rAF-less approach
  const clockBridge = useRef<{ elapsed: number }>({ elapsed: 0 });
  void clockBridge;

  const onScroll = () => {
    const el = scroller.current; if (!el) return;
    scroll.current = el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight);
  };
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  const mood = (id: string) => {
    if (id === "relax") go("beach", { time: 4, relax: true });
    else if (id === "adventure") go("galaxy", { focus: "deep" });
    else if (id === "dream") go("dream");
    else go("galaxy");
  };

  return (
    <div ref={rootEl} className="absolute inset-0">
      {ready && (
        <SceneCanvas eventSource={rootEl} camera={{ position: [0, 2, 96], fov: 48 }}>
          <EnterBridge entered={didEnter} enterAt={enterAt} />
          <Scene entered={didEnter} scroll={scroll} enterAt={enterAt} onFirst={() => setFirst(true)} controlsElement={rootEl} />
        </SceneCanvas>
      )}

      {/* cinematic letterbox */}
      <motion.div className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-black" initial={{ height: "11vh" }} animate={{ height: didEnter ? 0 : "9vh" }} transition={{ duration: 2.4, ease: "easeInOut" }} />
      <motion.div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-black" initial={{ height: "11vh" }} animate={{ height: didEnter ? 0 : "9vh" }} transition={{ duration: 2.4, ease: "easeInOut" }} />

      {/* cinematic title sequence */}
      <AnimatePresence>
        {!didEnter && first && (
          <motion.div
            key="title"
            exit={{ opacity: 0, scale: 1.08, filter: "blur(14px)" }}
            transition={{ duration: 1.15, ease: [0.2, 0.7, 0.2, 1] }}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-hidden px-5 text-center"
          >
            <div className="intro-vignette" />
            <button type="button" onClick={enter} className="glass absolute right-5 top-5 z-30 rounded-full px-4 py-2 text-[9px] tracking-[.2em] text-white/60 uppercase transition hover:border-white/40 hover:text-white sm:right-10 sm:top-8">Skip intro ↗</button>
            <div className="intro-core-glow" />
            <div className="intro-orbit intro-orbit-one" />
            <div className="intro-orbit intro-orbit-two" />
            <motion.div className="intro-crosshair" initial={{ opacity: 0, scale: .65, rotate: -25 }} animate={{ opacity: .5, scale: 1, rotate: 0 }} transition={{ delay: 1.2, duration: 3.5 }} />
            <div className="intro-planetarium" aria-hidden="true">
              <div className="intro-planetarium-halo" />
              <div className="intro-planetarium-orbit intro-planetarium-orbit-a"><i /></div>
              <div className="intro-planetarium-orbit intro-planetarium-orbit-b"><i /></div>
              <div className="intro-planetarium-orbit intro-planetarium-orbit-c"><i /></div>
              <div className="intro-planetarium-planet"><span /></div>
              <div className="intro-planetarium-satellite" />
            </div>
            <div className="intro-coordinate intro-coordinate-left" aria-hidden="true"><span>SECTOR 07</span><b>ORIGIN / DREAM</b><i /></div>
            <div className="intro-coordinate intro-coordinate-right" aria-hidden="true"><span>UNIVERSE STATUS</span><b>AWAITING EXPLORER</b><i /></div>
            <motion.div
              initial={{ opacity: 0, y: 18, letterSpacing: "0.8em" }}
              animate={{ opacity: 1, y: 0, letterSpacing: "0.48em" }}
              transition={{ delay: 1.25, duration: 1.65, ease: [0.2, 0.7, 0.2, 1] }}
              className="relative mb-7 flex items-center gap-3 text-[9px] font-medium uppercase text-[#b9c7ff]/75 sm:text-[10px]"
            >
              <span className="h-px w-8 bg-gradient-to-r from-transparent to-[#9d7bff]/80 sm:w-14" />
              An immersive cosmic experience
              <span className="h-px w-8 bg-gradient-to-l from-transparent to-[#3fe0d0]/80 sm:w-14" />
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, letterSpacing: "1.05em", filter: "blur(22px)", scale: 0.92 }}
              animate={{ opacity: 1, letterSpacing: "0.25em", filter: "blur(0px)", scale: 1 }}
              transition={{ delay: 1.8, duration: 2.2, ease: [0.2, 0.7, 0.2, 1] }}
              className="relative font-display text-[clamp(2.15rem,9vw,7.7rem)] font-medium leading-none text-gradient drop-shadow-[0_0_48px_rgba(157,123,255,.5)]"
              style={{ paddingLeft: "0.25em" }}
            >
              URANOPHILE
            </motion.h1>

            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ delay: 3.55, duration: 1.1, ease: "easeInOut" }}
              className="mt-7 h-px w-36 bg-gradient-to-r from-transparent via-[#d8c8ff]/80 to-transparent sm:w-56"
            />
            <motion.p
              initial={{ opacity: 0, y: 16, filter: "blur(8px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ delay: 3.8, duration: 1.2 }}
              className="mt-6 font-serif text-[clamp(1.2rem,3vw,2.15rem)] font-light italic tracking-[0.12em] text-white/85"
            >
              A Universe for Dreamers.
            </motion.p>
            <motion.p
              initial={{ opacity: 0 }} animate={{ opacity: 0.62 }}
              transition={{ delay: 4.2, duration: 1.0 }}
              className="mt-3 max-w-md font-sans text-[10px] leading-relaxed tracking-[0.16em] text-[#dce2ff] sm:text-xs"
            >
              Wander beyond the ordinary. Find your somewhere.
            </motion.p>

            <motion.button
              initial={{ opacity: 0, y: 24, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: 4.35, duration: 0.85, ease: [0.2, 0.7, 0.2, 1] }}
              whileHover={{ y: -3, scale: 1.035 }}
              whileTap={{ scale: 0.97 }}
              onClick={enter}
              className="btn-glow group relative mt-10 inline-flex items-center gap-4 rounded-full px-8 py-4 text-[10px] font-medium sm:mt-12 sm:px-12 sm:py-5 sm:text-xs"
              aria-label="Enter the universe"
            >
              <Sparkles size={15} strokeWidth={1.5} className="text-[#d8c8ff] transition-transform duration-700 group-hover:rotate-45" />
              Enter the Universe
              <ArrowUpRight size={15} strokeWidth={1.5} className="transition-transform duration-500 group-hover:translate-x-1 group-hover:-translate-y-1" />
            </motion.button>
            <motion.button
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 4.65, duration: 0.75 }}
              onClick={() => { audio.sfx("click"); window.dispatchEvent(new Event("uranophile:open-about")); }}
              className="mt-3 rounded-full border border-white/15 bg-white/[0.045] px-5 py-2.5 text-[9px] tracking-[.22em] text-white/65 uppercase backdrop-blur-md transition hover:border-white/35 hover:bg-white/10 hover:text-white"
            >Discover the universe · Features & reviews</motion.button>

            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 0.82 }}
              transition={{ delay: 0.8, duration: 1.0 }}
              className="mt-5 flex flex-col items-center gap-2"
            >
              <button
                type="button"
                onClick={() => { if (!musicEnabled) { void enableMusic(); } else { audio.stopIntro(650); setMusicEnabled(false); setMusicOptOut(true); } }}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-[9px] tracking-[0.2em] text-white/75 uppercase backdrop-blur-md transition hover:border-[#b9a4ff]/50 hover:bg-white/10 hover:text-white"
                aria-label={musicEnabled ? "Music enabled" : "Enable peaceful music"}
              >
                <Music2 size={13} className="text-[#c9b7ff]" />
                {musicEnabled ? "Intro music playing · tap to pause" : "Tap to enable intro music"}
              </button>
              <span className="text-[8px] tracking-[0.2em] text-white/45 uppercase">
                {musicError ? "Your browser needs one tap to allow music" : "Your uploaded Love Story × Golden Brown piano cover · intro and home arrival"}
              </span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* hub */}
      <div ref={scroller} onScroll={onScroll} className={`thin-scroll absolute inset-0 z-20 ${didEnter ? "overflow-y-auto" : "pointer-events-none overflow-hidden"}`} style={{ scrollSnapType: "none" }}>
        {didEnter && (
          <>
            <section id="top" className="relative flex min-h-screen flex-col justify-end px-6 pb-10 pt-28 sm:px-12 sm:pb-14 lg:px-16">
              <div className="pointer-events-none absolute right-6 top-24 hidden items-center gap-2 text-[9px] tracking-[.28em] text-white/45 uppercase sm:flex lg:right-16">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#67ead7] shadow-[0_0_12px_#67ead7]" />
                Universe online <span className="text-white/20">/</span> 360° observatory
              </div>
              <div className="grid items-end gap-8 lg:grid-cols-[1.1fr_.9fr] lg:gap-12">
                <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.25, duration: 1.2 }} className="max-w-2xl">
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#3fe0d0]/20 bg-[#3fe0d0]/[.07] px-3 py-2 font-display text-[9px] tracking-[.34em] text-[#8df4e6] uppercase shadow-[0_0_30px_rgba(63,224,208,.08)]"><span className="h-1.5 w-1.5 rounded-full bg-[#3fe0d0] shadow-[0_0_10px_#3fe0d0]"/> Welcome, dreamer</div>
                  <h2 className="mt-5 font-display text-4xl leading-[1.08] sm:text-6xl lg:text-7xl">The sky is <span className="text-gradient">yours</span> tonight.</h2>
                  <p className="mt-5 max-w-xl font-serif text-lg leading-relaxed text-white/70 sm:text-xl">Drift through lunar silence, golden sunsets and glowing galaxies. Explore the 360° observatory, step through a living portal, or chart a universe of your own.</p>
                  <div className="mt-7 flex flex-wrap gap-3">
                    <button onClick={() => go("universe")} className="btn-glow inline-flex items-center gap-3 rounded-full px-6 py-3.5 text-[9px] sm:text-[10px]"><Rocket size={15}/> Enter My Universe <ArrowUpRight size={14}/></button>
                    <button onClick={() => jump("worlds")} className="glass inline-flex items-center gap-2 rounded-full px-5 py-3.5 text-[9px] tracking-[.2em] text-white/75 uppercase transition hover:bg-white/10 hover:text-white"><Compass size={14}/> Browse worlds</button>
                  </div>
                </motion.div>
                <motion.div initial={{ opacity: 0, x: 32, y: 12 }} animate={{ opacity: 1, x: 0, y: 0 }} transition={{ delay: 1.8, duration: 1.1 }} className="home-command-deck glass relative ml-auto w-full max-w-md overflow-hidden rounded-[1.7rem] p-5 sm:p-6">
                  <div className="home-command-grid" />
                  <div className="relative flex items-center justify-between gap-3"><div><div className="font-display text-[9px] tracking-[.32em] text-[#bdaaff] uppercase">Explorer command deck</div><div className="mt-1 font-serif text-lg text-white/85">Your next destination</div></div><div className="home-deck-orb"><span/></div></div>
                  <div className="relative mt-5 grid grid-cols-3 gap-2">
                    {[{label:"Moon",sub:"Quiet",view:"moon",tone:"#dfe6f5"},{label:"Galaxy",sub:"Venture",view:"galaxy",tone:"#9d7bff"},{label:"Dream",sub:"Wander",view:"dream",tone:"#ff9ed2"}].map((item) => <button key={item.view} onClick={() => go(item.view as View)} className="home-destination rounded-xl border border-white/10 bg-white/[.045] px-2 py-3 text-left transition hover:-translate-y-1 hover:border-white/30 hover:bg-white/10"><span className="block h-1 w-8 rounded-full" style={{background:item.tone,boxShadow:`0 0 12px ${item.tone}`}}/><span className="mt-3 block font-display text-[10px] tracking-[.16em] text-white uppercase">{item.label}</span><span className="mt-1 block text-[9px] text-white/40">{item.sub}</span></button>)}
                  </div>
                  <div className="relative mt-4 flex items-center justify-between border-t border-white/10 pt-4 text-[9px] tracking-[.16em] text-white/45 uppercase"><span>{found.length} discoveries logged</span><span>{portals.length}/7 secret portals</span></div>
                </motion.div>
              </div>
              <div className="mx-auto mt-7 flex flex-wrap items-center justify-center gap-3">
                <button onClick={() => jump("atlas")} className="glass inline-flex items-center gap-2 rounded-full px-5 py-3 text-[9px] tracking-[.22em] text-white/75 uppercase transition hover:border-[#9d7bff]/50 hover:bg-white/10 hover:text-white">
                  <Compass size={14} className="text-[#c7b5ff]" /> Explore the 3D atlas
                </button>
                <button onClick={() => jump("mood")} className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-[9px] tracking-[.22em] text-white/45 uppercase transition hover:text-white" aria-label="Scroll to mood journey">Discover your journey <ChevronDown className="animate-bounce" size={15} /></button>
              </div>
            </section>

            <section id="atlas" className="relative mx-auto flex min-h-[92vh] max-w-7xl flex-col justify-center overflow-hidden px-6 py-24 sm:px-12">
              <div className="atlas-ambient" aria-hidden="true" />
              <Reveal>
                <div className="font-display text-[10px] tracking-[.5em] text-[#83e9e0] uppercase">The living atlas · six destinations</div>
                <h2 className="mt-4 max-w-3xl font-display text-3xl leading-tight sm:text-5xl lg:text-6xl">One universe. <span className="text-gradient">Infinite ways</span> to feel wonder.</h2>
                <p className="mt-4 max-w-2xl font-serif text-lg leading-relaxed text-white/60 sm:text-xl">Choose a world from the orbital map. Every destination opens a different atmosphere, a different rhythm and something new to discover.</p>
              </Reveal>
              <div className="relative z-10 mt-10 grid items-center gap-8 lg:grid-cols-[1.08fr_.92fr] lg:gap-12">
                <Reveal delay={0.12}>
                  <div className="atlas-stage glass relative mx-auto w-full max-w-[650px] overflow-hidden rounded-[2rem]" role="group" aria-label="Interactive orbital map of the six URANOPHILE destinations">
                    <div className="atlas-stage-stars" aria-hidden="true" />
                    <div className="atlas-orbit atlas-orbit-one" aria-hidden="true"><i /></div>
                    <div className="atlas-orbit atlas-orbit-two" aria-hidden="true"><i /></div>
                    <div className="atlas-orbit atlas-orbit-three" aria-hidden="true"><i /></div>
                    <div className="atlas-central-world" aria-hidden="true"><span /><b>U</b></div>
                    <div className="atlas-stage-caption"><span className="atlas-live-dot" /> ORBITAL NETWORK · ONLINE</div>
                    <button onClick={() => go("moon")} className="atlas-node atlas-node-moon" aria-label="Enter Moon World"><span className="atlas-node-planet atlas-moon-planet"/><b>MOON</b><small>Stillness</small></button>
                    <button onClick={() => go("beach")} className="atlas-node atlas-node-beach" aria-label="Enter Sunset Paradise"><span className="atlas-node-planet atlas-beach-planet"/><b>SUNSET</b><small>Unwind</small></button>
                    <button onClick={() => go("galaxy")} className="atlas-node atlas-node-galaxy" aria-label="Enter Galaxy Explorer"><span className="atlas-node-planet atlas-galaxy-planet"/><b>GALAXY</b><small>Discover</small></button>
                    <button onClick={() => go("dream")} className="atlas-node atlas-node-dream" aria-label="Enter Dreamscape"><span className="atlas-node-planet atlas-dream-planet"/><b>DREAM</b><small>Imagine</small></button>
                    <button onClick={() => go("arcade")} className="atlas-node atlas-node-arcade" aria-label="Enter Cosmic Arcade"><span className="atlas-node-planet atlas-arcade-planet"/><b>ARCADE</b><small>Play</small></button>
                    <button onClick={() => go("universe")} className="atlas-node atlas-node-universe" aria-label="Enter My Universe"><span className="atlas-node-planet atlas-universe-planet"/><b>MY UNIVERSE</b><small>Create</small></button>
                    <div className="atlas-stage-foot">SELECT A DESTINATION TO BEGIN YOUR JOURNEY</div>
                  </div>
                </Reveal>
                <Reveal delay={0.2}>
                  <div className="atlas-destination-panel">
                    <div className="font-display text-[10px] tracking-[.38em] text-white/40 uppercase">Choose your atmosphere</div>
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {[
                        {v:"moon",n:"Moon World",d:"Walk beneath a silent lunar sky.",c:"#dfe6f5",k:"01"},
                        {v:"beach",n:"Sunset Paradise",d:"Follow the waves into golden hour.",c:"#ffb477",k:"02"},
                        {v:"galaxy",n:"Galaxy Explorer",d:"Pilot through the cosmic unknown.",c:"#9d7bff",k:"03"},
                        {v:"dream",n:"Dreamscape",d:"Wander through impossible beauty.",c:"#ff9ed2",k:"04"},
                        {v:"arcade",n:"Cosmic Arcade",d:"Play, compete and chase records.",c:"#63e6d6",k:"05"},
                        {v:"universe",n:"My Universe",d:"Shape a universe of your own.",c:"#d8b4fe",k:"06"},
                      ].map((d) => <button key={d.v} onClick={() => go(d.v as View)} className="atlas-list-item group flex items-center gap-3 rounded-2xl border border-white/[.09] bg-white/[.035] p-3 text-left transition duration-300 hover:-translate-y-1 hover:border-white/25 hover:bg-white/[.075]">
                        <span className="atlas-list-index" style={{color:d.c}}>{d.k}</span>
                        <span className="min-w-0 flex-1"><b className="block font-display text-[10px] tracking-[.14em] text-white/90 uppercase">{d.n}</b><small className="mt-1 block truncate text-[11px] text-white/45">{d.d}</small></span>
                        <ArrowUpRight size={15} className="text-white/35 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
                      </button>)}
                    </div>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                      <span className="font-serif text-sm italic text-white/45">Your next horizon is one click away.</span>
                      <button onClick={() => go("universe")} className="btn-glow inline-flex items-center gap-2 rounded-full px-5 py-3 text-[9px]"><Rocket size={13}/> Create your universe</button>
                    </div>
                  </div>
                </Reveal>
              </div>
            </section>

            <section id="mood" className="mx-auto flex min-h-screen max-w-7xl flex-col justify-center px-6 py-24 sm:px-12">
              <Reveal>
                <div className="font-display text-[11px] tracking-[0.5em] text-[#ff9ed2] uppercase">Mood Journey</div>
                <h2 className="mt-3 max-w-2xl font-display text-3xl leading-tight sm:text-5xl">How do you want to feel?</h2>
              </Reveal>
              <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {MOODS.map((m, i) => (
                  <Reveal key={m.id} delay={i * 0.1}>
                    <button onClick={() => mood(m.id)} className="glass group relative h-72 w-full overflow-hidden rounded-3xl p-6 text-left transition duration-500 hover:-translate-y-2" style={{ boxShadow: `0 20px 60px -20px ${m.glow}55` }}>
                      <div className={`absolute inset-0 bg-gradient-to-br ${m.grad} opacity-70 transition duration-500 group-hover:opacity-100`} />
                      <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full opacity-60 blur-2xl transition duration-700 group-hover:scale-150" style={{ background: m.glow }} />
                      <m.icon className="relative text-white/90" size={30} strokeWidth={1.2} />
                      <div className="absolute inset-x-6 bottom-6">
                        <div className="font-display text-2xl tracking-[0.2em] uppercase">{m.title}</div>
                        <div className="mt-2 font-serif text-lg leading-snug text-white/75">{m.sub}</div>
                        <div className="mt-4 text-[10px] tracking-[0.35em] text-white/70 uppercase transition group-hover:text-white">Begin →</div>
                      </div>
                    </button>
                  </Reveal>
                ))}
              </div>
            </section>

            <section id="worlds" className="mx-auto flex min-h-screen max-w-7xl flex-col justify-center px-6 py-24 sm:px-12">
              <Reveal>
                <div className="font-display text-[11px] tracking-[0.5em] text-[#9d7bff] uppercase">Five Worlds</div>
                <h2 className="mt-3 max-w-2xl font-display text-3xl leading-tight sm:text-5xl">Every world, a different kind of wonder.</h2>
              </Reveal>
              <div className="mt-10 grid gap-4 md:grid-cols-2">
                {[
                  { v: "moon", t: "Moon World", d: "Fly down to a cratered, silent surface. Walk where footprints last forever.", c: "#dfe6f5", i: Moon },
                  { v: "beach", t: "Sunset Paradise", d: "Shift the sky from afternoon blaze to moonlit calm, one slow wave at a time.", c: "#ff8a4c", i: Waves },
                  { v: "galaxy", t: "Galaxy Explorer", d: "Fly to Saturn's rings, Jupiter's storms and hidden objects in deep space.", c: "#7aa8ff", i: Compass },
                  { v: "dream", t: "Dreamscape", d: "Aurora over mirror lakes, drifting islands and glowing forests.", c: "#ff9ed2", i: Sparkles },
                  { v: "arcade", t: "Cosmic Arcade", d: "Six playable games: collect, land, run, catch, connect and escape gravity.", c: "#3fe0d0", i: Rocket },
                  { v: "universe", t: "My Universe", d: "Create a personal solar system, customize your explorer and chart your own cosmic home.", c: "#d8b4fe", i: Sparkles },
                ].map((w, i) => (
                  <Reveal key={w.v} delay={i * 0.07}>
                    <button onClick={() => go(w.v as any)} className="glass group flex w-full items-center gap-5 rounded-3xl p-5 text-left transition duration-500 hover:translate-x-2 hover:bg-white/10">
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full" style={{ background: `${w.c}22`, boxShadow: `0 0 30px ${w.c}44`, color: w.c }}><w.i size={24} strokeWidth={1.3} /></span>
                      <span>
                        <span className="block font-display text-lg tracking-[0.18em] uppercase">{w.t}</span>
                        <span className="mt-1 block font-serif text-lg leading-snug text-white/75">{w.d}</span>
                      </span>
                    </button>
                  </Reveal>
                ))}
              </div>
            </section>

            <section id="rituals" className="mx-auto flex min-h-screen max-w-7xl flex-col justify-center px-6 py-24 sm:px-12">
              <Reveal>
                <div className="font-display text-[11px] tracking-[0.5em] text-[#ffd98a] uppercase">Cosmic Rituals</div>
                <h2 className="mt-3 max-w-2xl font-display text-3xl leading-tight sm:text-5xl">Small ceremonies for restless hearts.</h2>
              </Reveal>
              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {RITUALS.map((r, i) => (
                  <Reveal key={r.id} delay={i * 0.08}>
                    <button onClick={() => go(r.id)} className="glass group relative h-full w-full overflow-hidden rounded-3xl p-6 text-left transition duration-500 hover:-translate-y-1">
                      <div className="absolute -bottom-12 -right-12 h-40 w-40 rounded-full opacity-40 blur-3xl transition group-hover:opacity-80" style={{ background: r.color }} />
                      <div className="relative font-display text-base tracking-[0.2em] uppercase" style={{ color: r.color }}>{r.label}</div>
                      <div className="relative mt-2 font-serif text-lg leading-snug text-white/70">{r.blurb}</div>
                    </button>
                  </Reveal>
                ))}
                <Reveal delay={0.35}>
                  <button onClick={() => { setPhoto(true); jump("top"); }} className="glass group relative h-full w-full overflow-hidden rounded-3xl p-6 text-left transition duration-500 hover:-translate-y-1">
                    <Camera className="mb-3 text-[#7aa8ff]" strokeWidth={1.2} />
                    <div className="font-display text-base tracking-[0.2em] text-[#7aa8ff] uppercase">Cosmic Photo Mode</div>
                    <div className="mt-2 font-serif text-lg leading-snug text-white/70">Frame any world with filters and take it home. Available everywhere.</div>
                  </button>
                </Reveal>
                <Reveal delay={0.42}>
                  <div className="glass relative h-full overflow-hidden rounded-3xl p-6">
                    <div className="font-display text-base tracking-[0.2em] text-[#3fe0d0] uppercase">Secret Portals</div>
                    <div className="mt-2 font-serif text-lg leading-snug text-white/70">Seven swirling rings hide across the worlds. Each one leads somewhere unexpected.</div>
                    <div className="mt-4 flex gap-4 text-sm text-white/70"><span><b className="font-display text-xl text-[#3fe0d0]">{portals.length}</b>/7 portals</span><span><b className="font-display text-xl text-[#ffd98a]">{found.length}</b> discoveries</span></div>
                  </div>
                </Reveal>
              </div>
            </section>

            <footer className="relative px-6 pb-14 pt-24 text-center sm:px-12">
              <div className="font-display text-3xl tracking-[0.4em] text-gradient sm:text-5xl" style={{ paddingLeft: "0.4em" }}>URANOPHILE</div>
              <div className="mt-3 font-serif text-xl italic text-white/70">A Universe for Dreamers.</div>
              <div className="mt-8 flex flex-wrap justify-center gap-2">
                {NAV.slice(1).map((n) => <button key={n.id} onClick={() => go(n.id)} className="chip rounded-full px-4 py-2 text-[10px] tracking-[0.25em] uppercase">{n.label}</button>)}
              </div>
              <button onClick={() => { audio.sfx("click"); window.dispatchEvent(new Event("uranophile:open-about")); }} className="glass mx-auto mt-7 inline-flex items-center gap-2 rounded-full px-5 py-3 text-[10px] tracking-[.2em] text-white/75 uppercase transition hover:bg-white/10 hover:text-white"><Sparkles size={14}/> About the universe & send a review</button>
              <div className="mx-auto mt-10 max-w-2xl border-t border-white/10 pt-8">
                <div className="text-[9px] tracking-[.32em] text-white/35 uppercase">Created with curiosity by</div>
                <div className="mt-3 font-display text-xl tracking-[.18em] text-white/90">D SRI HARSHA</div>
                <a href="mailto:sriharsha1816@gmail.com" className="mt-2 inline-flex items-center gap-2 text-sm text-[#bcaaff] transition hover:text-white">sriharsha1816@gmail.com <ArrowUpRight size={13}/></a>
                <p className="mt-5 text-[9px] tracking-[.22em] text-white/25 uppercase">© {new Date().getFullYear()} URANOPHILE · A Universe for Dreamers</p>
              </div>
              <div className="mt-8 text-[10px] tracking-[0.3em] text-white/30 uppercase">Graphics: {quality} · Made for looking up</div>
            </footer>
          </>
        )}
      </div>

      {/* loader until the first frame */}
      <AnimatePresence>{!first && <motion.div key="ld" exit={{ opacity: 0 }} transition={{ duration: 1.2 }} className="absolute inset-0 z-[70]"><Loader /></motion.div>}</AnimatePresence>
    </div>
  );
}

function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 36 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.9, delay, ease: [0.2, 0.7, 0.2, 1] }} className="h-full">
      {children}
    </motion.div>
  );
}

// stamps the canvas clock when the user presses Enter
function EnterBridge({ entered, enterAt }: { entered: boolean; enterAt: MutableRefObject<number> }) {
  const { clock } = useThree();
  useEffect(() => {
    if (entered && enterAt.current < 0) enterAt.current = clock.elapsedTime;
  }, [entered]); // eslint-disable-line
  return null;
}
