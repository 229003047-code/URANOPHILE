import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { useApp, useQ, seededRng } from "../lib/app";
import { glowTexture, makeMoonMaps, nebulaTexture } from "../lib/textures";
import { GLSL_NOISE } from "./glsl";

export type Rv = number | { current: number };
export const rv = (v: Rv) => (typeof v === "number" ? v : v.current);
export const raw = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);

// ------------------------------------------------------------------ Canvas
export function SceneCanvas({ children, camera, shadows = false, onCreated, eventSource }: {
  children: ReactNode; camera?: Partial<{ position: [number, number, number]; fov: number; near: number; far: number }>;
  shadows?: boolean; onCreated?: () => void; eventSource?: React.RefObject<HTMLElement | null>;
}) {
  const { quality } = useApp();
  const q = useQ();
  // Adapt the render resolution when the device struggles or has spare headroom.
  // Keep the quality preset as the ceiling so the monitor never exceeds user settings.
  const [dprMax, setDprMax] = useState(q.dpr);
  useEffect(() => setDprMax(q.dpr), [q.dpr]);
  return (
    <Canvas
      shadows={shadows}
      {...(eventSource ? { eventSource: eventSource as React.RefObject<HTMLElement>, eventPrefix: "client" as const } : {})}
      dpr={[1, dprMax]}
      camera={{ fov: 50, near: 0.1, far: 3000, position: [0, 0, 10], ...camera }}
      gl={{ antialias: quality !== "low", preserveDrawingBuffer: true, powerPreference: "high-performance", alpha: false }}
      onCreated={({ gl }) => { gl.setClearColor("#02030a"); onCreated?.(); }}
      style={{ position: "absolute", inset: 0 }}
    >
      <PerformanceMonitor
        flipflops={3}
        onDecline={() => setDprMax((d) => Math.max(1, d - 0.25))}
        onIncline={() => setDprMax((d) => Math.min(q.dpr, d + 0.15))}
        onFallback={() => setDprMax(1)}
      />
      {children}
    </Canvas>
  );
}

// ------------------------------------------------------------------ Stars
export function StarField({ count = 5000, radius = 900, reveal = 1, size = 2.2, follow = true, tint = 1 }: {
  count?: number; radius?: number; reveal?: Rv; size?: number; follow?: boolean; tint?: number;
}) {
  const ref = useRef<THREE.Points>(null!);
  const mat = useRef<THREE.ShaderMaterial>(null!);
  const { gl } = useThree();
  const geo = useMemo(() => {
    const rnd = seededRng(42);
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
    const sz = new Float32Array(count), ph = new Float32Array(count);
    const palette = [[1, 1, 1], [0.7, 0.8, 1], [1, 0.85, 0.7], [0.85, 0.75, 1], [1, 0.75, 0.85]];
    for (let i = 0; i < count; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      pos.set([s * Math.cos(a) * radius, u * radius, s * Math.sin(a) * radius], i * 3);
      const p = palette[Math.floor(rnd() * palette.length)];
      const b = 0.5 + rnd() * 0.5;
      col.set([p[0] * b, p[1] * b, p[2] * b], i * 3);
      sz[i] = rnd() < 0.03 ? 3.2 + rnd() * 2 : 0.8 + rnd() * 1.4;
      ph[i] = rnd();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(sz, 1));
    g.setAttribute("aPhase", new THREE.BufferAttribute(ph, 1));
    return g;
  }, [count, radius]);
  useFrame(({ clock, camera }) => {
    mat.current.uniforms.uTime.value = clock.elapsedTime;
    mat.current.uniforms.uReveal.value = rv(reveal);
    if (follow) ref.current.position.copy(camera.position);
  });
  return (
    <points ref={ref} geometry={geo} frustumCulled={false} renderOrder={-10}>
      <shaderMaterial
        ref={mat} transparent depthWrite={false} blending={THREE.AdditiveBlending}
        uniforms={{ uTime: { value: 0 }, uReveal: { value: 0 }, uPx: { value: Math.min(2, gl.getPixelRatio()) * size / 2.2 }, uTint: { value: tint } }}
        vertexShader={`attribute float aSize; attribute vec3 aColor; attribute float aPhase; uniform float uTime,uReveal,uPx; varying vec3 vC; varying float vA;
        void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv;
          float tw=0.6+0.4*sin(uTime*(0.7+aPhase*2.2)+aPhase*60.);
          float rv=smoothstep(aPhase*0.8,aPhase*0.8+0.25,uReveal);
          vA=tw*rv; vC=aColor; gl_PointSize=aSize*uPx*(0.85+0.35*tw); }`}
        fragmentShader={`varying vec3 vC; varying float vA; uniform float uTint;
        void main(){ float d=length(gl_PointCoord-0.5); float a=pow(smoothstep(0.5,0.0,d),2.0); gl_FragColor=vec4(vC,a*vA); }`}
      />
    </points>
  );
}

