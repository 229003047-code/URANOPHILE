import { TAU, Particles, bgGradient, clamp, drawStars, glow, makeStars, rand, runLoop, star5, text, type Factory } from "./core";

const TIME = 60, TARGET = 500;
export const meteorCatcher: Factory = (canvas, api) => {
  const { W, H, input } = api;
  const stars = makeStars(W, H, 100), parts = new Particles();
  const cat = { x: W / 2, w: 120 }; const CY = H - 52;
  type It = { x: number; y: number; vy: number; kind: "star" | "blue" | "meteor" | "heart"; r: number; rot: number; vr: number; wob: number };
  const items: It[] = [];
  let lives = 3, score = 0, combo = 1, caught = 0, time = TIME, spawn = 0.4, el = 0, flash = 0, ended = false, t = 0, popups: { x: number; y: number; s: string; l: number; c: string }[] = [];
  const info = () => api.setInfo(`${"♥".repeat(lives)}${"♡".repeat(Math.max(0, 3 - lives))} · ${Math.ceil(time)}s · Goal ${TARGET} · x${combo}`);
  api.setScore(0); info();

  const stop = runLoop(canvas, api, (dt, ctx) => {
    t += dt;
    if (flash > 0) flash -= dt;
    if (!ended) {
      el += dt; time -= dt;
      const kx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (kx) cat.x += kx * 620 * dt; else if (input.pointerActive) cat.x += (input.px - cat.x) * Math.min(1, dt * 14);
      cat.x = clamp(cat.x, cat.w / 2, W - cat.w / 2);
      spawn -= dt;
      if (spawn <= 0) {
        spawn = Math.max(0.26, 0.8 - el / 100) * rand(0.7, 1.2);
        const r = Math.random(), mp = Math.min(0.42, 0.26 + el / 280);
        const kind = r < mp ? "meteor" : r < mp + 0.03 ? "heart" : r < mp + 0.16 ? "blue" : "star";
        items.push({ x: rand(40, W - 40), y: -30, vy: 150 + el * 3 + rand(0, 80) + (kind === "blue" ? 60 : 0), kind, r: kind === "meteor" ? rand(18, 28) : 15, rot: 0, vr: rand(-2, 2), wob: rand(0, TAU) });
      }
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i]; it.y += it.vy * dt; it.rot += it.vr * dt; if (it.kind === "blue") it.x += Math.sin(t * 3 + it.wob) * 60 * dt;
        const hit = it.y > CY - 14 && it.y < CY + 20 && Math.abs(it.x - cat.x) < cat.w / 2 + it.r * 0.5;
        if (hit) {
          items.splice(i, 1);
          if (it.kind === "meteor") { lives--; combo = 1; flash = 0.3; api.sfx("hit"); parts.burst(it.x, it.y, "#ff6a3a", 30, 260); info(); if (lives <= 0) { ended = true; api.sfx("lose"); setTimeout(() => api.end(false, { title: "The Sky Fell", lines: [`Score: ${score} / ${TARGET} needed`, `Stars caught: ${caught}`, "Meteors glow orange — slip aside!"] }), 800); } }
          else if (it.kind === "heart") { lives = Math.min(3, lives + 1); api.sfx("collect"); parts.burst(it.x, it.y, "#ff9ed2", 20); popups.push({ x: it.x, y: it.y, s: "+♥", l: 1, c: "#ff9ed2" }); info(); }
          else { const pts = (it.kind === "blue" ? 30 : 10) * combo; score += pts; caught++; combo = Math.min(5, combo + 1); api.sfx("collect"); parts.burst(it.x, it.y, it.kind === "blue" ? "#8fc8ff" : "#ffd98a", 16, 190); popups.push({ x: it.x, y: it.y - 10, s: `+${pts}`, l: 1, c: "#fff" }); api.setScore(score); info(); }
        } else if (it.y > H + 30) {
          items.splice(i, 1); if (it.kind === "star" || it.kind === "blue") { if (combo > 1) { combo = 1; info(); } }
        }
      }
      if (time <= 0) {
        ended = true;
        if (score >= TARGET) { api.sfx("win"); score += lives * 100; api.setScore(score); setTimeout(() => api.end(true, { title: "Stargazer", lines: [`You caught ${caught} stars`, `Lives bonus: +${lives * 100}`, `Final score: ${score}`] }), 600); }
        else { api.sfx("lose"); setTimeout(() => api.end(false, { title: "Time's Up", lines: [`Score ${score} — you needed ${TARGET}`, `Stars caught: ${caught}`, "Chain catches to build a bigger combo."] }), 600); }
      }
    }
    parts.update(dt); popups.forEach((p) => { p.y -= 40 * dt; p.l -= dt; }); popups = popups.filter((p) => p.l > 0);

    bgGradient(ctx, W, H, "#0a0c30", "#2a1259", "#10081f"); drawStars(ctx, stars, t, dt, 14, W, H);
    // moon on horizon
    glow(ctx, W * 0.15, H * 0.82, 160, "#8fa8ff", 0.25);
    const hg = ctx.createLinearGradient(0, H - 40, 0, H); hg.addColorStop(0, "rgba(63,224,208,0)"); hg.addColorStop(1, "rgba(63,224,208,.18)"); ctx.fillStyle = hg; ctx.fillRect(0, H - 80, W, 80);
    for (const it of items) {
      if (it.kind === "meteor") {
        glow(ctx, it.x, it.y, it.r * 3.2, "#ff6a2a", 0.8);
        const g = ctx.createLinearGradient(it.x, it.y - it.r * 4, it.x, it.y); g.addColorStop(0, "rgba(255,120,40,0)"); g.addColorStop(1, "rgba(255,160,60,.7)"); ctx.fillStyle = g; ctx.fillRect(it.x - it.r * 0.7, it.y - it.r * 4, it.r * 1.4, it.r * 4);
        ctx.fillStyle = "#3a1e18"; ctx.beginPath(); for (let k = 0; k < 9; k++) { const a = it.rot + (k / 9) * TAU, m = 0.8 + ((k * 7) % 5) * 0.07; ctx[k ? "lineTo" : "moveTo"](it.x + Math.cos(a) * it.r * m, it.y + Math.sin(a) * it.r * m); } ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#ff9a4a"; ctx.lineWidth = 2; ctx.stroke();
      } else if (it.kind === "heart") { glow(ctx, it.x, it.y, 34, "#ff7ac0", 0.7); text(ctx, "♥", it.x, it.y, 28, "#ffb0d8", "center"); }
      else { glow(ctx, it.x, it.y, 34, it.kind === "blue" ? "#6aa8ff" : "#ffc95a", 0.7); ctx.fillStyle = it.kind === "blue" ? "#cfe4ff" : "#ffe9a8"; star5(ctx, it.x, it.y, it.kind === "blue" ? 18 : 15, it.rot); ctx.fill(); }
    }
    // catcher bowl
    glow(ctx, cat.x, CY + 6, cat.w * 0.8, "#3fe0d0", 0.28);
    ctx.save(); ctx.translate(cat.x, CY); ctx.shadowColor = "#3fe0d0"; ctx.shadowBlur = 18;
    const bg = ctx.createLinearGradient(0, -6, 0, 26); bg.addColorStop(0, "#dffcff"); bg.addColorStop(1, "#4a8ad8");
    ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(-cat.w / 2, -8); ctx.quadraticCurveTo(-cat.w / 2 + 8, 30, 0, 30); ctx.quadraticCurveTo(cat.w / 2 - 8, 30, cat.w / 2, -8); ctx.quadraticCurveTo(0, 4, -cat.w / 2, -8); ctx.fill();
    ctx.restore();
    parts.draw(ctx);
    popups.forEach((p) => text(ctx, p.s, p.x, p.y, 18, p.c, "center"));
    if (flash > 0) { ctx.fillStyle = `rgba(255,90,40,${flash * 1.3})`; ctx.fillRect(0, 0, W, H); }
    const frac = clamp(time / TIME, 0, 1);
    ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.fillRect(40, 18, W - 80, 4); ctx.fillStyle = frac > 0.25 ? "#9d7bff" : "#ff6a6a"; ctx.fillRect(40, 18, (W - 80) * frac, 4);
    ctx.fillStyle = "#ffd98a"; ctx.fillRect(40 + (W - 80) * 0, 26, (W - 80) * clamp(score / TARGET, 0, 1), 3);
  });
  return { destroy: stop };
};
