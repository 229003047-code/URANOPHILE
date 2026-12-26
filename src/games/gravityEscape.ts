import { TAU, bgGradient, clamp, drawStars, glow, makeStars, runLoop, text, type Factory } from "./core";

export interface Body { x: number; y: number; r: number; bh?: boolean }
export interface Level { name: string; start: [number, number]; goal: [number, number]; bodies: Body[] }
export const W0 = 960, H0 = 600, GOAL_R = 38, MAX_SHOTS = 6, KG = 1700, LAUNCH_K = 4.2, MAX_PULL = 150;
export const LEVELS: Level[] = [
  { name: "First Light", start: [110, 300], goal: [850, 300], bodies: [{ x: 480, y: 420, r: 46 }] },
  { name: "Around the Giant", start: [100, 480], goal: [860, 140], bodies: [{ x: 470, y: 300, r: 52 }] },
  { name: "Twin Worlds", start: [100, 130], goal: [860, 490], bodies: [{ x: 380, y: 260, r: 38 }, { x: 640, y: 400, r: 44 }] },
  { name: "The Maw", start: [90, 300], goal: [870, 300], bodies: [{ x: 480, y: 300, r: 30, bh: true }] },
  { name: "Slingshot Alley", start: [100, 520], goal: [860, 90], bodies: [{ x: 300, y: 380, r: 40 }, { x: 560, y: 200, r: 34 }, { x: 700, y: 430, r: 46 }] },
  { name: "Event Horizon", start: [80, 80], goal: [880, 520], bodies: [{ x: 250, y: 300, r: 38 }, { x: 480, y: 460, r: 42 }, { x: 560, y: 150, r: 30 }, { x: 760, y: 320, r: 26, bh: true }] },
];
export const accel = (L: Level, x: number, y: number) => {
  let ax = 0, ay = 0;
  for (const b of L.bodies) {
    const dx = b.x - x, dy = b.y - y, d2 = dx * dx + dy * dy + 600, d = Math.sqrt(d2);
    const m = b.bh ? (b.r * 1.7) ** 2 * 2.2 : b.r * b.r; const a = (KG * m) / (d2 * 1) / 1;
    ax += (dx / d) * a; ay += (dy / d) * a;
  }
  return [ax, ay];
};
export const killR = (b: Body) => (b.bh ? b.r * 0.62 : b.r);
// returns outcome and path
export function simulate(L: Level, vx: number, vy: number, steps = 1400, keep = 0) {
  let x = L.start[0], y = L.start[1]; const dt = 1 / 90; const path: [number, number][] = [];
  for (let i = 0; i < steps; i++) {
    const [ax, ay] = accel(L, x, y); vx += ax * dt; vy += ay * dt; x += vx * dt; y += vy * dt;
    if (keep && i < keep && i % 4 === 0) path.push([x, y]);
    if (Math.hypot(x - L.goal[0], y - L.goal[1]) < GOAL_R + 6) return { r: "goal" as const, path, x, y, i };
    for (const b of L.bodies) if (Math.hypot(x - b.x, y - b.y) < killR(b) + 3) return { r: "crash" as const, path, x, y, i };
    if (x < -150 || x > W0 + 150 || y < -150 || y > H0 + 150) return { r: "lost" as const, path, x, y, i };
  }
  return { r: "timeout" as const, path, x, y, i: steps };
}

