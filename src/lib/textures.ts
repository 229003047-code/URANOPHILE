import * as THREE from "three";
import { seededRng } from "./app";

// ---------- periodic value noise (wraps in X) ----------
function makeNoise(seed: number) {
  const rnd = seededRng(seed);
  const N = 256;
  const lat = new Float32Array(N * N);
  for (let i = 0; i < lat.length; i++) lat[i] = rnd();
  const at = (x: number, y: number, px: number) => lat[((y & 255) * N) + (((x % px) + px) % px & 255)];
  const sm = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number, px: number) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const fx = sm(x - xi), fy = sm(y - yi);
    const a = at(xi, yi, px), b = at(xi + 1, yi, px), c = at(xi, yi + 1, px), d = at(xi + 1, yi + 1, px);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

const moonCache: Record<number, { color: THREE.CanvasTexture; bump: THREE.CanvasTexture }> = {};

export function makeMoonMaps(W = 1024) {
  if (moonCache[W]) return moonCache[W];
  const H = W / 2;
  const noise = makeNoise(77);
  const rnd = seededRng(1969);
  const hgt = new Float32Array(W * H);
  const base = new Float32Array(W * H);

  // base terrain (periodic fbm) and maria
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let f = 0, a = 0.5, fr = 4;
      for (let o = 0; o < 6; o++) {
        f += a * noise((x / W) * fr, (y / H) * fr * 0.5, fr);
        a *= 0.5; fr *= 2;
      }
      hgt[y * W + x] = f * 0.35;
      const m = noise((x / W) * 3 + 11, (y / H) * 1.5 + 5, 3) * 0.7 + noise((x / W) * 7, (y / H) * 3.5, 7) * 0.3;
      base[y * W + x] = m;
    }
  }
  // craters
  const nC = Math.round(W * 0.42);
  const rays: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < nC; i++) {
    const r = Math.max(3, Math.pow(rnd(), 3.2) * W * 0.07 + 3);
    const cx = rnd() * W, cy = (0.08 + rnd() * 0.84) * H;
    const depth = 0.35 + rnd() * 0.45;
    if (r > W * 0.03 && rays.length < 8) rays.push({ x: cx, y: cy, r });
    const lat = (cy / H - 0.5) * Math.PI;
    const cl = Math.max(0.25, Math.cos(lat));
    const ext = Math.ceil(r * 1.9);
    const extx = Math.ceil(ext / cl);
    for (let dy = -ext; dy <= ext; dy++) {
      const py = Math.round(cy + dy);
      if (py < 0 || py >= H) continue;
      for (let dx = -extx; dx <= extx; dx++) {
        const d = Math.hypot(dx * cl, dy) / r;
        if (d > 1.9) continue;
        let h: number;
        if (d < 0.92) h = -depth * (1 - Math.pow(d / 0.92, 2.2)) + (d < 0.12 && r > 12 ? 0.12 : 0);
        else if (d < 1.12) h = 0.28 * depth * Math.sin(((d - 0.92) / 0.2) * Math.PI);
        else h = 0.1 * depth * Math.pow(1 - (d - 1.12) / 0.78, 2);
        const px = (((Math.round(cx + dx)) % W) + W) % W;
        hgt[py * W + px] += h;
      }
    }
  }
  // normalise
  let mn = 1e9, mx = -1e9;
  for (let i = 0; i < hgt.length; i++) { if (hgt[i] < mn) mn = hgt[i]; if (hgt[i] > mx) mx = hgt[i]; }
  const cC = document.createElement("canvas"); cC.width = W; cC.height = H;
  const bC = document.createElement("canvas"); bC.width = W; bC.height = H;
  const cx = cC.getContext("2d")!, bx = bC.getContext("2d")!;
  const ci = cx.createImageData(W, H), bi = bx.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const hn = (hgt[i] - mn) / (mx - mn);
      const maria = THREE.MathUtils.smoothstep(base[i], 0.52, 0.62);
      const hx = hgt[y * W + ((x + 1) % W)] - hgt[i];
      let v = 0.62 + (hn - 0.5) * 0.55 + hx * 1.4;
      v *= 1 - maria * 0.34;
      v += (noise(x * 0.9, y * 0.9, 9999) - 0.5) * 0.035;
      // bright ejecta rays near big craters
      for (let k = 0; k < rays.length; k++) {
        const ry = rays[k];
        let dx = Math.abs(x - ry.x); if (dx > W / 2) dx = W - dx;
        const d = Math.hypot(dx, y - ry.y);
        if (d > ry.r * 1.1 && d < ry.r * 3.6) {
          const ang = Math.atan2(y - ry.y, dx);
          const s = noise(ang * 6 + 40, k * 3, 1000);
          v += Math.pow(Math.max(0, s - 0.55), 1.5) * 0.32 * (1 - d / (ry.r * 3.6));
        }
      }
      v = Math.max(0.05, Math.min(1, v));
      const warm = 0.02;
      ci.data[i * 4] = Math.min(255, (v + warm) * 235);
      ci.data[i * 4 + 1] = Math.min(255, v * 228);
      ci.data[i * 4 + 2] = Math.min(255, (v - warm * 0.5) * 222);
      ci.data[i * 4 + 3] = 255;
      const bv = hn * 255;
      bi.data[i * 4] = bi.data[i * 4 + 1] = bi.data[i * 4 + 2] = bv;
      bi.data[i * 4 + 3] = 255;
    }
  }
  cx.putImageData(ci, 0, 0); bx.putImageData(bi, 0, 0);
  const color = new THREE.CanvasTexture(cC); color.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bC);
  [color, bump].forEach((t) => { t.anisotropy = 4; t.wrapS = THREE.RepeatWrapping; });
  moonCache[W] = { color, bump };
  return moonCache[W];
}

