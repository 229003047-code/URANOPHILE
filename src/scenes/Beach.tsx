import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import gsap from "gsap";
import * as THREE from "three";
import { Heart, Pause, Play, Footprints } from "lucide-react";
import { seededRng, useApp, useQ } from "../lib/app";
import { audio } from "../lib/audio";
import { cloudTexture, glowTexture, makeMoonMaps } from "../lib/textures";
import { SceneCanvas, SecretPortal } from "../three/common";
import { GLSL_NOISE } from "../three/glsl";
import RelaxOverlay from "../ui/RelaxOverlay";

// ---------------------------------------------------------------- time of day presets
interface Preset { name: string; elev: number; top: string; hor: string; sun: string; stars: number; sunI: number; hemiI: number; moonI: number; deep: string; shallow: string; cloud: string; cloudOp: number; birds: number; night: number }
const PRESETS: Preset[] = [
  { name: "Afternoon", elev: 0.62, top: "#2a78e0", hor: "#a9d4f5", sun: "#fff3d6", stars: 0, sunI: 3.2, hemiI: 0.9, moonI: 0, deep: "#0a6a8a", shallow: "#58e0d0", cloud: "#ffffff", cloudOp: 0.95, birds: 1, night: 0 },
  { name: "Golden Hour", elev: 0.24, top: "#4a78c4", hor: "#ffcf9a", sun: "#ffd08a", stars: 0, sunI: 2.6, hemiI: 0.7, moonI: 0, deep: "#0b5675", shallow: "#4fc8b4", cloud: "#ffe2c0", cloudOp: 0.92, birds: 1, night: 0 },
  { name: "Sunset", elev: 0.035, top: "#2a3282", hor: "#ff7a4a", sun: "#ff7b3a", stars: 0.1, sunI: 1.5, hemiI: 0.5, moonI: 0, deep: "#241f58", shallow: "#d0708a", cloud: "#ff9a7a", cloudOp: 0.88, birds: 0.9, night: 0.05 },
  { name: "Twilight", elev: -0.14, top: "#141a54", hor: "#8a4f92", sun: "#ff5a6a", stars: 0.55, sunI: 0.25, hemiI: 0.35, moonI: 0.25, deep: "#0a1640", shallow: "#35507c", cloud: "#8a6a9a", cloudOp: 0.6, birds: 0.2, night: 0.5 },
  { name: "Moonlit Night", elev: -0.45, top: "#030616", hor: "#13204a", sun: "#8899cc", stars: 1, sunI: 0, hemiI: 0.28, moonI: 1.1, deep: "#030a1e", shallow: "#14305a", cloud: "#2a3860", cloudOp: 0.4, birds: 0, night: 1 },
];
const SOLID = PRESETS.map((p) => ({ ...p, c: { top: new THREE.Color(p.top), hor: new THREE.Color(p.hor), sun: new THREE.Color(p.sun), deep: new THREE.Color(p.deep), shallow: new THREE.Color(p.shallow), cloud: new THREE.Color(p.cloud) } }));

function makeEnv() {
  return { sunDir: new THREE.Vector3(0, 0.5, -1).normalize(), top: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Color(), deep: new THREE.Color(), shallow: new THREE.Color(), cloud: new THREE.Color(), stars: 0, sunI: 1, hemiI: 1, moonI: 0, cloudOp: 1, birds: 1, night: 0, cur: 0 };
}
type Env = ReturnType<typeof makeEnv>;
const MOON_DIR = new THREE.Vector3(-0.35, 0.5, -1).normalize();

function EnvController({ env, target, speed = 1.6 }: { env: React.MutableRefObject<Env>; target: React.MutableRefObject<number>; speed?: number }) {
  useFrame((_, dt) => {
    const e = env.current;
    e.cur = THREE.MathUtils.damp(e.cur, target.current, speed, dt);
    const i = Math.min(3, Math.floor(e.cur)), f = e.cur - i;
    const a = SOLID[i], b = SOLID[i + 1];
    const L = (x: number, y: number) => x + (y - x) * f;
    e.top.copy(a.c.top).lerp(b.c.top, f); e.hor.copy(a.c.hor).lerp(b.c.hor, f); e.sun.copy(a.c.sun).lerp(b.c.sun, f);
    e.deep.copy(a.c.deep).lerp(b.c.deep, f); e.shallow.copy(a.c.shallow).lerp(b.c.shallow, f); e.cloud.copy(a.c.cloud).lerp(b.c.cloud, f);
    e.stars = L(a.stars, b.stars); e.sunI = L(a.sunI, b.sunI); e.hemiI = L(a.hemiI, b.hemiI); e.moonI = L(a.moonI, b.moonI);
    e.cloudOp = L(a.cloudOp, b.cloudOp); e.birds = L(a.birds, b.birds); e.night = L(a.night, b.night);
    const el = L(a.elev, b.elev);
    e.sunDir.set(0.28, el * 1.0, -1).normalize();
    e.sunDir.y = el; e.sunDir.x = 0.28 * (1 - Math.abs(el) * 0.4); e.sunDir.z = -Math.sqrt(Math.max(0.01, 1 - el * el - e.sunDir.x * e.sunDir.x));
  });
  return null;
}

