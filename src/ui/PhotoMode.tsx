import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Download, X } from "lucide-react";
import { useApp } from "../lib/app";
import { audio } from "../lib/audio";

const FILTERS: Record<string, string> = {
  Natural: "none",
  Dreamy: "saturate(1.3) contrast(1.05) brightness(1.08) hue-rotate(-8deg)",
  Noir: "grayscale(1) contrast(1.25)",
  Golden: "sepia(.45) saturate(1.5) contrast(1.05) brightness(1.05)",
  Frost: "saturate(.9) hue-rotate(25deg) brightness(1.05) contrast(1.1)",
};

export default function PhotoMode() {
  const { photo, setPhoto } = useApp();
  const [filter, setFilter] = useState("Natural");
  const [flash, setFlash] = useState(false);
  const [shot, setShot] = useState<string | null>(null);

  const capture = () => {
    const src = document.querySelector("canvas") as HTMLCanvasElement | null;
    if (!src) return;
    const out = document.createElement("canvas");
    out.width = src.width; out.height = src.height;
    const c = out.getContext("2d")!;
    c.filter = FILTERS[filter];
    c.drawImage(src, 0, 0);
    c.filter = "none";
    const g = c.createRadialGradient(out.width / 2, out.height / 2, out.height * 0.35, out.width / 2, out.height / 2, out.height * 0.95);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.45)");
    c.fillStyle = g; c.fillRect(0, 0, out.width, out.height);
    const fs = Math.max(14, out.width / 70);
    c.font = `500 ${fs}px Cinzel, serif`; c.fillStyle = "rgba(255,255,255,.75)"; c.textAlign = "right";
    (c as any).letterSpacing = `${fs * 0.4}px`;
    c.fillText("URANOPHILE", out.width - fs * 1.5, out.height - fs * 1.5);
    setShot(out.toDataURL("image/jpeg", 0.92));
    setFlash(true); setTimeout(() => setFlash(false), 350);
    audio.sfx("click");
  };

  return (
    <>
      <AnimatePresence>
        {photo && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pointer-events-none fixed inset-0 z-[55]">
            {/* rule-of-thirds grid */}
            <div className="absolute inset-4 border border-white/15 sm:inset-8">
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/10" /><div className="absolute inset-y-0 left-2/3 w-px bg-white/10" />
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/10" /><div className="absolute inset-x-0 top-2/3 h-px bg-white/10" />
            </div>
            <div className="glass-dark absolute left-1/2 top-5 -translate-x-1/2 rounded-full px-5 py-2 text-[11px] tracking-[0.3em] uppercase text-white/70">Cosmic Photo Mode · drag to frame · scroll to zoom</div>
            <button onClick={() => setPhoto(false)} className="glass pointer-events-auto absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-full sm:right-10 sm:top-10" aria-label="Exit photo mode"><X size={18} /></button>
            <div className="safe-b pointer-events-auto absolute inset-x-0 bottom-6 flex flex-col items-center gap-4 sm:bottom-10">
              <div className="glass-dark flex max-w-[94vw] gap-1 overflow-x-auto rounded-full p-1.5 thin-scroll">
                {Object.keys(FILTERS).map((f) => (
                  <button key={f} onClick={() => setFilter(f)} className={`chip shrink-0 rounded-full px-4 py-1.5 text-[11px] tracking-[0.2em] uppercase ${filter === f ? "active" : ""}`}>{f}</button>
                ))}
              </div>
              <button onClick={capture} aria-label="Take photo" className="group flex h-[72px] w-[72px] items-center justify-center rounded-full border-2 border-white/80 transition hover:scale-105 active:scale-95">
                <span className="h-[56px] w-[56px] rounded-full bg-white shadow-[0_0_30px_rgba(255,255,255,.6)] transition group-hover:bg-[#dfe6ff]" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>{flash && <motion.div initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} className="pointer-events-none fixed inset-0 z-[95] bg-white" />}</AnimatePresence>
      <AnimatePresence>
        {shot && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[96] flex flex-col items-center justify-center gap-5 bg-black/85 p-5 backdrop-blur-md">
            <motion.img initial={{ scale: 0.9, rotate: -2 }} animate={{ scale: 1, rotate: 0 }} src={shot} alt="Captured cosmic scene" className="max-h-[70vh] max-w-full rounded-lg border-[10px] border-white/90 shadow-[0_0_80px_rgba(157,123,255,.45)]" />
            <div className="flex gap-3">
              <a href={shot} download={`uranophile-${Date.now()}.jpg`} className="btn-glow flex items-center gap-2 rounded-full px-6 py-3 text-xs"><Download size={15} /> Save</a>
              <button onClick={() => setShot(null)} className="btn-glow rounded-full px-6 py-3 text-xs">Keep shooting</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
