import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MeshReflectorMaterial, OrbitControls } from "@react-three/drei";
import gsap from "gsap";
import * as THREE from "three";
import { Heart } from "lucide-react";
import { seededRng, useApp, useQ } from "../lib/app";
import { audio } from "../lib/audio";
import { cloudTexture } from "../lib/textures";
import { Glow, SceneCanvas, SecretPortal, raw } from "../three/common";
import { GLSL_NOISE } from "../three/glsl";
import RelaxOverlay from "../ui/RelaxOverlay";

const groundY = (x: number, z: number) => -0.7 + THREE.MathUtils.smoothstep(z, 16, 36) * 0.9 + (Math.sin(x * 0.11 + z * 0.07) + Math.sin(x * 0.04 - z * 0.09)) * 0.35 * THREE.MathUtils.smoothstep(z, 26, 50);
const MOON = new THREE.Vector3(-0.32, 0.42, -1).normalize();

type DreamMove = { forward: boolean; back: boolean; left: boolean; right: boolean };
const EMPTY_MOVE: DreamMove = { forward: false, back: false, left: false, right: false };

/** A lightweight, locally-rendered explorer for the Dreamscape shore. */
function DreamTraveler({ input, visible }: { input: MutableRefObject<DreamMove>; visible: boolean }) {
  const root = useRef<THREE.Group>(null!);
  const leftLeg = useRef<THREE.Group>(null!);
  const rightLeg = useRef<THREE.Group>(null!);
  const leftArm = useRef<THREE.Group>(null!);
  const rightArm = useRef<THREE.Group>(null!);
  const pos = useRef(new THREE.Vector3(-7, groundY(-7, 23), 23));
  const walkingRef = useRef(false);
  const [walking, setWalking] = useState(false);
  useFrame(({ clock }, dt) => {
    if (!visible || !root.current) return;
    const m = input.current;
    let dx = Number(m.right) - Number(m.left);
    let dz = Number(m.back) - Number(m.forward);
    const moving = Math.abs(dx) + Math.abs(dz) > 0;
    if (moving) {
      const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
      pos.current.x = THREE.MathUtils.clamp(pos.current.x + dx * dt * 5.2, -27, 27);
      pos.current.z = THREE.MathUtils.clamp(pos.current.z + dz * dt * 5.2, 12, 42);
      root.current.rotation.y = Math.atan2(dx, dz);
    }
    pos.current.y = groundY(pos.current.x, pos.current.z);
    root.current.position.set(pos.current.x, pos.current.y + (moving ? Math.abs(Math.sin(clock.elapsedTime * 8)) * 0.055 : 0), pos.current.z);
    if (moving !== walkingRef.current) { walkingRef.current = moving; setWalking(moving); }
    const swing = moving ? Math.sin(clock.elapsedTime * 8) * 0.52 : Math.sin(clock.elapsedTime * 1.5) * 0.035;
    leftLeg.current.rotation.x = swing; rightLeg.current.rotation.x = -swing;
    leftArm.current.rotation.x = -swing * 0.7; rightArm.current.rotation.x = swing * 0.7;
  });
  return (
    <group ref={root} visible={visible} position={[-7, groundY(-7, 23), 23]}>
      <mesh position={[0, 1.02, 0]} castShadow><capsuleGeometry args={[0.3, 0.72, 5, 12]} /><meshStandardMaterial color="#e8e6f4" roughness={0.72} /></mesh>
      <mesh position={[0, 1.98, 0]} castShadow><sphereGeometry args={[0.34, 20, 16]} /><meshStandardMaterial color="#d7d5e8" roughness={0.65} /></mesh>
      <mesh position={[0, 2.0, 0.22]} scale={[0.78, 0.72, 0.42]}><sphereGeometry args={[0.27, 20, 16]} /><meshPhysicalMaterial color="#76e9e4" emissive="#174c61" emissiveIntensity={0.45} metalness={0.45} roughness={0.16} clearcoat={0.9} /></mesh>
      <mesh position={[0, 1.02, 0.31]}><boxGeometry args={[0.22, 0.16, 0.045]} /><meshStandardMaterial color="#ff9ed2" emissive="#b84d9a" emissiveIntensity={0.55} /></mesh>
      <group ref={leftArm} position={[-0.38, 1.32, 0]}><mesh position={[0, -0.25, 0]} rotation={[0, 0, -0.12]}><capsuleGeometry args={[0.095, 0.42, 4, 8]} /><meshStandardMaterial color="#c9c6dc" /></mesh></group>
      <group ref={rightArm} position={[0.38, 1.32, 0]}><mesh position={[0, -0.25, 0]} rotation={[0, 0, 0.12]}><capsuleGeometry args={[0.095, 0.42, 4, 8]} /><meshStandardMaterial color="#c9c6dc" /></mesh></group>
      <group ref={leftLeg} position={[-0.16, 0.62, 0]}><mesh position={[0, -0.24, 0]}><capsuleGeometry args={[0.12, 0.38, 4, 8]} /><meshStandardMaterial color="#7e799e" /></mesh></group>
      <group ref={rightLeg} position={[0.16, 0.62, 0]}><mesh position={[0, -0.24, 0]}><capsuleGeometry args={[0.12, 0.38, 4, 8]} /><meshStandardMaterial color="#7e799e" /></mesh></group>
      <pointLight position={[0, 2.2, 0.2]} color="#8af6ef" intensity={2.2} distance={5} />
    </group>
  );
}