// ---------------------------------------------------------------- GLSL
const SKY = `${GLSL_NOISE}
uniform vec3 uTop,uHorizon,uSunDir,uSunColor; uniform float uStars,uTime;
vec3 skyCol(vec3 d){
  float h=max(d.y,0.); float t=pow(h,0.42);
  vec3 col=mix(uHorizon,uTop,t);
  if(d.y<0.) col=uHorizon;
  float sd=max(dot(d,uSunDir),0.);
  col+=uSunColor*pow(sd,5.)*0.3*(1.-0.6*t);
  col+=uSunColor*pow(sd,32.)*0.55;
  col+=uSunColor*smoothstep(0.99935,0.99975,sd)*7.;
  col+=uHorizon*pow(max(1.-abs(d.y)*4.,0.),3.)*(0.15+pow(sd,3.)*0.6);
  if(uStars>0.01&&d.y>0.01){ vec3 sp=d*360.; vec3 id=floor(sp); float r=hash13(id); vec3 f=fract(sp)-.5; float st=step(0.9965,r)*smoothstep(.3,.0,length(f)); float tw=.6+.4*sin(uTime*2.+r*100.); col+=vec3(.9,.95,1.)*st*tw*uStars*smoothstep(0.,.12,d.y); }
  return col;
}`;
const skyUniforms = () => ({ uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color() }, uStars: { value: 0 }, uTime: { value: 0 } });
function syncSky(u: any, e: Env, t: number) {
  u.uTop.value.copy(e.top); u.uHorizon.value.copy(e.hor); u.uSunDir.value.copy(e.sunDir); u.uSunColor.value.copy(e.sun); u.uStars.value = e.stars; u.uTime.value = t;
}

function Sky({ env }: { env: React.MutableRefObject<Env> }) {
  const g = useRef<THREE.Mesh>(null!);
  const u = useMemo(skyUniforms, []);
  useFrame(({ clock, camera }) => { g.current.position.copy(camera.position); syncSky(u, env.current, clock.elapsedTime); });
  return (
    <mesh ref={g} renderOrder={-20} frustumCulled={false}>
      <sphereGeometry args={[1500, 48, 32]} />
      <shaderMaterial side={THREE.BackSide} depthWrite={false} uniforms={u}
        vertexShader={`varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`}
        fragmentShader={`${SKY} varying vec3 vD; void main(){ gl_FragColor=vec4(skyCol(normalize(vD)),1.); }`} />
    </mesh>
  );
}

const WAVES = `
vec3 waves(vec2 p,float t,float amp){
  float h=0.,gx=0.,gz=0.;
  vec2 D[5]; D[0]=normalize(vec2(.1,1.)); D[1]=normalize(vec2(.45,1.)); D[2]=normalize(vec2(-.5,1.)); D[3]=normalize(vec2(.9,.4)); D[4]=normalize(vec2(-.7,.7));
  float K[5]; K[0]=.28; K[1]=.52; K[2]=.88; K[3]=1.9; K[4]=3.6;
  float A[5]; A[0]=.34; A[1]=.17; A[2]=.075; A[3]=.03; A[4]=.012;
  for(int i=0;i<5;i++){ float k=K[i]; float w=sqrt(9.8*k)*.75; float ph=k*dot(D[i],p)-w*t; float s=sin(ph); float c=cos(ph); h+=A[i]*s*amp; gx+=A[i]*k*D[i].x*c*amp; gz+=A[i]*k*D[i].y*c*amp; }
  return vec3(h,gx,gz);
}`;

