export const TAU = Math.PI * 2;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export interface Input {
  left: boolean; right: boolean; up: boolean; down: boolean; action: boolean;
  px: number; py: number; pointerActive: boolean; pointerDown: boolean;
}
export interface Handlers { down?: (x: number, y: number) => void; move?: (x: number, y: number) => void; up?: (x: number, y: number) => void }
export interface GameApi {
  W: number; H: number; dpr: number; input: Input; paused: boolean; handlers: Handlers;
  setScore: (n: number) => void; setInfo: (s: string) => void;
  end: (won: boolean, r: { title: string; lines: string[]; next?: boolean }) => void;
  sfx: (k: "collect" | "hit" | "win" | "lose" | "click" | "thrust") => void;
}
export interface GameOpts { level: number; score: number }
export type Factory = (canvas: HTMLCanvasElement, api: GameApi, opts: GameOpts) => { destroy: () => void };

export function runLoop(canvas: HTMLCanvasElement, api: GameApi, step: (dt: number, ctx: CanvasRenderingContext2D) => void) {
  const ctx = canvas.getContext("2d")!;
  let raf = 0, last = performance.now(), dead = false;
  const f = (now: number) => {
    if (dead) return;
    raf = requestAnimationFrame(f);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (api.paused) return;
    ctx.setTransform(api.dpr, 0, 0, api.dpr, 0, 0);
    step(dt, ctx);
  };
  raf = requestAnimationFrame(f);
  return () => { dead = true; cancelAnimationFrame(raf); };
}

export interface BgStar { x: number; y: number; z: number; p: number }
export function makeStars(W: number, H: number, n: number): BgStar[] {
  return Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.2 + Math.random() * 0.8, p: Math.random() * TAU }));
}
export function bgGradient(ctx: CanvasRenderingContext2D, W: number, H: number, a = "#070a22", b = "#1a0f3a", c = "#03040d") {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, a); g.addColorStop(0.6, b); g.addColorStop(1, c);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
export function drawStars(ctx: CanvasRenderingContext2D, stars: BgStar[], t: number, dt: number, speed: number, W: number, H: number) {
  for (const s of stars) {
    s.y += speed * s.z * dt; if (s.y > H) { s.y = 0; s.x = Math.random() * W; }
    const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2 * s.z + s.p));
    ctx.globalAlpha = a * s.z; ctx.fillStyle = "#fff";
    ctx.fillRect(s.x, s.y, s.z * 2, s.z * 2 + speed * dt * s.z * 0.04);
  }
  ctx.globalAlpha = 1;
}
export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = a; ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
}
export function star5(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = rot + (i * Math.PI) / 5 - Math.PI / 2; const rr = i % 2 ? r * 0.45 : r; ctx[i ? "lineTo" : "moveTo"](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  ctx.closePath();
}
export function rockShape(n = 10) { return Array.from({ length: n }, () => 0.75 + Math.random() * 0.4); }
export function drawRock(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number, shape: number[], c1 = "#8a7f98", c2 = "#3a3350") {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r * 1.1);
  g.addColorStop(0, c1); g.addColorStop(1, c2);
  ctx.fillStyle = g; ctx.beginPath();
  shape.forEach((m, i) => { const a = rot + (i / shape.length) * TAU; ctx[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r * m, y + Math.sin(a) * r * m); });
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 1; ctx.stroke();
}

export class Particles {
  list: { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string; r: number }[] = [];
  burst(x: number, y: number, c: string, n = 14, speed = 170, life = 0.7, r = 2.5) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = rand(0.2, 1) * speed; this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, c, r }); }
  }
  update(dt: number) {
    for (const p of this.list) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.985; p.vy *= 0.985; p.life -= dt; }
    this.list = this.list.filter((p) => p.life > 0);
  }
  draw(ctx: CanvasRenderingContext2D) {
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.list) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + p.life / p.max), 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }
}

export function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size = 16, color = "#fff", align: CanvasTextAlign = "left", font = "Outfit, sans-serif") {
  ctx.font = `500 ${size}px ${font}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "middle"; ctx.fillText(s, x, y);
}