function SkyDome() {
  const ref = useRef<THREE.Mesh>(null!);
  const u = useMemo(() => ({ uTime: { value: 0 }, uMoon: { value: MOON.clone() } }), []);
  useFrame(({ clock, camera }) => { ref.current.position.copy(camera.position); u.uTime.value = clock.elapsedTime; });
  return (
    <mesh ref={ref} renderOrder={-20} frustumCulled={false}>
      <sphereGeometry args={[1500, 48, 32]} />
      <shaderMaterial side={THREE.BackSide} depthWrite={false} uniforms={u}
        vertexShader={`varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`}
        fragmentShader={`${GLSL_NOISE} uniform float uTime; uniform vec3 uMoon; varying vec3 vD;
        void main(){
          vec3 d=normalize(vD); float h=max(d.y,0.);
          vec3 col=mix(vec3(.16,.09,.34),vec3(.015,.02,.09),pow(h,.45));
          col=mix(col,vec3(.05,.22,.3),pow(max(1.-h*3.,0.),3.)*.8);
          if(d.y<0.) col=vec3(.07,.2,.28)*.8;
          float md=max(dot(d,normalize(uMoon)),0.); col+=vec3(.55,.62,1.)*pow(md,12.)*.35+vec3(.7,.75,1.)*pow(md,160.)*.5;
          // stars
          if(d.y>0.){ vec3 sp=d*340.; vec3 id=floor(sp); float r=hash13(id); vec3 f=fract(sp)-.5; float st=step(.9955,r)*smoothstep(.3,0.,length(f)); col+=vec3(.9,.92,1.)*st*(.6+.4*sin(uTime*2.+r*90.))*smoothstep(0.,.1,d.y); }
          // aurora curtains
          if(d.y>0.03){ vec2 p=d.xz/(d.y+.28); float t=uTime*.045;
            vec3 res=vec3(0.);
            for(int i=0;i<3;i++){ float fi=float(i);
              float n=fbm(vec3(p.x*.55+fi*4.+t*(1.+fi*.4), p.y*.35+fi*1.7, t*.6+fi));
              float cur=smoothstep(.42,.78,n)*smoothstep(.02,.22,d.y)*smoothstep(.95,.3,d.y);
              float ray=noise(vec3(p.x*9.+n*5., fi, t*2.));
              vec3 c=mix(vec3(.1,1.,.55),vec3(.55,.25,1.),smoothstep(.15,.75,d.y+n*.25-fi*.05));
              c=mix(c,vec3(1.,.3,.7),smoothstep(.55,.95,d.y)*.5);
              res+=c*cur*(.45+.9*ray)*(.8-fi*.18);
            }
            col+=res*1.15; }
          gl_FragColor=vec4(col,1.); }`} />
    </mesh>
  );
}

