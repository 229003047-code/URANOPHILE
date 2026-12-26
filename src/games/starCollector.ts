import { TAU, Particles, bgGradient, clamp, drawRock, drawStars, glow, makeStars, rand, rockShape, runLoop, star5, text, type Factory } from "./core";

const GOAL = 40;
export const starCollector: Factory = (canvas, api) => {
  const { W, H, input } = api;
  const stars = makeStars(W, H, 90);
  const parts = new Particles();
  const ship = { x: W / 2, y: H * 0.78, vx: 0 };
  let lives = 3, score = 0, collected = 0, combo = 1, comboT = 0, inv = 0, t = 0, calm = 0, level = 1, flash = 0;
  type Pick = { x: number; y: number; life: number; gold: boolean; rot: number };
  type Ast = { x: number; y: number; vx: number; vy: number; r: number; rot: number; vr: number; shape: number[] };
  const picks: Pick[] = [], asts: Ast[] = [];
  let ended = false;

  const spawnStar = (gold = false) => {
    for (let i = 0; i < 20; i++) {
      const x = rand(50, W - 50), y = rand(60, H - 60);
      if (Math.hypot(x - ship.x, y - ship.y) > 140 || i === 19) { picks.push({ x, y, life: gold ? 5 : 8, gold, rot: 0 }); return; }
    }
  };
  const spawnAst = () => {
    const r = rand(20, 40), side = Math.floor(rand(0, 4));
    const x = side === 0 ? -r : side === 1 ? W + r : rand(0, W), y = side === 2 ? -r : side === 3 ? H + r : rand(0, H);
    const a = Math.atan2(rand(H * 0.2, H * 0.8) - y, rand(W * 0.2, W * 0.8) - x), sp = 55 + level * 16 + rand(0, 40);
    asts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r, rot: 0, vr: rand(-1, 1), shape: rockShape() });
  };
  for (let i = 0; i < 3; i++) spawnStar();
  for (let i = 0; i < 3; i++) spawnAst();

  const info = () => api.setInfo(`${"♥".repeat(lives)}${"♡".repeat(3 - lives)} · Stars ${collected}/${GOAL} · Level ${level} · x${combo}`);
  info(); api.setScore(0);

  const stop = runLoop(canvas, api, (dt, ctx) => {
    t += dt; if (inv > 0) inv -= dt; if (flash > 0) flash -= dt; if (comboT > 0) { comboT -= dt; if (comboT <= 0) { combo = 1; info(); } } if (calm > 0) calm -= dt;
    if (!ended) {
      const kx = (input.right ? 1 : 0) - (input.left ? 1 : 0), ky = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      if (kx || ky) { const m = Math.hypot(kx, ky); ship.x += (kx / m) * 400 * dt; ship.y += (ky / m) * 400 * dt; ship.vx = kx * 6; }
      else if (input.pointerActive) { const dx = input.px - ship.x; ship.x += dx * Math.min(1, dt * 9); ship.y += (input.py - 40 - ship.y) * Math.min(1, dt * 9); ship.vx = dx * 0.04; }
      else ship.vx *= 0.9;
      ship.x = clamp(ship.x, 20, W - 20); ship.y = clamp(ship.y, 30, H - 24);
      const slow = calm > 0 ? 0.35 : 1;
      for (const a of asts) {
        a.x += a.vx * dt * slow; a.y += a.vy * dt * slow; a.rot += a.vr * dt;
        if (a.x < a.r && a.vx < 0) a.vx *= -1; if (a.x > W - a.r && a.vx > 0) a.vx *= -1;
        if (a.y < a.r && a.vy < 0) a.vy *= -1; if (a.y > H - a.r && a.vy > 0) a.vy *= -1;
        if (inv <= 0 && Math.hypot(a.x - ship.x, a.y - ship.y) < a.r * 0.82 + 12) {
          lives--; inv = 1.6; flash = 0.25; combo = 1; parts.burst(ship.x, ship.y, "#ff8a4c", 24, 260); api.sfx("hit"); info();
          if (lives <= 0) { ended = true; api.sfx("lose"); parts.burst(ship.x, ship.y, "#ffd98a", 40, 320, 1.1); setTimeout(() => api.end(false, { title: "The Stars Went Quiet", lines: [`Stars collected: ${collected}/${GOAL}`, `Score: ${score}`, "Asteroids drift faster each level — stay in motion."] }), 900); }
        }
      }
      for (let i = picks.length - 1; i >= 0; i--) {
        const p = picks[i]; p.life -= dt; p.rot += dt * 1.4;
        if (p.life <= 0) { picks.splice(i, 1); spawnStar(); combo = 1; continue; }
        if (Math.hypot(p.x - ship.x, p.y - ship.y) < 30) {
          picks.splice(i, 1); combo = comboT > 0 ? Math.min(5, combo + 1) : 1; comboT = 2.4;
          score += (p.gold ? 50 : 10) * combo; collected++; if (p.gold) calm = 4.5;
          parts.burst(p.x, p.y, p.gold ? "#fff2a8" : "#ffd98a", 18, 200); api.sfx("collect");
          const nl = 1 + Math.floor(collected / 8); if (nl > level) { level = nl; spawnAst(); }
          spawnStar(Math.random() < 0.1);
          if (picks.length < 3) spawnStar();
          api.setScore(score); info();
          if (collected >= GOAL && !ended) { ended = true; api.sfx("win"); setTimeout(() => api.end(true, { title: "Starlight Complete", lines: [`All ${GOAL} stars gathered`, `Final score: ${score + lives * 100} (lives bonus +${lives * 100})`, "The constellations will remember your flight."] }), 700); score += lives * 100; api.setScore(score); }
        }
      }
    }
    parts.update(dt);
    // draw
    bgGradient(ctx, W, H); drawStars(ctx, stars, t, dt, 40, W, H);
    for (const p of picks) {
      const fade = p.life < 2 ? 0.4 + 0.6 * Math.abs(Math.sin(t * 10)) : 1;
      glow(ctx, p.x, p.y, p.gold ? 48 : 36, p.gold ? "#fff2a8" : "#ffc95a", 0.7 * fade);
      ctx.fillStyle = p.gold ? "#fff7c8" : "#ffd98a"; ctx.globalAlpha = fade; star5(ctx, p.x, p.y, p.gold ? 20 : 15, p.rot); ctx.fill(); ctx.globalAlpha = 1;
    }
    for (const a of asts) drawRock(ctx, a.x, a.y, a.r, a.rot, a.shape, calm > 0 ? "#88b8d8" : "#9a8fa8", "#3a3350");
    if (!ended || lives > 0) {
      if (inv <= 0 || Math.floor(t * 14) % 2) {
        ctx.save(); ctx.translate(ship.x, ship.y); ctx.rotate(clamp(ship.vx * 0.05, -0.4, 0.4));
        glow(ctx, 0, 16, 26, "#3fe0d0", 0.5 + 0.3 * Math.sin(t * 30));
        ctx.fillStyle = "#dfe6f5"; ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(14, 14); ctx.lineTo(0, 8); ctx.lineTo(-14, 14); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#9d7bff"; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(5, 4); ctx.lineTo(-5, 4); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }
    parts.draw(ctx);
    if (flash > 0) { ctx.fillStyle = `rgba(255,80,60,${flash * 1.2})`; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(40, H - 14, W - 80, 4);
    ctx.fillStyle = "#ffd98a"; ctx.fillRect(40, H - 14, (W - 80) * (collected / GOAL), 4);
    if (calm > 0) text(ctx, "Golden calm — asteroids slowed", W / 2, 28, 14, "#fff2a8", "center");
    void TAU;
  });
  return { destroy: stop };
};