function Water({ env }: { env: React.MutableRefObject<Env> }) {
  const q = useQ();
  const u = useMemo(() => ({ ...skyUniforms(), uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() }, uNight: { value: 0 } }), []);
  useFrame(({ clock }) => { const e = env.current; syncSky(u, e, clock.elapsedTime); u.uDeep.value.copy(e.deep); u.uShallow.value.copy(e.shallow); u.uNight.value = e.night; });
  const seg = q.seg > 48 ? 220 : 120;
  return (
    <mesh position={[0, 0, -240]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[560, 500, seg, seg]} />
      <shaderMaterial transparent depthWrite={false} uniforms={u}
        vertexShader={`${WAVES} varying vec3 vW; uniform float uTime;
        void main(){ vec3 p=position; vec4 w0=modelMatrix*vec4(p,1.); float depth=max((6.-w0.z)*.05,0.); float amp=smoothstep(0.,.6,depth);
          vec3 wv=waves(w0.xz,uTime,amp); w0.y+=wv.x; vW=w0.xyz; gl_Position=projectionMatrix*viewMatrix*w0; }`}
        fragmentShader={`${SKY} ${WAVES} uniform vec3 uDeep,uShallow; uniform float uNight; varying vec3 vW;
        void main(){
          float depth=max((6.-vW.z)*.05,0.); float amp=smoothstep(0.,.6,depth);
          vec3 wv=waves(vW.xz,uTime,amp);
          vec2 q=vW.xz*.9; float n1=noise(vec3(q,uTime*.35)); float n2=noise(vec3(q*2.7+7.,uTime*.5));
          vec3 N=normalize(vec3(-wv.y*1.4+(n1-.5)*.1,1.,-wv.z*1.4+(n2-.5)*.1));
          vec3 V=normalize(cameraPosition-vW); float dist=length(cameraPosition-vW);
          float fr=pow(1.-max(dot(N,V),0.),4.)*.92+.05;
          vec3 R=reflect(-V,N); R.y=abs(R.y);
          vec3 refl=skyCol(R);
          vec3 body=mix(uShallow,uDeep,smoothstep(.0,1.9,depth));
          body*=.8+.4*(wv.x*1.8+.5)*(1.-uNight*.4);
          vec3 col=mix(body,refl,clamp(fr,0.,1.));
          float glit=pow(max(dot(R,uSunDir),0.),420.)*(.5+n2)*6.; col+=uSunColor*glit;
          col+=uSunColor*pow(max(dot(R,uSunDir),0.),40.)*.25*fr;
          // shore swash + foam
          float zEdge=5.1+1.2*(.5+.5*sin(uTime*.55+vW.x*.05+n1*2.))+.0;
          float edge=smoothstep(zEdge+.4,zEdge-1.8,vW.z);
          float foamLine=smoothstep(.75,.0,abs(vW.z-(zEdge-.35)))*(.55+.45*noise(vec3(vW.x*1.5,vW.z*2.,uTime*.3)));
          float crest=smoothstep(.22,.42,wv.x)*smoothstep(.0,.5,depth)*smoothstep(2.8,.8,depth)*noise(vec3(vW.xz*1.3,uTime*.4));
          float foam=clamp(foamLine*.95+crest*.8,0.,1.);
          vec3 foamC=mix(vec3(.9,.96,1.),uHorizon*1.1+.2,.25)*(1.-uNight*.65);
          col=mix(col,foamC,foam);
          float fog=1.-exp(-dist*.0075); col=mix(col,uHorizon,clamp(fog,0.,1.));
          float alpha=mix(.55,.97,smoothstep(0.,1.,depth)); alpha=mix(alpha,1.,fr); alpha*=edge; alpha=max(alpha,foam*edge);
          gl_FragColor=vec4(col,alpha); }`} />
    </mesh>
  );
}

const sandY = (x: number, z: number) => (z - 6) * 0.05 + (Math.sin(x * 0.13 + z * 0.07) + Math.sin(x * 0.05 - z * 0.11) * 0.8) * 0.5 * THREE.MathUtils.smoothstep(z, 12, 30);

function Sand({ env }: { env: React.MutableRefObject<Env> }) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(260, 130, 130, 65); g.rotateX(-Math.PI / 2); g.translate(0, 0, 10);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, sandY(p.getX(i), p.getZ(i)));
    g.computeVertexNormals(); return g;
  }, []);
  const u = useMemo(() => ({ ...skyUniforms(), uSunI: { value: 1 }, uHemi: { value: 1 }, uMoonI: { value: 0 }, uMoonDir: { value: MOON_DIR.clone() } }), []);
  useFrame(({ clock }) => { const e = env.current; syncSky(u, e, clock.elapsedTime); u.uSunI.value = e.sunI; u.uHemi.value = e.hemiI; u.uMoonI.value = e.moonI; });
  return (
    <mesh geometry={geo} renderOrder={0}>
      <shaderMaterial uniforms={u}
        vertexShader={`varying vec3 vW; varying vec3 vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(normal); gl_Position=projectionMatrix*viewMatrix*w; }`}
        fragmentShader={`${SKY} uniform float uSunI,uHemi,uMoonI; uniform vec3 uMoonDir; varying vec3 vW; varying vec3 vN;
        void main(){
          float g=noise(vec3(vW.xz*14.,1.)); float g2=noise(vec3(vW.xz*60.,3.)); float big=noise(vec3(vW.xz*.4,5.));
          vec3 base=mix(vec3(.86,.72,.5),vec3(.95,.84,.62),big); base*=.9+.18*g+.1*g2;
          vec3 N=normalize(vN+vec3((g-.5)*.35,0.,(g2-.5)*.35)+vec3(0.,0.,sin(vW.z*2.4+big*8.)*.08));
          float ndl=max(dot(N,uSunDir),0.); float nm=max(dot(N,normalize(uMoonDir)),0.);
          vec3 light=mix(uTop,uHorizon,.5)*uHemi*.65+uSunColor*ndl*uSunI+vec3(.5,.62,1.)*nm*uMoonI*.55;
          vec3 col=base*light;
          float zEdge=5.1+1.2*(.5+.5*sin(uTime*.55+vW.x*.05+noise(vec3(vW.xz*.9,uTime*.35))*2.));
          float wet=smoothstep(zEdge+2.8,zEdge-.2,vW.z);
          vec3 V=normalize(cameraPosition-vW); vec3 R=reflect(-V,vec3(0.,1.,0.));
          col=mix(col,col*.5+skyCol(R)*.3*wet,wet);
          float spark=step(.9985,hash13(floor(vec3(vW.xz*40.,1.))))*ndl*uSunI*.5; col+=uSunColor*spark;
          float dist=length(cameraPosition-vW); col=mix(col,uHorizon,clamp(1.-exp(-dist*.006),0.,1.)*.8);
          gl_FragColor=vec4(col,1.); }`} />
    </mesh>
  );
}