function Mountains() {
  const geos = useMemo(() => {
    const layers = [{ R: 330, H: 95, c1: "#1b1445", c2: "#4a3a9a", seed: 1 }, { R: 250, H: 70, c1: "#150f38", c2: "#3a2d86", seed: 2 }, { R: 180, H: 48, c1: "#0e0a2a", c2: "#2a2070", seed: 3 }];
    return layers.map((L) => {
      const rnd = seededRng(L.seed * 17); const ph = [rnd() * 6, rnd() * 6, rnd() * 6, rnd() * 6]; const N = 360;
      const pos: number[] = [], col: number[] = [], idx: number[] = [];
      const cA = new THREE.Color(L.c1), cB = new THREE.Color(L.c2), snow = new THREE.Color("#c8d4ff"), tmp = new THREE.Color();
      for (let i = 0; i <= N; i++) {
        const a = (i / N) * Math.PI * 2;
        const r1 = Math.abs(Math.sin(a * 5 + ph[0])) * 0.55 + Math.abs(Math.sin(a * 11 + ph[1])) * 0.3 + Math.abs(Math.sin(a * 27 + ph[2])) * 0.15;
        const front = 0.55 + 0.45 * Math.max(0, Math.cos(a - Math.PI * 1.5 + 0)) ; void front;
        const h = L.H * (0.18 + r1 * 0.82) * (0.7 + 0.3 * Math.sin(a * 3 + ph[3]));
        const x = Math.cos(a) * L.R, z = Math.sin(a) * L.R;
        pos.push(x, h, z, x, -10, z);
        const t = h / L.H; tmp.copy(cB).lerp(cA, 1 - t); if (t > 0.72) tmp.lerp(snow, (t - 0.72) * 2.6);
        col.push(tmp.r, tmp.g, tmp.b, cA.r * 0.5, cA.g * 0.5, cA.b * 0.5);
        if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
    });
  }, []);
  return <>{geos.map((g, i) => <mesh key={i} geometry={g}><meshBasicMaterial vertexColors side={THREE.DoubleSide} /></mesh>)}</>;
}

function Lake() {
  const { quality } = useApp();
  const [res] = useState(quality === "high" ? 768 : 512);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -60]}>
      <planeGeometry args={[900, 700]} />
      {quality === "low"
        ? <meshStandardMaterial color="#0a1a40" metalness={0.9} roughness={0.12} />
        : <MeshReflectorMaterial blur={[260, 90]} resolution={res} mixBlur={1.1} mixStrength={2.6} mirror={0.85} roughness={0.9} depthScale={0} color="#0a1236" metalness={0.4} />}
    </mesh>
  );
}

function Ripples() {
  const refs = useRef<THREE.Mesh[]>([]);
  const N = 7;
  const seeds = useMemo(() => Array.from({ length: N }, (_, i) => ({ x: (seededRng(i + 3)() - 0.5) * 60, z: 2 - seededRng(i + 40)() * 40, o: i * 0.9 })), []);
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => { if (!m) return; const t = ((clock.elapsedTime * 0.3 + seeds[i].o) % 1); m.scale.setScalar(0.5 + t * 7); (m.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.5; });
  });
  return <>{seeds.map((s, i) => (
    <mesh key={i} ref={(m) => { if (m) refs.current[i] = m; }} position={[s.x, 0.05, s.z]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.9, 1, 48]} /><meshBasicMaterial color={i % 2 ? "#6ff0ff" : "#c59bff"} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </mesh>))}</>;
}