// ---------- glow / sprite textures ----------
const glowCache: Record<string, THREE.CanvasTexture> = {};
export function glowTexture(inner = 0, key = "glow"): THREE.CanvasTexture {
  const k = key + inner;
  if (glowCache[k]) return glowCache[k];
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  if (key === "halo") {
    gr.addColorStop(0, "rgba(255,255,255,0)");
    gr.addColorStop(inner, "rgba(255,255,255,0)");
    gr.addColorStop(inner + 0.04, "rgba(255,255,255,0.55)");
    gr.addColorStop(inner + 0.2, "rgba(255,255,255,0.12)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
  } else {
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.15, "rgba(255,255,255,0.65)");
    gr.addColorStop(0.45, "rgba(255,255,255,0.15)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
  }
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  glowCache[k] = t; return t;
}

export function cloudTexture(seed = 1, size = 256): THREE.CanvasTexture {
  const k = "cloud" + seed;
  if (glowCache[k]) return glowCache[k];
  const rnd = seededRng(seed);
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d")!;
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, d = Math.pow(rnd(), 0.8) * size * 0.28;
    const x = size / 2 + Math.cos(a) * d * 1.4, y = size / 2 + Math.sin(a) * d * 0.55;
    const r = size * (0.1 + rnd() * 0.16);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255,0.35)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  glowCache[k] = t; return t;
}

export function nebulaTexture(seed = 1, size = 256): THREE.CanvasTexture {
  const k = "neb" + seed;
  if (glowCache[k]) return glowCache[k];
  const rnd = seededRng(seed * 31 + 7);
  const noise = makeNoise(seed * 13 + 5);
  const c = document.createElement("canvas"); c.width = c.height = size;
  const g = c.getContext("2d")!;
  const im = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = x / size, ny = y / size;
    let f = 0, a = 0.55, fr = 3;
    for (let o = 0; o < 5; o++) { f += a * noise(nx * fr + seed * 3, ny * fr, 255); a *= 0.5; fr *= 2; }
    const d = Math.hypot(nx - 0.5, ny - 0.5) * 2;
    const env = Math.max(0, 1 - d * d);
    const v = Math.pow(Math.max(0, f - 0.25) * 1.9, 1.5) * env;
    const i = (y * size + x) * 4;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
    im.data[i + 3] = Math.min(255, v * 255);
  }
  g.putImageData(im, 0, 0);
  void rnd;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  glowCache[k] = t; return t;
}