// ------------------------------------------------------------------ Spiral galaxy
export function SpiralGalaxy({ count = 20000, radius = 60, reveal = 1, speed = 0.04, size = 1, arms = 4, twist = 5.5, inner = "#ffd9a8", mid = "#c9a0ff", outer = "#5aa8ff" }: {
  count?: number; radius?: number; reveal?: Rv; speed?: number; size?: number; arms?: number; twist?: number; inner?: string; mid?: string; outer?: string;
}) {
  const mat = useRef<THREE.ShaderMaterial>(null!);
  const { gl } = useThree();
  const geo = useMemo(() => {
    const rnd = seededRng(2024);
    const g1 = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), sz = new Float32Array(count);
    const cI = new THREE.Color(inner), cM = new THREE.Color(mid), cO = new THREE.Color(outer), tmp = new THREE.Color(), pink = new THREE.Color("#ff8fcf");
    for (let i = 0; i < count; i++) {
      let x: number, y: number, z: number, t: number;
      if (i < count * 0.16) { // bulge
        const r = Math.pow(rnd(), 2) * radius * 0.22;
        const u = rnd() * 2 - 1, a = rnd() * 6.283, s = Math.sqrt(1 - u * u);
        x = s * Math.cos(a) * r; y = u * r * 0.6; z = s * Math.sin(a) * r; t = r / radius;
      } else {
        const r = Math.pow(rnd(), 1.5) * radius;
        const arm = i % arms;
        const ang = (arm / arms) * 6.2832 + (r / radius) * twist + g1() * (0.35 + (r / radius) * 0.4);
        const sp = g1() * radius * 0.035 * (0.4 + r / radius);
        x = Math.cos(ang) * r + sp; z = Math.sin(ang) * r + g1() * radius * 0.03;
        y = g1() * radius * 0.04 * Math.pow(1 - r / radius, 1.5) + g1() * 0.15;
        t = r / radius;
      }
      pos.set([x, y, z], i * 3);
      if (t < 0.35) tmp.copy(cI).lerp(cM, t / 0.35); else tmp.copy(cM).lerp(cO, (t - 0.35) / 0.65);
      if (rnd() < 0.07 && t > 0.2) tmp.lerp(pink, 0.8);
      const b = 0.55 + rnd() * 0.6;
      col.set([tmp.r * b, tmp.g * b, tmp.b * b], i * 3);
      sz[i] = (rnd() < 0.02 ? 2.6 : 0.7 + rnd() * 1.3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(sz, 1));
    return g;
  }, [count, radius, arms, twist, inner, mid, outer]);
  useFrame(({ clock }) => { mat.current.uniforms.uTime.value = clock.elapsedTime; mat.current.uniforms.uReveal.value = rv(reveal); });
  return (
    <points geometry={geo} frustumCulled={false}>
      <shaderMaterial
        ref={mat} transparent depthWrite={false} blending={THREE.AdditiveBlending}
        uniforms={{ uTime: { value: 0 }, uReveal: { value: 0 }, uPx: { value: Math.min(2, gl.getPixelRatio()) }, uSpeed: { value: speed }, uSize: { value: size * radius * 0.7 } }}
        vertexShader={`attribute float aSize; attribute vec3 aColor; uniform float uTime,uPx,uSpeed,uSize; varying vec3 vC;
        void main(){ float r=length(position.xz); float a=uTime*uSpeed*(1.6/(0.25+r*0.04));
          float c=cos(a), s=sin(a); vec3 p=vec3(position.x*c-position.z*s, position.y, position.x*s+position.z*c);
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vC=aColor;
          gl_PointSize=clamp(aSize*uPx*uSize/(-mv.z)*1.0, 0.8, 14.*uPx); }`}
        fragmentShader={`varying vec3 vC; uniform float uReveal;
        void main(){ float d=length(gl_PointCoord-0.5); float a=pow(smoothstep(0.5,0.0,d),1.6)*0.8*uReveal; gl_FragColor=vec4(vC*1.1,a); }`}
      />
    </points>
  );
}