function Ground() {
  const q = useQ();
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(320, 170, q.seg * 2, q.seg); g.rotateX(-Math.PI / 2); g.translate(0, 0, 95);
    const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i)));
    g.computeVertexNormals(); return g;
  }, [q.seg]);
  const u = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame(({ clock }) => { u.uTime.value = clock.elapsedTime; });
  return (
    <mesh geometry={geo}>
      <shaderMaterial uniforms={u}
        vertexShader={`varying vec3 vW; varying vec3 vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(normal); gl_Position=projectionMatrix*viewMatrix*w; }`}
        fragmentShader={`${GLSL_NOISE} uniform float uTime; varying vec3 vW; varying vec3 vN;
        void main(){
          float n=noise(vec3(vW.xz*.3,1.)); float n2=noise(vec3(vW.xz*2.,3.));
          vec3 sand=vec3(.07,.09,.2)*(.8+.5*n); vec3 grass=vec3(.04,.16,.17)*(.7+.7*n2); vec3 base=mix(sand,grass,smoothstep(30.,52.,vW.z));
          float lit=max(dot(vN,normalize(vec3(-.3,.5,-1.))),0.)*.5+.35; vec3 col=base*lit;
          float wl=sin(uTime*.5+vW.x*.09+n*3.)*.1; float y=vW.y+.12+wl;
          float band=exp(-y*y*28.); float pulse=.55+.45*noise(vec3(vW.xz*.7,uTime*.4)); float spark=step(.93,noise(vec3(vW.xz*7.,floor(uTime*1.5))))*smoothstep(.35,0.,abs(y));
          col+=vec3(.1,.85,1.)*band*pulse*1.6+vec3(.5,1.,1.)*spark*1.2;
          col+=vec3(.5,.2,1.)*exp(-pow((vW.y-.45)*3.,2.))*.12*n2;
          float d=length(cameraPosition-vW); col=mix(col,vec3(.07,.07,.2),clamp(1.-exp(-d*.006),0.,1.)*.75);
          gl_FragColor=vec4(col,1.); }`} />
    </mesh>
  );
}

