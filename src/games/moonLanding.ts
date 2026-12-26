import { TAU, Particles, bgGradient, clamp, glow, makeStars, rand, runLoop, text, drawStars, type Factory } from "./core";

export const moonLanding: Factory = (canvas, api, opts) => {
  const { W, H, input } = api;
  const level = opts.level, base = opts.score;
  const stars = makeStars(W, H, 80), parts = new Particles();
  const G = 15 + level * 2.5, THRUST = 46, ROT = 2.3, BURN = 10 + level * 1.5;
  // terrain
  const N = 64, pts: { x: number; y: number }[] = [];
  const rough = 16 + level * 12;
  let y = H * 0.82;
  for (let i = 0; i <= N; i++) { y = clamp(y + rand(-1, 1) * rough * 0.7, H * 0.66, H * 0.93); pts.push({ x: (i / N) * W, y }); }
  const padW = Math.max(46, 100 - level * 10);
  const pads: { a: number; b: number; mult: number }[] = [];
  const mkPad = (cx: number, w: number, mult: number) => {
    const ia = Math.round(((cx - w / 2) / W) * N), ib = Math.round(((cx + w / 2) / W) * N);
    const py = pts[ia].y; for (let i = ia; i <= ib; i++) pts[i].y = py;
    pads.push({ a: pts[ia].x, b: pts[ib].x, mult });
  };
  const c1 = rand(W * 0.18, W * 0.42), c2 = rand(W * 0.62, W * 0.85);
  const flip = Math.random() < 0.5;
  mkPad(flip ? c1 : c2, padW, 1); mkPad(flip ? c2 : c1, padW * 0.62, 3);
  const ground = (x: number) => { const f = clamp(x, 0, W - 0.01) / W * N, i = Math.floor(f), t = f - i; return pts[i].y * (1 - t) + pts[i + 1].y * t; };
  const craters = Array.from({ length: 14 }, () => ({ x: rand(0, W), y: rand(H * 0.9, H), r: rand(10, 36) }));

  const L = { x: rand(W * 0.2, W * 0.8), y: 50, vx: rand(-30, 30), vy: 0, a: rand(-0.4, 0.4), fuel: 100 };
  let ended = false, t = 0, thrusting = false, boom = false;
  api.setScore(base);
  const info = () => api.setInfo(`Level ${level}/5 · Fuel ${Math.round(L.fuel)}%`);
  info();

  const finish = (ok: boolean, title: string, lines: string[], next = false) => { ended = true; setTimeout(() => api.end(ok, { title, lines, next }), ok ? 900 : 1000); };

  const stop = runLoop(canvas, api, (dt, ctx) => {
    t += dt;
    if (!ended) {
      if (input.left) L.a -= ROT * dt; if (input.right) L.a += ROT * dt;
      thrusting = (input.up || input.action) && L.fuel > 0;
      if (thrusting) { L.vx += Math.sin(L.a) * THRUST * dt; L.vy -= Math.cos(L.a) * THRUST * dt; L.fuel = Math.max(0, L.fuel - BURN * dt); if (Math.random() < 0.6) parts.burst(L.x - Math.sin(L.a) * 18, L.y + Math.cos(L.a) * 18, "#ffb36a", 1, 120, 0.4); }
      L.vy += G * dt; L.x += L.vx * dt; L.y += L.vy * dt;
      if (L.x < 10) { L.x = 10; L.vx = Math.abs(L.vx) * 0.3; } if (L.x > W - 10) { L.x = W - 10; L.vx = -Math.abs(L.vx) * 0.3; }
      if (L.y < 16) { L.y = 16; if (L.vy < 0) L.vy = 0; }
      const foot = L.y + 17;
      const gl = ground(L.x - 9), gr = ground(L.x + 9);
      if (foot >= Math.min(gl, gr, ground(L.x))) {
        const pad = pads.find((p) => L.x - 9 >= p.a - 2 && L.x + 9 <= p.b + 2);
        const vy = L.vy, vx = Math.abs(L.vx), ang = Math.abs(((L.a + Math.PI) % TAU + TAU) % TAU - Math.PI);
        if (pad && vy <= 44 && vx <= 30 && ang <= 0.3) {
          L.y = ground(L.x) - 17; L.vx = L.vy = 0; api.sfx("win");
          const gain = Math.round((100 * level + L.fuel * 3 + (1 - Math.min(1, vy / 44)) * 120) * pad.mult);
          api.setScore(base + gain); parts.burst(L.x, L.y + 16, "#3fe0d0", 30, 160, 1);
          finish(true, level >= 5 ? "Mission Complete" : "Touchdown!", [`Landing score: +${gain}${pad.mult > 1 ? ` (×${pad.mult} bonus pad!)` : ""}`, `Fuel left: ${Math.round(L.fuel)}%`, level >= 5 ? "You mastered the Sea of Tranquility." : `Next: Level ${level + 1} — stronger gravity, smaller pads.`], level < 5);
        } else {
          boom = true; api.sfx("hit"); api.sfx("lose"); parts.burst(L.x, L.y, "#ff8a4c", 60, 320, 1.3, 3); parts.burst(L.x, L.y, "#fff2a8", 30, 200, 0.9);
          const why = !pad ? "You missed the landing pad." : vy > 44 ? `Too fast: ${Math.round(vy)} px/s vertical (max 44).` : vx > 30 ? `Too much sideways drift: ${Math.round(vx)} (max 30).` : "The lander wasn't upright.";
          finish(false, "Crash Landing", [why, `Level ${level}`, "Tip: tilt to cancel drift, then thrust gently."]);
        }
      }
      if (!ended && L.fuel <= 0 && Math.random() < 0.0) finish(false, "Out of fuel", []);
      info();
    }
    parts.update(dt);

    // draw
    bgGradient(ctx, W, H, "#02030a", "#0a0f2a", "#0a0a14"); drawStars(ctx, stars, t, dt, 2, W, H);
    // earth
    const eg = ctx.createRadialGradient(W * 0.84, H * 0.16, 2, W * 0.84, H * 0.16, 44);
    eg.addColorStop(0, "#8fd0ff"); eg.addColorStop(0.6, "#2a62c0"); eg.addColorStop(1, "#0b1e50");
    glow(ctx, W * 0.84, H * 0.16, 90, "#3a7cff", 0.35); ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(W * 0.84, H * 0.16, 40, 0, TAU); ctx.fill();
    // terrain
    const tg = ctx.createLinearGradient(0, H * 0.6, 0, H); tg.addColorStop(0, "#b9b6c4"); tg.addColorStop(1, "#44424f");
    ctx.fillStyle = tg; ctx.beginPath(); ctx.moveTo(0, H); pts.forEach((p) => ctx.lineTo(p.x, p.y)); ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? "lineTo" : "moveTo"](p.x, p.y)); ctx.stroke();
    ctx.fillStyle = "rgba(0,0,0,.18)"; craters.forEach((c) => { ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * 0.28, 0, 0, TAU); ctx.fill(); });
    pads.forEach((p) => {
      const py = ground(p.a + 1);
      ctx.fillStyle = p.mult > 1 ? "#ffd98a" : "#3fe0d0"; ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 14; ctx.fillRect(p.a, py - 3, p.b - p.a, 5); ctx.shadowBlur = 0;
      text(ctx, `×${p.mult}`, (p.a + p.b) / 2, py + 16, 13, ctx.fillStyle as string, "center");
      for (let k = 0; k < 2; k++) { const px = k ? p.b : p.a; ctx.fillStyle = Math.floor(t * 3) % 2 ? "#ff6a6a" : "#ffb0b0"; ctx.fillRect(px - 1.5, py - 14, 3, 12); }
    });
    // lander
    if (!boom) {
      ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(L.a);
      if (thrusting) { const fl = 14 + Math.random() * 12; const fg = ctx.createLinearGradient(0, 10, 0, 10 + fl); fg.addColorStop(0, "#fff2a8"); fg.addColorStop(0.5, "#ff9a3a"); fg.addColorStop(1, "rgba(255,80,0,0)"); ctx.fillStyle = fg; ctx.beginPath(); ctx.moveTo(-6, 10); ctx.lineTo(6, 10); ctx.lineTo(0, 10 + fl); ctx.fill(); }
      ctx.strokeStyle = "#cfd5e4"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-8, 8); ctx.lineTo(-16, 17); ctx.moveTo(8, 8); ctx.lineTo(16, 17); ctx.moveTo(-20, 17); ctx.lineTo(-12, 17); ctx.moveTo(12, 17); ctx.lineTo(20, 17); ctx.stroke();
      ctx.fillStyle = "#d3a53b"; ctx.beginPath(); ctx.roundRect(-11, -2, 22, 12, 3); ctx.fill();
      ctx.fillStyle = "#eef1f8"; ctx.beginPath(); ctx.arc(0, -6, 11, 0, TAU); ctx.fill();
      ctx.fillStyle = "#2a3a6a"; ctx.beginPath(); ctx.arc(0, -6, 6, 0, TAU); ctx.fill();
      ctx.restore();
    }
    parts.draw(ctx);
    // HUD
    const vy = L.vy, vx = L.vx; const okY = Math.abs(vy) <= 44, okX = Math.abs(vx) <= 30;
    ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(20, 20, 140, 8); ctx.fillStyle = L.fuel > 25 ? "#3fe0d0" : "#ff6a6a"; ctx.fillRect(20, 20, 1.4 * L.fuel, 8);
    text(ctx, "FUEL", 20, 42, 11, "rgba(255,255,255,.55)");
    text(ctx, `V ${vy > 0 ? "↓" : "↑"} ${Math.abs(Math.round(vy))}`, 20, 64, 14, okY ? "#3fe0d0" : "#ff8a6a");
    text(ctx, `H ${vx > 0 ? "→" : "←"} ${Math.abs(Math.round(vx))}`, 20, 84, 14, okX ? "#3fe0d0" : "#ff8a6a");
    text(ctx, `ALT ${Math.max(0, Math.round(ground(L.x) - L.y - 17))}`, 20, 104, 14, "rgba(255,255,255,.7)");
    text(ctx, "Land softly on a glowing pad · tilt ≤ 17°", W / 2, 22, 13, "rgba(255,255,255,.4)", "center");
  });
  return { destroy: stop };
};