// ---------------------------------------------------------------- props
function frondGeometry(L = 3.4, N = 18) {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N; const x = t * L; const y = -0.9 * t * t * L * 0.45 + 0.3 * Math.sin(t * 3);
    const w = (0.62 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.9)) * (i % 2 ? 1 : 0.72);
    pos.push(x, y, -w / 2, x, y, w / 2, x, y - w * 0.28, 0);
  }
  for (let i = 0; i < N; i++) { const a = i * 3, b = (i + 1) * 3; idx.push(a, a + 2, b, b, a + 2, b + 2, a + 1, b + 1, a + 2, b + 1, b + 2, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function Palm({ x, z, h = 7, lean = 1, seed = 1 }: { x: number; z: number; h?: number; lean?: number; seed?: number }) {
  const y = sandY(x, z);
  const crown = useRef<THREE.Group>(null!);
  const fronds = useRef<THREE.Group[]>([]);
  const curve = useMemo(() => new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.4 * lean, h * 0.35, 0.1), new THREE.Vector3(1.1 * lean, h * 0.7, 0.1), new THREE.Vector3(1.8 * lean, h, 0)]), [h, lean]);
  const trunk = useMemo(() => new THREE.TubeGeometry(curve, 20, 0.22, 8), [curve]);
  const fg = useMemo(() => frondGeometry(), []);
  const top = curve.getPoint(1);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    crown.current.rotation.z = Math.sin(t * 0.7 + seed) * 0.025;
    fronds.current.forEach((f, i) => { if (f) { f.rotation.z = -0.35 + Math.sin(t * 1.3 + i + seed) * 0.07; f.rotation.x = Math.sin(t * 0.9 + i * 2 + seed) * 0.05; } });
  });
  return (
    <group position={[x, y - 0.1, z]}>
      <mesh geometry={trunk}><meshStandardMaterial color="#6a4b34" roughness={0.95} /></mesh>
      <group ref={crown} position={top}>
        {Array.from({ length: 10 }).map((_, i) => (
          <group key={i} rotation={[0, (i / 10) * Math.PI * 2 + seed, 0]}>
            <group ref={(g) => { if (g) fronds.current[i] = g; }} rotation={[0, 0, -0.35]}>
              <mesh geometry={fg}><meshStandardMaterial color={i % 2 ? "#2d7a34" : "#3a8c3a"} side={THREE.DoubleSide} roughness={0.7} emissive="#0f4a1c" emissiveIntensity={0.7} /></mesh>
            </group>
          </group>
        ))}
        {[0, 1, 2].map((i) => <mesh key={i} position={[Math.cos(i * 2.1) * 0.2, -0.2, Math.sin(i * 2.1) * 0.2]}><sphereGeometry args={[0.17, 8, 8]} /><meshStandardMaterial color="#5a3a20" /></mesh>)}
      </group>
    </group>
  );
}