function Forest() {
  const q = useQ();
  const trunks = useRef<THREE.InstancedMesh>(null!), canopy = useRef<THREE.InstancedMesh>(null!), shrooms = useRef<THREE.InstancedMesh>(null!), caps = useRef<THREE.InstancedMesh>(null!);
  const nT = Math.round(70 * Math.max(0.5, q.particles)), nM = 90;
  const glows = useMemo(() => { const r = seededRng(404); return Array.from({ length: 9 }, () => ({ x: 14 + r() * 70, z: 28 + r() * 50, c: ["#ff7ad9", "#5ff0ff", "#9d7bff"][Math.floor(r() * 3)] })); }, []);
  useEffect(() => {
    const r = seededRng(77); const m = new THREE.Matrix4(); const col = new THREE.Color();
    const pal = ["#2fb6a0", "#6a5be0", "#3a9ad0", "#a05be0", "#38c98a"];
    for (let i = 0; i < nT; i++) {
      const x = 16 + r() * 90 - (r() < 0.25 ? 100 : 0), z = 30 + r() * 80; const s = 0.8 + r() * 1.3; const y = groundY(x, z);
      m.compose(new THREE.Vector3(x, y + 2 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); trunks.current.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x, y + 5.2 * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 3, 0)), new THREE.Vector3(s * 2.3, s * 3.6, s * 2.3)); canopy.current.setMatrixAt(i, m);
      col.set(pal[Math.floor(r() * pal.length)]); canopy.current.setColorAt(i, col);
    }
    for (let i = 0; i < nM; i++) {
      const x = -40 + r() * 150, z = 26 + r() * 60; const s = 0.15 + r() * 0.5; const y = groundY(x, z);
      m.compose(new THREE.Vector3(x, y + s * 0.5, z), new THREE.Quaternion(), new THREE.Vector3(s * 0.25, s, s * 0.25)); shrooms.current.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x, y + s, z), new THREE.Quaternion(), new THREE.Vector3(s, s * 0.7, s)); caps.current.setMatrixAt(i, m);
      col.set(["#ff6ad5", "#5ff0ff", "#b38bff", "#6bffb0"][Math.floor(r() * 4)]); caps.current.setColorAt(i, col);
    }
    [trunks, canopy, shrooms, caps].forEach((x) => { x.current.instanceMatrix.needsUpdate = true; if (x.current.instanceColor) x.current.instanceColor.needsUpdate = true; });
  }, [nT]);
  return (
    <>
      <instancedMesh ref={trunks} args={[undefined, undefined, nT]}><cylinderGeometry args={[0.28, 0.45, 4, 6]} /><meshStandardMaterial color="#1c1230" roughness={1} /></instancedMesh>
      <instancedMesh ref={canopy} args={[undefined, undefined, nT]}><coneGeometry args={[1, 1, 7, 1]} /><meshStandardMaterial color="#ffffff" emissive="#2d4a8c" emissiveIntensity={0.55} roughness={0.8} flatShading /></instancedMesh>
      <instancedMesh ref={shrooms} args={[undefined, undefined, nM]}><cylinderGeometry args={[1, 1.3, 1, 6]} /><meshStandardMaterial color="#d9d0f0" emissive="#5a4a9a" emissiveIntensity={0.4} /></instancedMesh>
      <instancedMesh ref={caps} args={[undefined, undefined, nM]}><sphereGeometry args={[1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshBasicMaterial color="#ffffff" /></instancedMesh>
      {glows.map((g, i) => <Glow key={i} position={[g.x, groundY(g.x, g.z) + 0.6, g.z]} color={g.c} size={8} opacity={0.6} />)}
    </>
  );
}

function Fireflies() {
  const q = useQ(); const n = Math.round(260 * q.particles);
  const geo = useMemo(() => {
    const r = seededRng(11); const p = new Float32Array(n * 3), ph = new Float32Array(n * 4), c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p.set([(r() - 0.4) * 130, 0.6 + r() * 7, 6 + r() * 70], i * 3); ph.set([r() * 6, r() * 6, r() * 6, 0.4 + r() * 1.2], i * 4); const k = r(); c.set(k < 0.65 ? [1, 0.95, 0.45] : k < 0.85 ? [0.4, 1, 0.95] : [1, 0.55, 0.95], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aPh", new THREE.BufferAttribute(ph, 4)); g.setAttribute("aC", new THREE.BufferAttribute(c, 3)); return g;
  }, [n]);
  const u = useMemo(() => ({ uTime: { value: 0 }, uPx: { value: Math.min(2, window.devicePixelRatio || 1) } }), []);
  useFrame(({ clock }) => { u.uTime.value = clock.elapsedTime; });
  return (
    <points geometry={geo} frustumCulled={false}>
      <shaderMaterial transparent depthWrite={false} blending={THREE.AdditiveBlending} uniforms={u}
        vertexShader={`attribute vec4 aPh; attribute vec3 aC; uniform float uTime,uPx; varying vec3 vC; varying float vA;
        void main(){ vec3 p=position; float t=uTime*aPh.w*.5; p+=vec3(sin(t+aPh.x)*2.2+sin(t*2.3+aPh.y)*.8, sin(t*1.3+aPh.y)*.9, cos(t*.9+aPh.z)*2.2);
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float b=sin(uTime*(1.2+aPh.w)+aPh.x*9.)*.5+.5; vA=pow(b,2.5); vC=aC;
          gl_PointSize=clamp((90./-mv.z)*uPx*(.6+b),1.5,16.); }`}
        fragmentShader={`varying vec3 vC; varying float vA; void main(){ float d=length(gl_PointCoord-.5); float a=pow(smoothstep(.5,0.,d),2.); gl_FragColor=vec4(vC*(1.+vA),a*(.15+vA)); }`} />
    </points>
  );
}

function Waterfall({ h = 22 }: { h?: number }) {
  const u = useMemo(() => ({ uTime: { value: 0 } }), []);
  useFrame(({ clock }) => { u.uTime.value = clock.elapsedTime; });
  return (
    <mesh position={[0, -h / 2 - 1, 5]}>
      <planeGeometry args={[1.4, h, 1, 1]} />
      <shaderMaterial transparent depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} uniforms={u}
        vertexShader={`varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`}
        fragmentShader={`${GLSL_NOISE} varying vec2 vUv; uniform float uTime; void main(){ float n=noise(vec3(vUv.x*6.,vUv.y*14.+uTime*5.,1.)); float a=smoothstep(.0,.2,vUv.y)*pow(vUv.y,.6)*smoothstep(0.,.3,vUv.x)*smoothstep(1.,.7,vUv.x); a*=(.35+.9*n); gl_FragColor=vec4(vec3(.5,.85,1.)*a*1.4,a*.7); }`} />
    </mesh>
  );
}

function Island({ pos, s = 1, seed, crystal = "#7affd8", fall = false, light = false, children }: { pos: [number, number, number]; s?: number; seed: number; crystal?: string; fall?: boolean; light?: boolean; children?: React.ReactNode }) {
  const g = useRef<THREE.Group>(null!);
  const rock = useMemo(() => {
    const geo = new THREE.ConeGeometry(5, 9, 12, 5); geo.rotateX(Math.PI); const p = geo.attributes.position as THREE.BufferAttribute; const r = seededRng(seed * 31);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > -4.4) { const k = 1 + (r() - 0.5) * 0.35; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y + (r() - 0.5) * 0.5); } }
    geo.computeVertexNormals(); return geo;
  }, [seed]);
  const trees = useMemo(() => { const r = seededRng(seed * 5); return Array.from({ length: 5 }, () => { const a = r() * 6.28, d = r() * 3.4; return { x: Math.cos(a) * d, z: Math.sin(a) * d, h: 0.8 + r() * 1.1, c: ["#ff7ad9", "#5ff0ff", "#b38bff"][Math.floor(r() * 3)] }; }); }, [seed]);
  useFrame(({ clock }) => { const t = clock.elapsedTime; g.current.position.y = pos[1] + Math.sin(t * 0.45 + seed) * 0.9; g.current.rotation.y = t * 0.03 + seed; });
  return (
    <group ref={g} position={pos} scale={s}>
      <mesh geometry={rock} position={[0, -4.5, 0]}><meshStandardMaterial color="#3c3358" roughness={1} flatShading /></mesh>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[5.2, 5, 0.7, 18]} /><meshStandardMaterial color="#1e7a70" emissive="#0b4a50" emissiveIntensity={0.7} roughness={0.9} /></mesh>
      {trees.map((t, i) => (
        <group key={i} position={[t.x, 0.5, t.z]}>
          <mesh position={[0, t.h * 0.5, 0]}><cylinderGeometry args={[0.07, 0.12, t.h, 5]} /><meshStandardMaterial color="#2a1c40" /></mesh>
          <mesh position={[0, t.h + 0.5, 0]}><coneGeometry args={[0.65, 1.5, 6]} /><meshStandardMaterial color={t.c} emissive={t.c} emissiveIntensity={0.7} flatShading /></mesh>
        </group>))}
      {[0, 1, 2].map((i) => <mesh key={i} position={[Math.cos(i * 2.2 + seed) * 1.2, 1.1, Math.sin(i * 2.2 + seed) * 1.2]} rotation={[0.2 * i, 0, 0.3 * i]} scale={[0.3, 0.7 + i * 0.3, 0.3]}><octahedronGeometry args={[1, 0]} /><meshBasicMaterial color={crystal} /></mesh>)}
      <Glow color={crystal} position={[0, 1.4, 0]} size={5} opacity={0.55} />
      {light && <pointLight position={[0, 2, 0]} color={crystal} intensity={60} distance={30} />}
      {fall && <group position={[4.6, 0, 0]}><Waterfall /></group>}
      {children}
    </group>
  );
}

