import { TAU, bgGradient, clamp, drawStars, glow, makeStars, rand, runLoop, text, type Factory } from "./core";

interface Def { name: string; lore: string; pts: [number, number][]; segs: [number, number][] }
export const DEFS: Def[] = [
  { name: "Cassiopeia", lore: "A vain queen condemned to circle the pole forever, her chair a glittering W.", pts: [[0.1, 0.35], [0.3, 0.68], [0.5, 0.4], [0.7, 0.72], [0.9, 0.3]], segs: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { name: "Ursa Major", lore: "The Great Bear — its seven brightest stars form the Big Dipper, a guide for travellers.", pts: [[0.08, 0.25], [0.22, 0.33], [0.36, 0.4], [0.5, 0.5], [0.52, 0.78], [0.84, 0.8], [0.84, 0.52]], segs: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
  { name: "Cygnus", lore: "The Swan flies down the Milky Way; its stars trace the Northern Cross.", pts: [[0.5, 0.08], [0.5, 0.45], [0.5, 0.92], [0.22, 0.38], [0.78, 0.38]], segs: [[0, 1], [1, 2], [3, 1], [1, 4]] },
  { name: "Orion", lore: "The Hunter strides across winter skies, his belt of three stars pointing the way.", pts: [[0.5, 0.1], [0.3, 0.28], [0.7, 0.26], [0.4, 0.5], [0.5, 0.52], [0.6, 0.5], [0.28, 0.9], [0.72, 0.88]], segs: [[0, 1], [0, 2], [1, 3], [2, 5], [3, 4], [4, 5], [3, 6], [5, 7]] },
  { name: "Scorpius", lore: "The Scorpion's red heart Antares still burns in summer, forever chased by Orion.", pts: [[0.14, 0.16], [0.2, 0.3], [0.3, 0.42], [0.42, 0.5], [0.55, 0.55], [0.67, 0.68], [0.74, 0.84], [0.62, 0.9], [0.52, 0.8], [0.08, 0.36]], segs: [[0, 1], [9, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]] },
];

export const constellationQuest: Factory = (canvas, api, opts) => {
  const { W, H } = api;
  const level = clamp(opts.level, 1, DEFS.length), def = DEFS[level - 1];
  const mx = 130, my = 90;
  const P = def.pts.map(([x, y]) => ({ x: mx + x * (W - 2 * mx), y: my + y * (H - 2 * my - 30) }));
  // tokens
  const tokens: { s: number; draw: boolean; from: number }[] = [];
  def.segs.forEach(([a, b], i) => { if (i === 0 || def.segs[i - 1][1] !== a) tokens.push({ s: a, draw: false, from: -1 }); tokens.push({ s: b, draw: true, from: a }); });
  const decoys: { x: number; y: number; r: number }[] = [];
  const nD = 5 + level * 3;
  for (let tries = 0; decoys.length < nD && tries < 600; tries++) {
    const x = rand(50, W - 50), y = rand(50, H - 60);
    if ([...P, ...decoys].every((q) => Math.hypot(q.x - x, q.y - y) > 62)) decoys.push({ x, y, r: rand(4, 7) });
  }
  const sizes = P.map(() => rand(5, 8));
  const bg = makeStars(W, H, 110);
  const guide = level <= 2; const hintDelay = Math.max(1.6, 5.5 - level);
  const maxTime = 100 - level * 8;
  let idx = 0, mistakes = 0, time = maxTime, idle = 0, t = 0, score = opts.score, combo = 0, shake = 0, done = false, doneT = 0, dragging = false, ended = false;
  const lines: [number, number][] = [];
  let last = -1; let mouse = { x: 0, y: 0 };
  const firstIdx = new Map<number, number>(); tokens.forEach((tk, i) => { if (!firstIdx.has(tk.s)) firstIdx.set(tk.s, i); });
  const info = () => api.setInfo(`${def.name} · Level ${level}/${DEFS.length} · ${"✦".repeat(3 - mistakes)}${"·".repeat(mistakes)} · ${Math.ceil(time)}s`);
  api.setScore(score); info();

  const pick = (x: number, y: number) => {
    let best = -1, bd = 34; P.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = i; } });
    let dec = -1; if (best < 0) decoys.forEach((p, i) => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; dec = i; } });
    return { best, dec };
  };
  const click = (x: number, y: number) => {
    if (done || ended) return;
    mouse = { x, y }; dragging = true;
    const { best, dec } = pick(x, y);
    if (best < 0 && dec < 0) return;
    const tk = tokens[idx];
    if (best === tk.s) {
      if (tk.draw) lines.push([tk.from, tk.s]);
      last = best; idx++; idle = 0; combo++; score += 50 + Math.min(5, combo) * 10; api.setScore(score); api.sfx("collect");
      if (idx >= tokens.length) { done = true; doneT = 0; score += Math.round(time) * 5 + (3 - mistakes) * 100; api.setScore(score); api.sfx("win"); setTimeout(() => api.end(true, { title: def.name + " Revealed", lines: [def.lore, `Time bonus +${Math.round(time) * 5} · Precision bonus +${(3 - mistakes) * 100}`, `Score: ${score}`], next: level < DEFS.length }), 2600); }
    } else if (best === last) { /* ignore re-tap */ }
    else {
      mistakes++; combo = 0; shake = 0.3; api.sfx("hit"); info();
      if (mistakes >= 3) { ended = true; api.sfx("lose"); setTimeout(() => api.end(false, { title: "The Pattern Faded", lines: [`${def.name} slipped back into the dark.`, "Follow the glowing hint — stars connect in sequence.", `Score: ${score}`] }), 700); }
    }
  };
  api.handlers.down = (x, y) => click(x, y);
  api.handlers.move = (x, y) => { mouse = { x, y }; };
  api.handlers.up = () => { dragging = false; };

  const stop = runLoop(canvas, api, (dt, ctx) => {
    t += dt; idle += dt; if (shake > 0) shake -= dt; if (done) doneT += dt;
    if (!done && !ended) { time -= dt; if (time <= 0) { ended = true; api.sfx("lose"); setTimeout(() => api.end(false, { title: "Dawn Came Too Soon", lines: [`You ran out of night to finish ${def.name}.`, `Score: ${score}`] }), 500); } info(); }
    bgGradient(ctx, W, H, "#04061a", "#160d36", "#05030d");
    drawStars(ctx, bg, t, dt, 3, W, H);
    ctx.save(); if (shake > 0) ctx.translate(Math.sin(t * 90) * shake * 14, 0);
    // lines
    ctx.lineCap = "round";
    lines.forEach(([a, b]) => {
      ctx.strokeStyle = "rgba(120,200,255,.25)"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(P[a].x, P[a].y); ctx.lineTo(P[b].x, P[b].y); ctx.stroke();
      ctx.strokeStyle = "#bfe6ff"; ctx.lineWidth = 2; ctx.stroke();
    });
    if (dragging && last >= 0 && !done) { ctx.setLineDash([4, 8]); ctx.strokeStyle = "rgba(190,230,255,.5)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(P[last].x, P[last].y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke(); ctx.setLineDash([]); }
    decoys.forEach((d, i) => { glow(ctx, d.x, d.y, d.r * 5, "#aab8ff", 0.4); ctx.fillStyle = "#e6ecff"; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 2 + i); ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; });
    const target = idx < tokens.length ? tokens[idx].s : -1;
    P.forEach((p, i) => {
      const lit = lines.some(([a, b]) => a === i || b === i) || (last === i);
      glow(ctx, p.x, p.y, sizes[i] * (lit ? 8 : 5), lit ? "#9fd8ff" : "#ffe9c0", lit ? 0.9 : 0.5);
      ctx.fillStyle = lit ? "#fff" : "#fff3d8"; ctx.beginPath(); ctx.arc(p.x, p.y, sizes[i], 0, TAU); ctx.fill();
      if (guide && !done) { const k = firstIdx.get(i); if (k !== undefined && k >= idx) text(ctx, String(k + 1), p.x + 12, p.y - 14, 13, "rgba(255,255,255,.55)"); }
      if (i === target && (idle > hintDelay || idx === 0 && idle > 1.2) && !done) {
        const pulse = (t * 1.6) % 1; ctx.strokeStyle = `rgba(255,217,138,${1 - pulse})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 10 + pulse * 26, 0, TAU); ctx.stroke();
      }
    });
    ctx.restore();
    if (done) {
      const a = clamp(doneT / 1.2, 0, 1);
      P.forEach((p) => glow(ctx, p.x, p.y, 60, "#7ac0ff", 0.5 * a));
      text(ctx, def.name.toUpperCase(), W / 2, H - 34, 30, `rgba(255,236,190,${a})`, "center", "Cinzel, serif");
    } else {
      text(ctx, idx === 0 ? "Tap the stars in order to draw the constellation" : `${tokens.length - idx} connections to go`, W / 2, 26, 14, "rgba(255,255,255,.5)", "center");
    }
    const fr = clamp(time / maxTime, 0, 1); ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.fillRect(40, H - 14, W - 80, 4); ctx.fillStyle = fr > 0.25 ? "#9d7bff" : "#ff6a6a"; ctx.fillRect(40, H - 14, (W - 80) * fr, 4);
  });
  return { destroy: () => { stop(); api.handlers.down = api.handlers.move = api.handlers.up = undefined; } };
};