function Birds({ env }: { env: React.MutableRefObject<Env> }) {
  const grp = useRef<THREE.Group>(null!);
  const birds = useRef<THREE.Group[]>([]);
  const wings = useRef<[THREE.Mesh, THREE.Mesh][]>([]);
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.12, 1.1, 0, 0.35, 0, 0, -0.12], 3)); g.setIndex([0, 1, 2, 2, 1, 0]); return g; }, []);
  const N = 8; const P = useMemo(() => Array.from({ length: N }, (_, i) => ({ r: 34 + (i % 4) * 7, h: 20 + (i % 3) * 5, s: 0.09 + (i % 5) * 0.012, p: i * 0.6, c: -60 })), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime; const vis = env.current.birds;
    grp.current.visible = vis > 0.04; grp.current.scale.setScalar(Math.max(0.001, vis));
    birds.current.forEach((b, i) => {
      if (!b) return; const p = P[i]; const a = t * p.s + p.p;
      b.position.set(Math.cos(a) * p.r, p.h + Math.sin(a * 3) * 1.5, p.c + Math.sin(a) * p.r * 0.6);
      b.rotation.y = -a + Math.PI; b.rotation.z = Math.sin(a * 2) * 0.1;
      const f = Math.sin(t * 6 + i * 2) * 0.55;
      wings.current[i][0].rotation.z = f; wings.current[i][1].rotation.z = -f;
    });
  });
  return (
    <group ref={grp}>
      {P.map((_, i) => (
        <group key={i} ref={(g) => { if (g) birds.current[i] = g; }} scale={1.5}>
          <mesh ref={(m) => { if (m) { wings.current[i] = wings.current[i] || [null as any, null as any]; wings.current[i][0] = m; } }} geometry={geo}><meshBasicMaterial color="#14141f" side={THREE.DoubleSide} /></mesh>
          <mesh ref={(m) => { if (m) { wings.current[i] = wings.current[i] || [null as any, null as any]; wings.current[i][1] = m; } }} geometry={geo} scale={[-1, 1, 1]}><meshBasicMaterial color="#14141f" side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
    </group>
  );
}

function Clouds({ env }: { env: React.MutableRefObject<Env> }) {
  const mats = useRef<THREE.SpriteMaterial[]>([]);
  const sprites = useRef<THREE.Sprite[]>([]);
  const items = useMemo(() => { const r = seededRng(9); return Array.from({ length: 16 }, (_, i) => ({ x: (r() - 0.5) * 900, y: 70 + r() * 90, z: -300 - r() * 400, w: 160 + r() * 200, h: 50 + r() * 40, seed: 1 + (i % 4), sp: 1.5 + r() * 2 })); }, []);
  useFrame(({ clock }) => {
    const e = env.current;
    mats.current.forEach((m) => { if (m) { m.color.copy(e.cloud); m.opacity = e.cloudOp * 0.8; } });
    sprites.current.forEach((s, i) => { if (s) { s.position.x = ((items[i].x + clock.elapsedTime * items[i].sp + 600) % 1200) - 600; } });
  });
  return <>{items.map((c, i) => (
    <sprite key={i} ref={(s) => { if (s) sprites.current[i] = s; }} position={[c.x, c.y, c.z]} scale={[c.w, c.h, 1]} renderOrder={-2}>
      <spriteMaterial ref={(m) => { if (m) mats.current[i] = m; }} map={cloudTexture(c.seed)} transparent depthWrite={false} fog={false} />
    </sprite>))}</>;
}

function NightMoon({ env }: { env: React.MutableRefObject<Env> }) {
  // A clean, softly lit lunar disc: subtle relief only, not the heavily mottled full albedo map.
  const maps = useMemo(() => makeMoonMaps(512), []);
  const halo = useMemo(() => glowTexture(0, "glow"), []);
  const m = useRef<THREE.MeshStandardMaterial>(null!);
  const gm = useRef<THREE.SpriteMaterial>(null!);
  useFrame(() => {
    const v = THREE.MathUtils.smoothstep(env.current.night, 0.25, 0.8);
    if (m.current) m.current.opacity = v;
    if (gm.current) gm.current.opacity = v * 0.22;
  });
  const pos = MOON_DIR.clone().multiplyScalar(1000);
  return (
    <group position={pos}>
      <mesh renderOrder={-15}>
        <sphereGeometry args={[42, 72, 48]} />
        <meshStandardMaterial ref={m} color="#e8edf7" bumpMap={maps.bump} bumpScale={0.035} roughness={1} metalness={0} emissive="#7785a6" emissiveIntensity={0.08} transparent opacity={0} depthWrite={false} fog={false} />
      </mesh>
      <sprite scale={[250, 250, 1]} renderOrder={-16}>
        <spriteMaterial ref={gm} map={halo} color="#9db8ee" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </sprite>
    </group>
  );
}

function Lights({ env }: { env: React.MutableRefObject<Env> }) {
  const sun = useRef<THREE.DirectionalLight>(null!), moon = useRef<THREE.DirectionalLight>(null!), hemi = useRef<THREE.HemisphereLight>(null!);
  useFrame(() => {
    const e = env.current;
    sun.current.position.copy(e.sunDir).multiplyScalar(80); sun.current.color.copy(e.sun); sun.current.intensity = e.sunI * (e.sunDir.y > -0.02 ? 1 : 0);
    moon.current.intensity = e.moonI;
    hemi.current.color.copy(e.top).lerp(e.hor, 0.5); hemi.current.intensity = e.hemiI;
  });
  return (<>
    <directionalLight ref={sun} />
    <directionalLight ref={moon} position={MOON_DIR.clone().multiplyScalar(80)} color="#9fb4ff" />
    <hemisphereLight ref={hemi} groundColor="#c9a670" />
  </>);
}

function FogSync({ env }: { env: React.MutableRefObject<Env> }) {
  const { scene } = useThree();
  useEffect(() => { scene.fog = new THREE.FogExp2("#a9d4f5", 0.0035); return () => { scene.fog = null; }; }, [scene]);
  useFrame(() => { (scene.fog as THREE.FogExp2)?.color.copy(env.current.hor); });
  return null;
}

// first-person-like look camera with presets
const VIEWS: Record<string, { pos: [number, number, number]; look: [number, number, number] }> = {
  Shore: { pos: [0, 2.9, 20], look: [0, 1.8, -40] },
  Palms: { pos: [-4, 2.4, 26], look: [14, 6, 14] },
  Waves: { pos: [0, 1.0, 5.5], look: [0, 0.2, -30] },
  Sky: { pos: [0, 2.9, 20], look: [0, 80, -30] },
};
function LookRig({ viewRef }: { viewRef: React.MutableRefObject<(n: string) => void> }) {
  const { camera } = useThree();
  const ctl = useRef<any>(null);
  const { reduced } = useApp();
  const st = useMemo(() => ({ p: new THREE.Vector3(...VIEWS.Shore.pos), l: new THREE.Vector3(...VIEWS.Shore.look), user: false }), []);
  const apply = () => {
    camera.position.copy(st.p);
    const d = st.l.clone().sub(st.p).normalize().multiplyScalar(0.01);
    ctl.current?.target.copy(st.p).add(d);
  };
  useEffect(() => { camera.position.copy(st.p); apply(); (camera as THREE.PerspectiveCamera).fov = 58; (camera as THREE.PerspectiveCamera).updateProjectionMatrix(); },  // eslint-disable-line
    [camera]);
  useEffect(() => {
    viewRef.current = (n: string) => {
      const v = VIEWS[n]; if (!v) return;
      const tp = new THREE.Vector3(...v.pos), tl = new THREE.Vector3(...v.look);
      const cur = new THREE.Vector3(); camera.getWorldDirection(cur); const l0 = camera.position.clone().add(cur.multiplyScalar(60));
      const sp = st.p.clone(), o = { t: 0 };
      gsap.to(o, { t: 1, duration: reduced ? 0.01 : 2.4, ease: "power2.inOut", onUpdate: () => { st.p.lerpVectors(sp, tp, o.t); st.l.lerpVectors(l0, tl, o.t); apply(); camera.lookAt(st.l); } });
    };
  }, [camera, reduced]); // eslint-disable-line
  useEffect(() => {
    const wheel = (e: WheelEvent) => { const c = camera as THREE.PerspectiveCamera; c.fov = THREE.MathUtils.clamp(c.fov + e.deltaY * 0.03, 28, 75); c.updateProjectionMatrix(); };
    const el = document.querySelector("canvas"); el?.addEventListener("wheel", wheel, { passive: true });
    return () => el?.removeEventListener("wheel", wheel);
  }, [camera]);
  return <OrbitControls ref={ctl} makeDefault enableZoom={false} enablePan={false} rotateSpeed={-0.35} minDistance={0.01} maxDistance={0.01} enableDamping dampingFactor={0.07} minPolarAngle={0.025} maxPolarAngle={Math.PI - 0.025} onStart={() => { st.user = true; }} onEnd={() => { st.user = false; }} />;
}

type BeachMoveInput = { x: number; y: number };

function BeachAvatar({ root, moving }: { root: React.RefObject<THREE.Group>; moving: boolean }) {
  const leftArm = useRef<THREE.Group>(null!);
  const rightArm = useRef<THREE.Group>(null!);
  const leftLeg = useRef<THREE.Group>(null!);
  const rightLeg = useRef<THREE.Group>(null!);
  const torso = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const stride = moving ? Math.sin(t * 9) * 0.62 : Math.sin(t * 1.3) * 0.035;
    if (leftLeg.current) leftLeg.current.rotation.x = stride;
    if (rightLeg.current) rightLeg.current.rotation.x = -stride;
    if (leftArm.current) leftArm.current.rotation.x = -stride * 0.72;
    if (rightArm.current) rightArm.current.rotation.x = stride * 0.72;
    if (torso.current) torso.current.position.y = 0.98 + (moving ? Math.abs(Math.sin(t * 18)) * 0.035 : Math.sin(t * 1.1) * 0.012);
  });
  return (
    <group ref={root}>
      {/* A friendly, stylised beach traveller built from lightweight native geometry. */}
      <group ref={torso} position={[0, 0.98, 0]}>
        <mesh castShadow><capsuleGeometry args={[0.25, 0.58, 5, 10]} /><meshStandardMaterial color="#f4eee3" roughness={0.82} /></mesh>
        <mesh position={[0, -0.38, 0]} castShadow><cylinderGeometry args={[0.24, 0.22, 0.28, 10]} /><meshStandardMaterial color="#287d82" roughness={0.85} /></mesh>
        <mesh position={[0, 0.88, 0]} castShadow><sphereGeometry args={[0.22, 20, 16]} /><meshStandardMaterial color="#d7a47d" roughness={0.9} /></mesh>
        <mesh position={[0, 1.02, -0.015]}><sphereGeometry args={[0.225, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52]} /><meshStandardMaterial color="#4a3026" roughness={1} /></mesh>
        <mesh position={[0, 1.1, 0]} castShadow><cylinderGeometry args={[0.31, 0.31, 0.045, 24]} /><meshStandardMaterial color="#d5b779" roughness={0.92} /></mesh>
        <mesh position={[0, 1.22, 0]} castShadow><cylinderGeometry args={[0.19, 0.22, 0.2, 18]} /><meshStandardMaterial color="#d5b779" roughness={0.92} /></mesh>
        <group ref={leftArm} position={[-0.31, 0.34, 0]}><mesh castShadow position={[0, -0.24, 0]}><capsuleGeometry args={[0.075, 0.39, 4, 8]} /><meshStandardMaterial color="#d7a47d" roughness={0.9} /></mesh></group>
        <group ref={rightArm} position={[0.31, 0.34, 0]}><mesh castShadow position={[0, -0.24, 0]}><capsuleGeometry args={[0.075, 0.39, 4, 8]} /><meshStandardMaterial color="#d7a47d" roughness={0.9} /></mesh></group>
      </group>
      <group ref={leftLeg} position={[-0.13, 0.48, 0]}><mesh castShadow position={[0, -0.23, 0]}><capsuleGeometry args={[0.085, 0.34, 4, 8]} /><meshStandardMaterial color="#d7a47d" roughness={0.9} /></mesh><mesh position={[0, -0.45, 0.07]}><boxGeometry args={[0.17, 0.09, 0.28]} /><meshStandardMaterial color="#f1e4ca" roughness={0.85} /></mesh></group>
      <group ref={rightLeg} position={[0.13, 0.48, 0]}><mesh castShadow position={[0, -0.23, 0]}><capsuleGeometry args={[0.085, 0.34, 4, 8]} /><meshStandardMaterial color="#d7a47d" roughness={0.9} /></mesh><mesh position={[0, -0.45, 0.07]}><boxGeometry args={[0.17, 0.09, 0.28]} /><meshStandardMaterial color="#f1e4ca" roughness={0.85} /></mesh></group>
    </group>
  );
}