function Lights() {
  return (<>
    <ambientLight intensity={0.35} color="#6a5bd0" />
    <hemisphereLight args={["#8a7bff", "#1a6a7a", 0.8]} />
    <directionalLight position={MOON.clone().multiplyScalar(60)} intensity={1.6} color="#b4c4ff" />
  </>);
}

const VIEWS: Record<string, { pos: [number, number, number]; look: [number, number, number]; label: string }> = {
  shore: { label: "Glowing Shore", pos: [-6, 2.2, 32], look: [4, 0.5, 8] },
  lake: { label: "Mirror Lake", pos: [0, 1.1, 24], look: [0, 12, -80] },
  aurora: { label: "Aurora Peaks", pos: [0, 4, 30], look: [0, 40, -150] },
  isles: { label: "Floating Isles", pos: [0, 12, -6], look: [10, 22, -85] },
  forest: { label: "Enchanted Forest", pos: [16, 2.6, 30], look: [44, 5, 54] },
};

function Rig({ viewRef, start }: { viewRef: React.MutableRefObject<(n: string) => void>; start: string }) {
  const { camera } = useThree();
  const ctl = useRef<any>(null);
  const { reduced } = useApp();
  const st = useMemo(() => ({ p: new THREE.Vector3(...VIEWS[start].pos), l: new THREE.Vector3(...VIEWS[start].look) }), [start]);
  const apply = () => { camera.position.copy(st.p); ctl.current?.target.copy(st.p).add(st.l.clone().sub(st.p).normalize().multiplyScalar(0.01)); };
  useEffect(() => { apply(); camera.lookAt(st.l); }, [camera]); // eslint-disable-line
  useEffect(() => {
    viewRef.current = (n: string) => {
      const v = VIEWS[n]; if (!v) return;
      const d = new THREE.Vector3(); camera.getWorldDirection(d); const l0 = camera.position.clone().add(d.multiplyScalar(60));
      const sp = st.p.clone(), tp = new THREE.Vector3(...v.pos), tl = new THREE.Vector3(...v.look), o = { t: 0 };
      gsap.to(o, { t: 1, duration: reduced ? 0.01 : 3.2, ease: "power2.inOut", onUpdate: () => { st.p.lerpVectors(sp, tp, o.t); st.l.lerpVectors(l0, tl, o.t); apply(); camera.lookAt(st.l); } });
    };
  }, [camera, reduced]); // eslint-disable-line
  useEffect(() => {
    const wheel = (e: WheelEvent) => { const c = camera as THREE.PerspectiveCamera; c.fov = THREE.MathUtils.clamp(c.fov + e.deltaY * 0.03, 28, 75); c.updateProjectionMatrix(); };
    const el = document.querySelector("canvas"); el?.addEventListener("wheel", wheel, { passive: true }); return () => el?.removeEventListener("wheel", wheel);
  }, [camera]);
  return <OrbitControls ref={ctl} makeDefault enableZoom={false} enablePan={false} rotateSpeed={-0.35} minDistance={0.01} maxDistance={0.01} enableDamping dampingFactor={0.07} minPolarAngle={0.025} maxPolarAngle={Math.PI - 0.025} />;
}

