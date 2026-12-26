import { TAU, Particles, clamp, drawRock, glow, rand, rockShape, runLoop, text, type Factory } from "./core";

const GOAL = 2600;
export const galaxyRunner: Factory = (canvas, api) => {
  const { W, H, input } = api;
  const cx = W / 2, cy = H * 0.46, RW = W * 0.4, RH = H * 0.34;
  const proj = (d: number) => 1 / (1 + d * 5);
  const ship = { x: 0, y: 0.35, tx: 0, ty: 0.35 };
  type A = { x: number; y: number; d: number; s: number; rot: number; vr: number; shape: number[]; kind: "rock" | "shield" };
  const objs: A[] = [];
  const streaks = Array.from({ length: 120 }, () => ({ a: rand(0, TAU), d: Math.random() }));
  const parts = new Particles();
  let hull = 3, dist = 0, speed = 0.34, spawn = 0.4, t = 0, inv = 0, flash = 0, ended = false, score = 0;
  const info = () => api.setInfo(`Hull ${"◆".repeat(hull)}${"◇".repeat(Math.max(0, 3 - hull))} · ${Math.round(dist)} / ${GOAL} m · Speed ${(speed * 100).toFixed(0)}`);
  api.setScore(0); info();

  const stop = runLoop(canvas, api, (dt, ctx) => {
    t += dt; if (inv > 0) inv -= dt; if (flash > 0) flash -= dt;
    if (!ended) {
      const kx = (input.right ? 1 : 0) - (input.left ? 1 : 0), ky = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      if (kx || ky) { ship.tx = clamp(ship.tx + kx * 2.2 * dt, -1.15, 1.15); ship.ty = clamp(ship.ty + ky * 2.2 * dt, -1, 1.1); }
      else if (input.pointerActive) { ship.tx = clamp((input.px - cx) / RW, -1.15, 1.15); ship.ty = clamp((input.py - cy) / RH - 0.1, -1, 1.1); }
      const ox = ship.x; ship.x += (ship.tx - ship.x) * Math.min(1, dt * 8); ship.y += (ship.ty - ship.y) * Math.min(1, dt * 8);
      void ox;
      speed = Math.min(1.05, 0.34 + dist / 4500);
      dist += speed * 260 * dt; score = Math.round(dist) + 0; api.setScore(score);
      spawn -= dt;
      if (spawn <= 0) {
        spawn = Math.max(0.12, 0.62 - dist / 5200) * rand(0.7, 1.2);
        const shield = Math.random() < 0.05;
        const tgt = Math.random() < 0.45;
        objs.push({ x: tgt ? ship.x + rand(-0.3, 0.3) : rand(-1.25, 1.25), y: tgt ? ship.y + rand(-0.3, 0.3) : rand(-1, 1.1), d: 1.2, s: shield ? 0.11 : rand(0.13, 0.3), rot: 0, vr: rand(-1.5, 1.5), shape: rockShape(), kind: shield ? "shield" : "rock" });
      }
      for (let i = objs.length - 1; i >= 0; i--) {
        const o = objs[i]; o.d -= speed * dt; o.rot += o.vr * dt;
        if (o.d < 0.05 && o.d > -0.12 && inv <= 0) {
          const dd = Math.hypot(o.x - ship.x, o.y - ship.y);
          if (dd < o.s + 0.08) {
            objs.splice(i, 1);
            if (o.kind === "shield") { hull = Math.min(3, hull + 1); api.sfx("collect"); parts.burst(cx + ship.x * RW, cy + ship.y * RH, "#3fe0d0", 20); info(); continue; }
            hull--; inv = 1.4; flash = 0.3; api.sfx("hit"); parts.burst(cx + ship.x * RW, cy + ship.y * RH, "#ff8a4c", 30, 260); info();
            if (hull <= 0) { ended = true; api.sfx("lose"); setTimeout(() => api.end(false, { title: "Hull Breached", lines: [`Distance flown: ${Math.round(dist)} m of ${GOAL} m`, "Asteroids come faster the farther you go."] }), 900); }
            continue;
          }
        }
        if (o.d < -0.2) objs.splice(i, 1);
      }
      if (dist >= GOAL && !ended) { ended = true; api.sfx("win"); score += hull * 200; api.setScore(score); setTimeout(() => api.end(true, { title: "Warp Gate Reached", lines: [`You threaded ${GOAL} m of asteroid field`, `Hull bonus: +${hull * 200}`, `Final score: ${score}`] }), 800); }
    }
    parts.update(dt);
    for (const s of streaks) { s.d += speed * dt * 0.8; if (s.d > 1.2) { s.d = 0.02; s.a = rand(0, TAU); } }

    // draw
    ctx.fillStyle = "#03040d"; ctx.fillRect(0, 0, W, H);
    const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, W * 0.7); bg.addColorStop(0, "#2a1560"); bg.addColorStop(0.4, "#120a30"); bg.addColorStop(1, "#02030a");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    glow(ctx, cx, cy, 130, "#9d7bff", 0.4);
    ctx.lineWidth = 1.3;
    for (const s of streaks) {
      const r1 = s.d * s.d * W * 0.75, r2 = (s.d + 0.05 + speed * 0.06) ** 2 * W * 0.75;
      ctx.strokeStyle = `rgba(200,215,255,${Math.min(1, s.d * 1.4) * 0.8})`;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(s.a) * r1, cy + Math.sin(s.a) * r1 * 0.8); ctx.lineTo(cx + Math.cos(s.a) * r2, cy + Math.sin(s.a) * r2 * 0.8); ctx.stroke();
    }
    // warp gate glimmer when near end
    if (dist > GOAL * 0.85) { const k = (dist - GOAL * 0.85) / (GOAL * 0.15); ctx.strokeStyle = `rgba(63,224,208,${k})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 20 + k * 40, 0, TAU); ctx.stroke(); }
    objs.slice().sort((a, b) => b.d - a.d).forEach((o) => {
      if (o.d < -0.15) return;
      const f = proj(Math.max(o.d, -0.1)), sx = cx + o.x * RW * f, sy = cy + o.y * RH * f, r = o.s * RW * f * 1.1;
      const alpha = clamp(1.2 - o.d, 0.15, 1);
      ctx.globalAlpha = alpha;
      if (o.kind === "shield") { glow(ctx, sx, sy, r * 3, "#3fe0d0", 0.9); ctx.strokeStyle = "#bff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, r * 1.2, 0, TAU); ctx.stroke(); text(ctx, "+", sx, sy, r * 1.5, "#bff", "center"); }
      else drawRock(ctx, sx, sy, r, o.rot, o.shape, "#a39ab6", "#2a2440");
      ctx.globalAlpha = 1;
    });
    // ship
    const sx = cx + ship.x * RW, sy = cy + ship.y * RH, tilt = clamp((ship.tx - ship.x) * 1.2, -0.6, 0.6);
    if (!(ended && hull <= 0) && (inv <= 0 || Math.floor(t * 16) % 2)) {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(tilt);
      glow(ctx, 0, 14, 28, "#3fe0d0", 0.55);
      ctx.fillStyle = "#e8ecff"; ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(26, 14); ctx.lineTo(8, 8); ctx.lineTo(0, 16); ctx.lineTo(-8, 8); ctx.lineTo(-26, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#9d7bff"; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(6, 6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    parts.draw(ctx);
    if (flash > 0) { ctx.fillStyle = `rgba(255,90,60,${flash})`; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(40, H - 16, W - 80, 4); ctx.fillStyle = "#3fe0d0"; ctx.fillRect(40, H - 16, (W - 80) * clamp(dist / GOAL, 0, 1), 4);
    text(ctx, "WARP GATE", W - 40, H - 30, 10, "rgba(255,255,255,.4)", "right");
  });
  return { destroy: stop };
};