function BeachExplorer({ moveInput }: { moveInput: React.MutableRefObject<BeachMoveInput> }) {
  const { camera } = useThree() as any;
  const avatar = useRef<THREE.Group>(null!);
  const orbit = useRef<any>(null);
  const keys = useRef<Record<string, boolean>>({});
  const last = useRef(new THREE.Vector3(0, 0, 24));
  const pos = useRef(new THREE.Vector3(0, sandY(0, 24), 24));
  const yaw = useRef(0);
  const moving = useRef(false);
  const [walking, setWalking] = useState(false);
  const tmp = useMemo(() => ({ forward: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), dir: new THREE.Vector3(), delta: new THREE.Vector3() }), []);

  useEffect(() => {
    camera.position.set(0, 5.2, 34);
    camera.lookAt(0, 1.1, 24);
    if (orbit.current) { orbit.current.target.set(0, 1.1, 24); orbit.current.update(); }
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) { keys.current[k] = true; e.preventDefault(); }
    };
    const up = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [camera]);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    const k = keys.current;
    const ix = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0) + moveInput.current.x;
    const iz = (k.w || k.arrowup ? 1 : 0) - (k.s || k.arrowdown ? 1 : 0) + moveInput.current.y;
    camera.getWorldDirection(tmp.forward); tmp.forward.y = 0; tmp.forward.normalize();
    tmp.right.crossVectors(tmp.forward, tmp.up).normalize();
    tmp.dir.set(0, 0, 0).addScaledVector(tmp.forward, iz).addScaledVector(tmp.right, ix);
    const isMoving = tmp.dir.lengthSq() > 0.0001;
    if (isMoving) {
      tmp.dir.normalize();
      pos.current.x = THREE.MathUtils.clamp(pos.current.x + tmp.dir.x * 6.2 * d, -92, 92);
      pos.current.z = THREE.MathUtils.clamp(pos.current.z + tmp.dir.z * 6.2 * d, 11, 68);
      const targetYaw = Math.atan2(tmp.dir.x, tmp.dir.z);
      let diff = targetYaw - yaw.current; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      yaw.current += diff * Math.min(1, d * 8);
    }
    if (isMoving !== moving.current) { moving.current = isMoving; setWalking(isMoving); }
    pos.current.y = sandY(pos.current.x, pos.current.z) + 0.04;
    avatar.current.position.copy(pos.current);
    avatar.current.rotation.y = yaw.current;
    tmp.delta.copy(pos.current).sub(last.current);
    camera.position.add(tmp.delta);
    if (orbit.current) { orbit.current.target.add(tmp.delta); }
    last.current.copy(pos.current);
  });

  return (
    <>
      <BeachAvatar root={avatar} moving={walking} />
      <OrbitControls ref={orbit} makeDefault enablePan={false} enableZoom minDistance={5} maxDistance={18} minPolarAngle={0.28} maxPolarAngle={1.48} rotateSpeed={0.55} zoomSpeed={0.7} enableDamping dampingFactor={0.08} />
    </>
  );
}