function Scene({ viewRef, inputRef, showExplorer }: { viewRef: MutableRefObject<(n: string) => void>; inputRef: MutableRefObject<DreamMove>; showExplorer: boolean }) {
  const { scene, camera } = useThree();
  useEffect(() => { scene.fog = new THREE.FogExp2("#1a1448", 0.0035); (camera as THREE.PerspectiveCamera).fov = 60; (camera as THREE.PerspectiveCamera).updateProjectionMatrix(); return () => { scene.fog = null; }; }, [scene, camera]);
  return (
    <>
      <SkyDome /><Lights />
      <Mountains />
      <Lake /><Ripples /><Ground /><Forest /><Fireflies />
      <Island pos={[-34, 24, -78]} s={1.1} seed={1} crystal="#7affd8" fall light />
      <Island pos={[26, 30, -95]} s={1.4} seed={2} crystal="#ff7ad9">
        <SecretPortal id="dream-portal" target="arcade" position={[0, 3.4, 2.8]} size={0.9} color="#ffd98a" />
      </Island>
      <Island pos={[-2, 17, -60]} s={0.7} seed={3} crystal="#9d7bff" fall />
      <Island pos={[56, 20, -60]} s={0.9} seed={4} crystal="#5ff0ff" light />
      <Island pos={[-66, 34, -120]} s={1.6} seed={5} crystal="#ffb38a" />
      <Island pos={[8, 42, -150]} s={1.2} seed={6} crystal="#b38bff" />
      <Rig viewRef={viewRef} start="shore" />
      <DreamTraveler input={inputRef} visible={showExplorer} />
    </>
  );
}