// ------------------------------------------------------------------ Sprites
export function Halo({ color = "#8fb8ff", size = 3, inner = 0.7, opacity = 1, fade = 1 }: { color?: string; size?: number; inner?: number; opacity?: number; fade?: Rv }) {
  const map = useMemo(() => glowTexture(inner, "halo"), [inner]);
  const m = useRef<THREE.SpriteMaterial>(null!);
  useFrame(() => { m.current.opacity = opacity * rv(fade); });
  return (
    <sprite scale={[size, size, 1]} renderOrder={2}>
      <spriteMaterial ref={m} map={map} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
    </sprite>
  );
}
export function Glow({ color = "#fff", size = 3, opacity = 1, position }: { color?: string; size?: number; opacity?: number; position?: [number, number, number] }) {
  const map = useMemo(() => glowTexture(0, "glow"), []);
  return (
    <sprite scale={[size, size, 1]} position={position}>
      <spriteMaterial map={map} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
    </sprite>
  );
}

export interface NebulaItem { pos: [number, number, number]; scale: number; color: string; seed: number; opacity?: number }
export function NebulaClouds({ items, reveal = 1 }: { items: NebulaItem[]; reveal?: Rv }) {
  const mats = useRef<THREE.SpriteMaterial[]>([]);
  useFrame(({ clock }) => {
    mats.current.forEach((m, i) => { if (m) { m.rotation = clock.elapsedTime * 0.01 * (i % 2 ? 1 : -1) + i; m.opacity = (items[i].opacity ?? 0.6) * rv(reveal); } });
  });
  return (
    <>
      {items.map((it, i) => (
        <sprite key={i} position={it.pos} scale={[it.scale, it.scale, 1]} renderOrder={-5}>
          <spriteMaterial ref={(m) => { if (m) mats.current[i] = m; }} map={nebulaTexture(it.seed)} color={it.color} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
        </sprite>
      ))}
    </>
  );
}

// ------------------------------------------------------------------ Procedural planets
export interface PlanetStyle { type: number; c: [string, string, string, string]; scale: number; bands: number; atmo: string; atmoStrength: number }
export const STYLES: Record<string, PlanetStyle> = {
  sun: { type: 4, c: ["#ff7a18", "#ffd24a", "#fff3b0", "#ff4500"], scale: 3, bands: 0, atmo: "#ffb347", atmoStrength: 0 },
  mercury: { type: 0, c: ["#7d756c", "#b5aca0", "#4e4842", "#fff"], scale: 3.2, bands: 0, atmo: "#999", atmoStrength: 0 },
  venus: { type: 3, c: ["#e8c58a", "#c98f4e", "#f6e1b4", "#fff"], scale: 2, bands: 5, atmo: "#ffcf8a", atmoStrength: 0.8 },
  earth: { type: 2, c: ["#1a56b0", "#2e8b4a", "#b2a063", "#ffffff"], scale: 2.1, bands: 0, atmo: "#66b6ff", atmoStrength: 1.1 },
  mars: { type: 0, c: ["#b04a26", "#e0925a", "#6a2a16", "#fff"], scale: 2.6, bands: 0, atmo: "#ff9a66", atmoStrength: 0.45 },
  jupiter: { type: 1, c: ["#e8d0a8", "#b3724a", "#f6ead2", "#8a4a32"], scale: 2, bands: 16, atmo: "#ffd9a8", atmoStrength: 0.35 },
  saturn: { type: 1, c: ["#efdcab", "#cdaf76", "#f7efd4", "#a88a54"], scale: 2, bands: 11, atmo: "#ffe6b0", atmoStrength: 0.35 },
  uranus: { type: 3, c: ["#8fe3ea", "#6cc7dc", "#d2f8f8", "#fff"], scale: 2, bands: 4, atmo: "#9ff", atmoStrength: 0.8 },
  neptune: { type: 3, c: ["#2848d0", "#3d78f0", "#8db2ff", "#fff"], scale: 2, bands: 7, atmo: "#6a8cff", atmoStrength: 0.9 },
};