function Scene({ target, viewRef, walkMode, moveInput }: { target: React.MutableRefObject<number>; viewRef: React.MutableRefObject<(n: string) => void>; walkMode: boolean; moveInput: React.MutableRefObject<BeachMoveInput> }) {
  const env = useRef<Env>(makeEnv());
  const q = useQ();
  void q;
  const palms = useMemo(() => [[-22, 12, 8, 1], [-15, 17, 9, -1], [-9, 6, 6.5, 1], [18, 14, 8.5, -1], [26, 20, 9, 1], [11, 8, 6, -1], [-32, 24, 10, 1]], []);
  return (
    <>
      <EnvController env={env} target={target} />
      <FogSync env={env} />
      <Sky env={env} />
      <NightMoon env={env} />
      <Lights env={env} />
      <Clouds env={env} />
      <Water env={env} />
      <Sand env={env} />
      {palms.map((p, i) => <Palm key={i} x={p[0]} z={p[1]} h={p[2]} lean={p[3]} seed={i * 1.7} />)}
      <Birds env={env} />
      <SecretPortal id="beach-portal" target="galaxy" position={[14, 3.2, -26]} size={1.1} color="#ff8a4c" />
      {walkMode ? <BeachExplorer moveInput={moveInput} /> : <LookRig viewRef={viewRef} />}
    </>
  );
}