export default function Dream() {
  const { photo, relax, setRelax, quality } = useApp();
  const viewRef = useRef<(n: string) => void>(() => {});
  const inputRef = useRef<DreamMove>({ ...EMPTY_MOVE });
  const [view, setView] = useState("shore");
  const [showExplorer, setShowExplorer] = useState(true);
  useEffect(() => {
    const map: Record<string, keyof DreamMove> = { w: "forward", W: "forward", ArrowUp: "forward", s: "back", S: "back", ArrowDown: "back", a: "left", A: "left", ArrowLeft: "left", d: "right", D: "right", ArrowRight: "right" };
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")) return;
      const key = map[e.key]; if (key && showExplorer && !relax) { inputRef.current[key] = true; e.preventDefault(); }
    };
    const up = (e: KeyboardEvent) => { const key = map[e.key]; if (key) inputRef.current[key] = false; };
    const clear = () => { Object.assign(inputRef.current, EMPTY_MOVE); };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("blur", clear);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", clear); clear(); };
  }, [showExplorer, relax]);
  useEffect(() => { audio.setScene("dream"); }, []);
  useEffect(() => {
    if (!relax) return;
    const keys = Object.keys(VIEWS); let i = keys.indexOf(view);
    const id = setInterval(() => { i = (i + 1) % keys.length; setView(keys[i]); viewRef.current(keys[i]); }, 20000);
    return () => clearInterval(id);
  }, [relax]); // eslint-disable-line
  void quality;
  return (
    <div className="absolute inset-0">
      <SceneCanvas camera={{ position: [-6, 2.2, 32], fov: 60, far: 4000 }}>
        <Scene viewRef={viewRef} inputRef={inputRef} showExplorer={showExplorer} />
      </SceneCanvas>
      {!photo && !relax && (
        <>
          <div className="pointer-events-none absolute left-4 top-20 z-10 max-w-xs sm:left-10 sm:top-28">
            <div className="font-display text-[11px] tracking-[0.5em] text-[#ff9ed2] uppercase">{VIEWS[view].label}</div>
            <h1 className="mt-2 font-display text-3xl tracking-[0.12em] sm:text-5xl">DREAM<span className="text-gradient">SCAPE</span></h1>
            <p className="mt-3 font-serif text-lg leading-snug text-white/70">Drag to look around in 360°. Wander between realms with the buttons below.</p>
            <button onClick={() => { setShowExplorer((v) => !v); Object.assign(inputRef.current, EMPTY_MOVE); }} className="chip mt-3 rounded-full px-4 py-2 text-[10px] tracking-[0.2em] uppercase">{showExplorer ? "Hide explorer" : "Show explorer"}</button>
            {showExplorer && <div className="mt-2 text-[10px] tracking-[0.18em] text-white/45 uppercase">WASD / arrow keys to wander · drag to look around</div>}
          </div>
          {showExplorer && !relax && <div className="absolute bottom-20 right-3 z-20 grid grid-cols-3 gap-1.5 sm:bottom-24 sm:right-8" aria-label="Dreamscape movement controls">
            <span />
            <button aria-label="Move forward" className="glass h-10 w-10 rounded-xl text-sm" onPointerDown={(e) => { e.preventDefault(); inputRef.current.forward = true; }} onPointerUp={() => { inputRef.current.forward = false; }} onPointerLeave={() => { inputRef.current.forward = false; }} onPointerCancel={() => { inputRef.current.forward = false; }}>↑</button>
            <span />
            <button aria-label="Move left" className="glass h-10 w-10 rounded-xl text-sm" onPointerDown={(e) => { e.preventDefault(); inputRef.current.left = true; }} onPointerUp={() => { inputRef.current.left = false; }} onPointerLeave={() => { inputRef.current.left = false; }} onPointerCancel={() => { inputRef.current.left = false; }}>←</button>
            <button aria-label="Move backward" className="glass h-10 w-10 rounded-xl text-sm" onPointerDown={(e) => { e.preventDefault(); inputRef.current.back = true; }} onPointerUp={() => { inputRef.current.back = false; }} onPointerLeave={() => { inputRef.current.back = false; }} onPointerCancel={() => { inputRef.current.back = false; }}>↓</button>
            <button aria-label="Move right" className="glass h-10 w-10 rounded-xl text-sm" onPointerDown={(e) => { e.preventDefault(); inputRef.current.right = true; }} onPointerUp={() => { inputRef.current.right = false; }} onPointerLeave={() => { inputRef.current.right = false; }} onPointerCancel={() => { inputRef.current.right = false; }}>→</button>
          </div>}
          <div className="safe-b absolute inset-x-0 bottom-3 z-10 flex justify-center px-2 sm:bottom-8">
            <div className="glass-dark thin-scroll flex max-w-full gap-1.5 overflow-x-auto rounded-full p-1.5">
              {Object.entries(VIEWS).map(([k, v]) => (
                <button key={k} onClick={() => { setView(k); viewRef.current(k); }} className={`chip shrink-0 rounded-full px-4 py-2.5 text-[10px] tracking-[0.2em] uppercase ${view === k ? "active" : ""}`}>{v.label}</button>
              ))}
              <button onClick={() => setRelax(true)} className="chip flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-[10px] tracking-[0.2em] uppercase"><Heart size={12} /> Relax</button>
            </div>
          </div>
        </>
      )}
      {relax && <RelaxOverlay tone="#c59bff" />}
    </div>
  );
}
void raw; void cloudTexture;