const PLANET_VERT = `varying vec3 vObj; varying vec3 vN; varying vec3 vView;
void main(){ vObj=position; vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vView=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const PLANET_FRAG = `${GLSL_NOISE}
uniform int uType; uniform vec3 uC1,uC2,uC3,uC4,uAtmo,uLightDir; uniform float uScale,uTime,uBands,uAtmoS,uFade;
varying vec3 vObj; varying vec3 vN; varying vec3 vView;
void main(){
  vec3 p=normalize(vObj); vec3 col=vec3(0.);
  if(uType==0){ float n=fbm(p*uScale); float n2=fbm(p*uScale*5.+3.);
    col=mix(uC1,uC2,smoothstep(.3,.7,n)); col=mix(col,uC3,smoothstep(.55,.85,n2)*.55); col*=.75+.5*n2;
    float cr=smoothstep(.02,.0,abs(fbm(p*9.)-.5)-.015); col*=1.-cr*.15; }
  else if(uType==1){ float lat=p.y; float w=fbm(vec3(p.x*3.,p.y*9.,p.z*3.)+uTime*.01)*.5;
    float b=sin((lat+w*.18)*uBands+fbm(p*4.)*2.2)*.5+.5; float b2=fbm(vec3(p.x*2.2,lat*uBands*.5+w,p.z*2.2));
    col=mix(uC1,uC2,b); col=mix(col,uC3,smoothstep(.35,.85,b2)); col=mix(col,uC4,smoothstep(.62,1.,fbm(p*12.))*.3);
    vec3 spot=normalize(vec3(.8,-.25,.55)); float sd=length(p-spot); col=mix(col,uC4*1.1,smoothstep(.2,.05,sd)*.7*step(uBands,18.)*step(14.,uBands)); }
  else if(uType==2){ float h=fbm(p*uScale+1.); float land=smoothstep(.5,.535,h);
    vec3 oc=mix(uC1*.45,uC1,smoothstep(.2,.5,h)); vec3 lc=mix(uC2,uC3,smoothstep(.54,.78,fbm(p*uScale*2.+5.)));
    col=mix(oc,lc,land); float ice=smoothstep(.8,.9,abs(p.y)+(fbm(p*6.)-.5)*.15); col=mix(col,vec3(.95),ice);
    float cl=smoothstep(.5,.78,fbm(p*3.4+vec3(uTime*.012,0.,0.))); col=mix(col,vec3(1.),cl*.85); }
  else if(uType==3){ float b=fbm(vec3(p.x*2.,p.y*6.+sin(p.y*uBands)*.3,p.z*2.)); col=mix(uC1,uC2,b);
    col=mix(col,uC3,smoothstep(.55,.9,fbm(p*5.+uTime*.01))*.5); col+=sin(p.y*uBands*3.)*.02; }
  else { float t=uTime*.07; float n=fbm(p*uScale*2.+vec3(t,t*.5,-t)); float n2=fbm(p*uScale*6.-vec3(t));
    col=mix(uC1,uC2,smoothstep(.25,.75,n)); col=mix(col,uC3,smoothstep(.55,.9,n2)*.7); col=mix(col,uC4*.6,smoothstep(.55,.7,fbm(p*3.-t))*.25);
    float f=pow(1.-max(dot(normalize(vN),normalize(vView)),0.),2.); col+=uAtmo*f*.8; gl_FragColor=vec4(col*1.35*uFade,1.); return; }
  vec3 N=normalize(vN); float ndl=dot(N,normalize(uLightDir)); float diff=smoothstep(-.12,.9,ndl);
  vec3 lit=col*(.025+diff*1.2);
  float fres=pow(1.-max(dot(N,normalize(vView)),0.),3.); lit+=uAtmo*fres*uAtmoS*(.12+max(ndl+.25,0.)*.9);
  gl_FragColor=vec4(lit*uFade,1.);
}`;

export function Planet({ style, radius = 1, spin = 0.1, tilt = 0, sunAt, lightDir = [1, 0.3, 0.6], seg = 64, halo = true, fade = 1, children, onClick, onOver, onOut }: {
  fade?: Rv; style: PlanetStyle; radius?: number; spin?: number; tilt?: number; sunAt?: THREE.Vector3; lightDir?: [number, number, number]; seg?: number; halo?: boolean;
  children?: ReactNode; onClick?: (e: any) => void; onOver?: (e: any) => void; onOut?: (e: any) => void;
}) {
  const mesh = useRef<THREE.Mesh>(null!);
  const mat = useRef<THREE.ShaderMaterial>(null!);
  const wp = useMemo(() => new THREE.Vector3(), []);
  const uniforms = useMemo(() => ({
    uType: { value: style.type }, uC1: { value: raw(style.c[0]) }, uC2: { value: raw(style.c[1]) }, uC3: { value: raw(style.c[2]) }, uC4: { value: raw(style.c[3]) },
    uAtmo: { value: raw(style.atmo) }, uAtmoS: { value: style.atmoStrength }, uScale: { value: style.scale }, uBands: { value: style.bands },
    uTime: { value: 0 }, uFade: { value: 1 }, uLightDir: { value: new THREE.Vector3(...lightDir).normalize() },
  }), [style]); // eslint-disable-line
  const { reduced } = useApp();
  useFrame(({ clock }, dt) => {
    mesh.current.rotation.y += dt * spin * (reduced ? 0.3 : 1);
    mat.current.uniforms.uTime.value = clock.elapsedTime; mat.current.uniforms.uFade.value = rv(fade);
    if (sunAt) { mesh.current.getWorldPosition(wp); mat.current.uniforms.uLightDir.value.copy(sunAt).sub(wp).normalize(); }
  });
  return (
    <group rotation={[0, 0, tilt]}>
      <mesh ref={mesh} scale={radius} onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
        <sphereGeometry args={[1, seg, seg / 2]} />
        <shaderMaterial ref={mat} uniforms={uniforms} vertexShader={PLANET_VERT} fragmentShader={PLANET_FRAG} />
      </mesh>
      {halo && style.atmoStrength > 0 && <Halo color={style.atmo} size={radius * 2.7} inner={0.74} opacity={0.5 + style.atmoStrength * 0.4} fade={fade} />}
      {style.type === 4 && <Halo color="#ff9a3a" size={radius * 5} inner={0.2} opacity={0.9} fade={fade} />}
      {children}
    </group>
  );
}

export function PlanetRings({ inner = 1.3, outer = 2.3, colorA = "#d8c49a", colorB = "#8f7a58", tilt = 0.45, opacity = 0.92 }: { inner?: number; outer?: number; colorA?: string; colorB?: string; tilt?: number; opacity?: number }) {
  return (
    <mesh rotation={[Math.PI / 2 + tilt, 0, 0]} renderOrder={1}>
      <ringGeometry args={[inner, outer, 128, 1]} />
      <shaderMaterial transparent side={THREE.DoubleSide} depthWrite={false}
        uniforms={{ uIn: { value: inner }, uOut: { value: outer }, uA: { value: raw(colorA) }, uB: { value: raw(colorB) }, uO: { value: opacity } }}
        vertexShader={`varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`}
        fragmentShader={`${GLSL_NOISE} uniform float uIn,uOut,uO; uniform vec3 uA,uB; varying vec3 vP;
        void main(){ float r=length(vP.xy); float t=(r-uIn)/(uOut-uIn); float n=fbm(vec3(t*38.,1.3,.7)); float n2=noise(vec3(t*140.,2.,3.));
          float a=smoothstep(0.,.06,t)*smoothstep(1.,.93,t); a*=.25+.75*n; a*=.7+.3*n2; a*=smoothstep(0.,.025,abs(t-.62)); a*=1.-.7*smoothstep(.08,0.,abs(t-.38))*0.;
          vec3 c=mix(uB,uA,n); gl_FragColor=vec4(c*(.7+.5*n2),a*uO); }`}
      />
    </mesh>
  );
}

// ------------------------------------------------------------------ Moon mesh
export function MoonMesh({ radius = 5, spin = 0.01, bumpScale = 0.68, children, onClick, onOver, onOut, texSize }: {
  radius?: number; spin?: number; bumpScale?: number; children?: ReactNode; texSize?: number;
  onClick?: (e: any) => void; onOver?: (e: any) => void; onOut?: (e: any) => void;
}) {
  const q = useQ();
  const maps = useMemo(() => makeMoonMaps(texSize ?? q.tex), [texSize, q.tex]);
  const ref = useRef<THREE.Group>(null!);
  const { reduced } = useApp();
  useFrame((_, dt) => { ref.current.rotation.y += dt * spin * (reduced ? 0.3 : 1); });
  return (
    <group ref={ref}>
      <mesh castShadow receiveShadow onClick={onClick} onPointerOver={onOver} onPointerOut={onOut}>
        <sphereGeometry args={[radius, q.seg * 2, q.seg]} />
        <meshStandardMaterial map={maps.color} bumpMap={maps.bump} bumpScale={bumpScale} color="#edf0f6" roughness={0.98} metalness={0} />
      </mesh>
      {children}
    </group>
  );
}

// ------------------------------------------------------------------ Shooting stars
export function ShootingStars({ rate = 0.3, dist = 60, color = "#cfe4ff" }: { rate?: number; dist?: number; color?: string }) {
  const { reduced } = useApp();
  const N = 8;
  const lines = useRef<THREE.LineSegments>(null!);
  const heads = useRef<THREE.Points>(null!);
  const st = useMemo(() => Array.from({ length: N }, () => ({ on: false, life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), len: 1 })), []);
  const geoL = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    return g;
  }, []);
  const geoH = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    return g;
  }, []);
  const map = useMemo(() => glowTexture(0, "glow"), []);
  const base = useMemo(() => new THREE.Color(color), [color]);
  const timer = useRef(0.5);
  const tmp = useMemo(() => ({ f: new THREE.Vector3(), r: new THREE.Vector3(), u: new THREE.Vector3(), d: new THREE.Vector3() }), []);
  useFrame(({ camera }, dt) => {
    timer.current -= dt;
    if (timer.current < 0) {
      timer.current = (0.4 + Math.random() * 1.4) / Math.max(0.05, rate * (reduced ? 0.3 : 1));
      const s = st.find((x) => !x.on);
      if (s) {
        camera.getWorldDirection(tmp.f); tmp.r.crossVectors(tmp.f, camera.up).normalize(); tmp.u.crossVectors(tmp.r, tmp.f).normalize();
        const dir = Math.random() < 0.5 ? 1 : -1;
        const hw = dist * 0.8, hh = dist * 0.4;
        s.p.copy(camera.position).addScaledVector(tmp.f, dist).addScaledVector(tmp.r, -dir * hw * (0.2 + Math.random() * 0.8)).addScaledVector(tmp.u, hh * (0.1 + Math.random() * 0.9));
        s.v.copy(tmp.r).multiplyScalar(dir * (0.8 + Math.random() * 0.3)).addScaledVector(tmp.u, -(0.25 + Math.random() * 0.3)).normalize().multiplyScalar(dist * (0.9 + Math.random() * 0.6));
        s.max = 0.9 + Math.random() * 0.8; s.life = 0; s.on = true; s.len = dist * (0.14 + Math.random() * 0.12);
      }
    }
    const pl = geoL.attributes.position.array as Float32Array, cl = geoL.attributes.color.array as Float32Array;
    const ph = geoH.attributes.position.array as Float32Array, ch = geoH.attributes.color.array as Float32Array;
    st.forEach((s, i) => {
      if (s.on) {
        s.life += dt; s.p.addScaledVector(s.v, dt);
        if (s.life > s.max) s.on = false;
      }
      const a = s.on ? Math.sin((s.life / s.max) * Math.PI) : 0;
      tmp.d.copy(s.v).normalize().multiplyScalar(s.len);
      pl.set([s.p.x, s.p.y, s.p.z, s.p.x - tmp.d.x, s.p.y - tmp.d.y, s.p.z - tmp.d.z], i * 6);
      cl.set([base.r * a, base.g * a, base.b * a, 0, 0, 0], i * 6);
      ph.set([s.p.x, s.p.y, s.p.z], i * 3);
      ch.set([base.r * a, base.g * a, base.b * a], i * 3);
    });
    geoL.attributes.position.needsUpdate = geoL.attributes.color.needsUpdate = true;
    geoH.attributes.position.needsUpdate = geoH.attributes.color.needsUpdate = true;
  });
  return (
    <>
      <lineSegments ref={lines} geometry={geoL} frustumCulled={false}>
        <lineBasicMaterial vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </lineSegments>
      <points ref={heads} geometry={geoH} frustumCulled={false}>
        <pointsMaterial vertexColors map={map} size={14} sizeAttenuation={false} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
    </>
  );
}

// ------------------------------------------------------------------ Astronaut
export function Astronaut({ scale = 1, walking = false, wave = false, ...rest }: { scale?: number; walking?: boolean; wave?: boolean } & Record<string, any>) {
  const armL = useRef<THREE.Group>(null!), armR = useRef<THREE.Group>(null!), legL = useRef<THREE.Group>(null!), legR = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (walking) {
      const s = Math.sin(t * 7) * 0.7;
      legL.current.rotation.x = s; legR.current.rotation.x = -s; armL.current.rotation.x = -s * 0.8; armR.current.rotation.x = s * 0.8;
    } else {
      legL.current.rotation.x = Math.sin(t * 1.1) * 0.25 + 0.1; legR.current.rotation.x = Math.sin(t * 1.1 + 2) * 0.25 - 0.1;
      armL.current.rotation.x = Math.sin(t * 0.9) * 0.3; armR.current.rotation.x = wave ? Math.PI - 0.5 + Math.sin(t * 6) * 0.35 : Math.sin(t * 0.9 + 1) * 0.3;
      armR.current.rotation.z = wave ? -0.4 : 0;
    }
  });
  const white = <meshStandardMaterial color="#eef1f8" roughness={0.55} metalness={0.05} />;
  return (
    <group scale={scale} {...rest}>
      <mesh castShadow position={[0, 0.2, 0]}><capsuleGeometry args={[0.28, 0.42, 6, 16]} />{white}</mesh>
      <mesh castShadow position={[0, 0.25, -0.3]}><boxGeometry args={[0.44, 0.6, 0.22]} /><meshStandardMaterial color="#cfd5e4" roughness={0.6} /></mesh>
      <mesh position={[0, 0.3, 0.27]}><boxGeometry args={[0.22, 0.16, 0.03]} /><meshStandardMaterial color="#ff8a4c" emissive="#ff6a1c" emissiveIntensity={0.5} /></mesh>
      <mesh castShadow position={[0, 0.82, 0]}><sphereGeometry args={[0.28, 24, 24]} />{white}</mesh>
      <mesh position={[0, 0.82, 0.1]} scale={[1, 0.82, 0.8]}><sphereGeometry args={[0.24, 24, 24]} /><meshStandardMaterial color="#d9a441" metalness={0.9} roughness={0.12} emissive="#3b2300" emissiveIntensity={0.7} /></mesh>
      <group ref={armL} position={[-0.36, 0.42, 0]}><mesh castShadow position={[0, -0.22, 0]}><capsuleGeometry args={[0.09, 0.32, 4, 10]} />{white}</mesh></group>
      <group ref={armR} position={[0.36, 0.42, 0]}><mesh castShadow position={[0, -0.22, 0]}><capsuleGeometry args={[0.09, 0.32, 4, 10]} />{white}</mesh></group>
      <group ref={legL} position={[-0.14, -0.15, 0]}><mesh castShadow position={[0, -0.3, 0]}><capsuleGeometry args={[0.11, 0.38, 4, 10]} />{white}</mesh><mesh position={[0, -0.58, 0.05]}><boxGeometry args={[0.2, 0.1, 0.3]} /><meshStandardMaterial color="#8d93a8" /></mesh></group>
      <group ref={legR} position={[0.14, -0.15, 0]}><mesh castShadow position={[0, -0.3, 0]}><capsuleGeometry args={[0.11, 0.38, 4, 10]} />{white}</mesh><mesh position={[0, -0.58, 0.05]}><boxGeometry args={[0.2, 0.1, 0.3]} /><meshStandardMaterial color="#8d93a8" /></mesh></group>
    </group>
  );
}

// ------------------------------------------------------------------ Secret portal
export function SecretPortal({ id, target, params, position, color = "#9d7bff", size = 0.6, label }: {
  id: string; target: any; params?: any; position: [number, number, number]; color?: string; size?: number; label?: string;
}) {
  const { findPortal, portals } = useApp();
  const grp = useRef<THREE.Group>(null!);
  const mat = useRef<THREE.ShaderMaterial>(null!);
  const known = portals.includes(id);
  useFrame(({ clock, camera }) => {
    mat.current.uniforms.uTime.value = clock.elapsedTime;
    grp.current.quaternion.copy(camera.quaternion);
    grp.current.scale.setScalar(size * (1 + Math.sin(clock.elapsedTime * 2) * 0.06));
  });
  useEffect(() => () => { document.body.style.cursor = ""; }, []);
  return (
    <group position={position}>
      <group ref={grp}
        onClick={(e) => { e.stopPropagation(); findPortal(id, target, params); }}
        onPointerOver={() => { document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { document.body.style.cursor = ""; }}>
        <mesh>
          <circleGeometry args={[1, 48]} />
          <shaderMaterial ref={mat} transparent depthWrite={false} blending={THREE.AdditiveBlending}
            uniforms={{ uTime: { value: 0 }, uC: { value: raw(color) }, uK: { value: known ? 1 : 0.55 } }}
            vertexShader={`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`}
            fragmentShader={`varying vec2 vUv; uniform float uTime,uK; uniform vec3 uC;
            void main(){ vec2 p=vUv-.5; float r=length(p)*2.; float a=atan(p.y,p.x);
              float sw=sin(a*3.+r*12.-uTime*3.)*.5+.5; float ring=smoothstep(.06,0.,abs(r-.82)); float core=smoothstep(.8,0.,r)*(.25+.5*sw);
              float edge=smoothstep(1.,.9,r); gl_FragColor=vec4(uC*(ring*1.6+core)*edge*uK, (ring+core)*edge*uK); }`} />
        </mesh>
        <mesh visible={false}><circleGeometry args={[1.6, 8]} /><meshBasicMaterial /></mesh>
      </group>
      {label && null}
    </group>
  );
}

// ------------------------------------------------------------------ first-person look controls
export function LookControls({ pos, look, fov = 60, down = 0.5, up = 1.4 }: { pos: [number, number, number]; look: [number, number, number]; fov?: number; down?: number; up?: number }) {
  const { camera } = useThree();
  const ctl = useRef<any>(null);
  useEffect(() => {
    const p = new THREE.Vector3(...pos), l = new THREE.Vector3(...look);
    camera.position.copy(p); (camera as THREE.PerspectiveCamera).fov = fov; (camera as THREE.PerspectiveCamera).updateProjectionMatrix();
    ctl.current?.target.copy(p).add(l.clone().sub(p).normalize().multiplyScalar(0.01)); camera.lookAt(l);
    const wheel = (e: WheelEvent) => { const c = camera as THREE.PerspectiveCamera; c.fov = THREE.MathUtils.clamp(c.fov + e.deltaY * 0.03, 28, 80); c.updateProjectionMatrix(); };
    const el = document.querySelector("canvas"); el?.addEventListener("wheel", wheel, { passive: true });
    return () => el?.removeEventListener("wheel", wheel);
  }, [camera]); // eslint-disable-line
  return <OrbitControls ref={ctl} makeDefault enableZoom={false} enablePan={false} rotateSpeed={-0.35} minDistance={0.01} maxDistance={0.01} enableDamping dampingFactor={0.07} minPolarAngle={Math.PI / 2 - down} maxPolarAngle={Math.PI / 2 + up} />;
}