export default function Beach() {
  const { params, photo, relax, setRelax, notify } = useApp();
  const [tod, setTod] = useState(params.time ?? 1);
  const target = useRef(params.time ?? 1);
  const viewRef = useRef<(n: string) => void>(() => {});
  const [view, setView] = useState("Shore");
  const [cycle, setCycle] = useState(false);
  const [walkMode, setWalkMode] = useState(false);
  const moveInput = useRef<BeachMoveInput>({ x: 0, y: 0 });

  useEffect(() => { audio.setScene("beach"); if (params.relax) setRelax(true); return () => { audio.setLayer("ocean", undefined); audio.setLayer("wind", undefined); }; }, []); // eslint-disable-line
  useEffect(() => { target.current = tod; }, [tod]);
  useEffect(() => {
    // Restore the soft sea-breeze and rolling-wave bed in Relax mode.
    audio.setLayer("ocean", relax ? 0.76 : undefined);
    audio.setLayer("wind", relax ? 0.48 : undefined);
  }, [relax]);
  useEffect(() => {
    if (!cycle) return;
    const id = setInterval(() => setTod((t) => (t + 0.04 >= 4 ? 0 : t + 0.04)), 100);
    return () => clearInterval(id);
  }, [cycle]);
  const idx = Math.round(tod);

  return (
    <div className="absolute inset-0">
      <SceneCanvas camera={{ position: [0, 2.9, 20], fov: 58, far: 4000 }}>
        <Scene target={target} viewRef={viewRef} walkMode={walkMode} moveInput={moveInput} />
      </SceneCanvas>

      {!photo && !relax && (
        <>
          <div className="pointer-events-none absolute left-4 top-20 z-10 max-w-xs sm:left-10 sm:top-28">
            <div className="font-display text-[11px] tracking-[0.5em] text-[#ffb98a] uppercase">{PRESETS[idx].name}</div>
            <h1 className="mt-2 font-display text-3xl tracking-[0.12em] sm:text-5xl">SUNSET <span className="text-gradient">PARADISE</span></h1>
            <p className="mt-3 font-serif text-lg leading-snug text-white/70">Explore the beach in 360°, or walk along the shore with your traveller. Change the sky with the time dial below.</p>
          </div>
          <div className="absolute right-4 top-20 z-10 flex flex-col gap-2 sm:right-8 sm:top-28">
            {!walkMode && Object.keys(VIEWS).map((n) => (
              <button key={n} onClick={() => { setView(n); viewRef.current(n); }} className={`chip rounded-full px-4 py-2 text-[10px] tracking-[0.25em] uppercase ${view === n ? "active" : ""}`}>{n}</button>
            ))}
            <button onClick={() => { setWalkMode((v) => !v); moveInput.current = { x: 0, y: 0 }; }} className={`chip flex items-center justify-center gap-2 rounded-full px-4 py-2 text-[10px] tracking-[0.25em] uppercase ${walkMode ? "active" : ""}`}><Footprints size={12} /> {walkMode ? "360° View" : "Walk Beach"}</button>
            <button onClick={() => { setWalkMode(false); moveInput.current = { x: 0, y: 0 }; setRelax(true); notify("Relaxation mode", "Let the waves do the rest."); }} className="chip flex items-center justify-center gap-2 rounded-full px-4 py-2 text-[10px] tracking-[0.25em] uppercase"><Heart size={12} /> Relax</button>
          </div>
          {walkMode && (
            <>
              <div className="glass absolute left-4 top-20 z-10 rounded-2xl px-4 py-3 text-[10px] tracking-[0.18em] text-white/75 sm:left-10 sm:top-28">
                <div className="font-display text-[#ffcf9a]">BEACH WALK</div>
                <div className="mt-1">WASD / arrows to move · drag to look</div>
              </div>
              <div className="absolute bottom-24 left-4 z-20 grid grid-cols-3 gap-1.5 sm:hidden" onContextMenu={(e) => e.preventDefault()}>
                <span />
                <button className="glass h-12 w-12 rounded-xl text-lg" onPointerDown={(e) => { e.preventDefault(); moveInput.current.y = 1; }} onPointerUp={() => { moveInput.current.y = 0; }} onPointerLeave={() => { moveInput.current.y = 0; }} aria-label="Walk forward">↑</button>
                <span />
                <button className="glass h-12 w-12 rounded-xl text-lg" onPointerDown={(e) => { e.preventDefault(); moveInput.current.x = -1; }} onPointerUp={() => { moveInput.current.x = 0; }} onPointerLeave={() => { moveInput.current.x = 0; }} aria-label="Walk left">←</button>
                <button className="glass h-12 w-12 rounded-xl text-lg" onPointerDown={(e) => { e.preventDefault(); moveInput.current.y = -1; }} onPointerUp={() => { moveInput.current.y = 0; }} onPointerLeave={() => { moveInput.current.y = 0; }} aria-label="Walk backward">↓</button>
                <button className="glass h-12 w-12 rounded-xl text-lg" onPointerDown={(e) => { e.preventDefault(); moveInput.current.x = 1; }} onPointerUp={() => { moveInput.current.x = 0; }} onPointerLeave={() => { moveInput.current.x = 0; }} aria-label="Walk right">→</button>
              </div>
            </>
          )}
          <div className="safe-b absolute inset-x-0 bottom-3 z-10 flex justify-center px-3 sm:bottom-8">
            <div className="glass w-[min(96vw,720px)] rounded-3xl p-4">
              <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                {PRESETS.map((p, i) => (
                  <button key={p.name} onClick={() => { setCycle(false); setTod(i); }} className={`chip rounded-full px-3 py-2 text-[10px] tracking-[0.18em] uppercase sm:px-4 sm:text-[11px] ${idx === i ? "active" : ""}`}>{p.name}</button>
                ))}
                <button onClick={() => setCycle(!cycle)} className="chip flex h-9 w-9 items-center justify-center rounded-full" aria-label={cycle ? "Pause day cycle" : "Play day cycle"}>{cycle ? <Pause size={14} /> : <Play size={14} />}</button>
              </div>
              <input type="range" min={0} max={4} step={0.01} value={tod} onChange={(e) => { setCycle(false); setTod(+e.target.value); }} className="mt-4" aria-label="Time of day" />
            </div>
          </div>
        </>
      )}
      {relax && <RelaxOverlay tone="#ffb98a" />}
    </div>
  );
}