export const gravityEscape: Factory = (canvas, api, opts) => {
  const { W, H } = api;
  const level = clamp(opts.level, 1, LEVELS.length), L = LEVELS[level - 1];
  const bg = makeStars(W, H, 100);
  let shots = 0, t = 0, aiming = false, aim = { x: 0, y: 0 }, flying = false, ended = false, msg = "", msgT = 0, score = opts.score;
  const probe = { x: L.start[0], y: L.start[1], vx: 0, vy: 0, t: 0, trail: [] as [number, number][] };
  const burst: { x: number; y: number; l: number; c: string }[] = [];
  const info = () => api.setInfo(`${L.name} · Level ${level}/${LEVELS.length} · Shots ${shots}/${MAX_SHOTS}`);
  api.setScore(score); info();

  const velFromAim = () => {
    let dx = L.start[0] - aim.x, dy = L.start[1] - aim.y; const m = Math.hypot(dx, dy);
    if (m > MAX_PULL) { dx = (dx / m) * MAX_PULL; dy = (dy / m) * MAX_PULL; }
    return { vx: dx * LAUNCH_K, vy: dy * LAUNCH_K, pull: Math.min(m, MAX_PULL) };
  };
  api.handlers.down = (x, y) => { if (flying || ended) return; aiming = true; aim = { x, y }; };
  api.handlers.move = (x, y) => { if (aiming) aim = { x, y }; };
  api.handlers.up = () => {
    if (!aiming) return; aiming = false;
    const v = velFromAim(); if (v.pull < 14 || flying || ended) return;
    flying = true; shots++; probe.x = L.start[0]; probe.y = L.start[1]; probe.vx = v.vx; probe.vy = v.vy; probe.t = 0; probe.trail = []; api.sfx("thrust"); info();
  };
  const fail = (why: string, x: number, y: number) => {
    flying = false; msg = why; msgT = 1.6; burst.push({ x, y, l: 1, c: "#ff8a4c" }); api.sfx("hit");
    if (shots >= MAX_SHOTS) { ended = true; api.sfx("lose"); setTimeout(() => api.end(false, { title: "Adrift", lines: [`The probe never found the portal on “${L.name}”.`, "Pull back further for more speed — watch the dotted preview bend."] }), 900); }
  };

  const stop = runLoop(canvas, api, (dt, ctx) => {
    t += dt; if (msgT > 0) msgT -= dt;
    if (flying) {
      for (let k = 0; k < 2; k++) {
        const h = dt / 2; const [ax, ay] = accel(L, probe.x, probe.y);
        probe.vx += ax * h; probe.vy += ay * h; probe.x += probe.vx * h; probe.y += probe.vy * h; probe.t += h;
        if (Math.hypot(probe.x - L.goal[0], probe.y - L.goal[1]) < GOAL_R + 6) {
          flying = false; ended = true; const gain = Math.max(60, 300 - (shots - 1) * 50) + level * 20; score += gain; api.setScore(score); api.sfx("win"); burst.push({ x: L.goal[0], y: L.goal[1], l: 1, c: "#3fe0d0" });
          setTimeout(() => api.end(true, { title: level >= LEVELS.length ? "Gravity Mastered" : "Portal Reached", lines: [`${L.name} solved in ${shots} shot${shots > 1 ? "s" : ""}`, `Level score: +${gain}`, level >= LEVELS.length ? "You bent the cosmos to your will." : `Next: ${LEVELS[level].name}`], next: level < LEVELS.length }), 1000);
          break;
        }
        const hit = L.bodies.find((b) => Math.hypot(probe.x - b.x, probe.y - b.y) < killR(b) + 3);
        if (hit) { fail(hit.bh ? "Swallowed by the singularity" : "Crashed into a planet", probe.x, probe.y); break; }
        if (probe.x < -150 || probe.x > W + 150 || probe.y < -150 || probe.y > H + 150 || probe.t > 14) { fail("Lost in deep space", clamp(probe.x, 0, W), clamp(probe.y, 0, H)); break; }
      }
      probe.trail.push([probe.x, probe.y]); if (probe.trail.length > 90) probe.trail.shift();
    }
    burst.forEach((b) => (b.l -= dt * 1.2));
    while (burst.length && burst[0].l <= 0) burst.shift();

    bgGradient(ctx, W, H, "#050722", "#150b34", "#03040d"); drawStars(ctx, bg, t, dt, 5, W, H);
    // gravity wells glow
    L.bodies.forEach((b) => glow(ctx, b.x, b.y, b.r * (b.bh ? 4.5 : 3.2), b.bh ? "#ff3a6a" : "#6a7bff", b.bh ? 0.25 : 0.2));
    // portal
    const [gx, gy] = L.goal;
    glow(ctx, gx, gy, 90, "#3fe0d0", 0.5);
    for (let i = 0; i < 3; i++) { ctx.strokeStyle = `rgba(63,224,208,${0.8 - i * 0.2})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(gx, gy, GOAL_R - i * 7, (GOAL_R - i * 7) * (0.8 + 0.2 * Math.sin(t * 2 + i)), t * (1 + i * 0.5), 0, TAU); ctx.stroke(); }
    // bodies
    L.bodies.forEach((b, i) => {
      if (b.bh) {
        glow(ctx, b.x, b.y, b.r * 2.4, "#ff6a3a", 0.6);
        ctx.strokeStyle = "rgba(255,160,90,.7)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r * 1.7, b.r * 0.55, t * 0.5, 0, TAU); ctx.stroke();
        ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(b.x, b.y, killR(b), 0, TAU); ctx.fill();
      } else {
        const g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.1, b.x, b.y, b.r);
        const pal = [["#ffd6a0", "#9a4a3a"], ["#a0d8ff", "#2a4a9a"], ["#d0b0ff", "#4a2a8a"], ["#a0ffd0", "#1a6a5a"]][i % 4];
        g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.2)"; ctx.lineWidth = 1; ctx.stroke();
      }
    });
    // start planet
    glow(ctx, L.start[0], L.start[1], 50, "#9d7bff", 0.5); ctx.fillStyle = "#dfe6f5"; ctx.beginPath(); ctx.arc(L.start[0], L.start[1], 11, 0, TAU); ctx.fill();
    // aim preview
    if (aiming) {
      const v = velFromAim();
      const s = simulate(L, v.vx, v.vy, 420, 420);
      s.path.forEach(([x, y], i) => { ctx.globalAlpha = 1 - i / s.path.length; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill(); });
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(255,217,138,.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(L.start[0], L.start[1]); const m = Math.hypot(L.start[0] - aim.x, L.start[1] - aim.y); const k = Math.min(1, MAX_PULL / Math.max(1, m)); ctx.lineTo(L.start[0] + (aim.x - L.start[0]) * k, L.start[1] + (aim.y - L.start[1]) * k); ctx.stroke();
      text(ctx, `Power ${Math.round((v.pull / MAX_PULL) * 100)}%`, L.start[0], L.start[1] - 28, 12, "#ffd98a", "center");
    }
    // probe trail
    if (probe.trail.length) { probe.trail.forEach(([x, y], i) => { ctx.globalAlpha = i / probe.trail.length * 0.8; ctx.fillStyle = "#9fe8ff"; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, TAU); ctx.fill(); }); ctx.globalAlpha = 1; }
    if (flying) { glow(ctx, probe.x, probe.y, 22, "#8fe8ff", 0.9); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(probe.x, probe.y, 5, 0, TAU); ctx.fill(); }
    burst.forEach((b) => { ctx.globalAlpha = Math.max(0, b.l); ctx.strokeStyle = b.c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y, (1 - b.l) * 70 + 6, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; });
    if (msgT > 0) text(ctx, msg, W / 2, H - 40, 20, `rgba(255,170,130,${clamp(msgT, 0, 1)})`, "center");
    if (!flying && !aiming && !ended && shots === 0) text(ctx, "Drag back from the probe to aim, release to launch", W / 2, 28, 14, "rgba(255,255,255,.55)", "center");
    for (let i = 0; i < MAX_SHOTS; i++) { ctx.fillStyle = i < shots ? "rgba(255,255,255,.18)" : "#ffd98a"; ctx.beginPath(); ctx.arc(30 + i * 18, H - 24, 5, 0, TAU); ctx.fill(); }
  });
  return { destroy: () => { stop(); api.handlers.down = api.handlers.move = api.handlers.up = undefined; } };
};
