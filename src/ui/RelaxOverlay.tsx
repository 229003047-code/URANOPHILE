import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import { useApp } from "../lib/app";

const LINES = ["Breathe in…", "Hold…", "Let it go…", "Rest here."];

export default function RelaxOverlay({ tone = "#9fd4ff" }: { tone?: string }) {
  const { setRelax } = useApp();
  const [i, setI] = useState(0);
  const [secs, setSecs] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % 4), 2500); const s = setInterval(() => setSecs((x) => x + 1), 1000); return () => { clearInterval(t); clearInterval(s); }; }, []);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 2 }} className="pointer-events-none absolute inset-0 z-30">
      <div className="absolute inset-x-0 bottom-[14%] flex flex-col items-center">
        <div className="relative flex h-28 w-28 items-center justify-center">
          <div className="absolute inset-0 rounded-full border" style={{ borderColor: tone, boxShadow: `0 0 50px ${tone}66, inset 0 0 40px ${tone}33`, animation: "breathe 10s ease-in-out infinite" }} />
          <div className="absolute inset-6 rounded-full" style={{ background: `radial-gradient(circle, ${tone}55, transparent 70%)`, animation: "breathe 10s ease-in-out infinite" }} />
        </div>
        <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-6 font-serif text-2xl italic tracking-wide text-white/85">{LINES[i]}</motion.div>
        <div className="mt-2 text-[10px] tracking-[0.4em] text-white/40 uppercase">{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")} of calm</div>
      </div>
      <button onClick={() => setRelax(false)} className="glass pointer-events-auto absolute right-5 top-5 flex items-center gap-2 rounded-full px-4 py-2 text-[10px] tracking-[0.3em] uppercase text-white/70 hover:text-white sm:right-8 sm:top-8"><X size={14} /> Leave relaxation</button>
    </motion.div>
  );
}
