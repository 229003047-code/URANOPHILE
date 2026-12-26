import { useEffect, useState } from "react";

const MSGS = ["Aligning the stars", "Warming the moonlight", "Tuning the tides", "Waking the nebulae", "Folding space"];

export default function Loader() {
  const [i, setI] = useState(0);
  useEffect(() => { const t = setInterval(() => setI((x) => (x + 1) % MSGS.length), 1100); return () => clearInterval(t); }, []);
  return (
    <div className="absolute inset-0 z-[80] flex flex-col items-center justify-center gap-8" style={{ background: "radial-gradient(circle at 50% 45%, #140c33 0%, #02030a 70%)" }}>
      <div className="loader-ring" />
      <div className="text-center">
        <div className="font-display text-2xl tracking-[0.5em] text-white/90 sm:text-3xl">URANOPHILE</div>
        <div className="mt-3 font-serif text-lg italic text-white/50" style={{ animation: "pulseGlow 2s infinite" }}>{MSGS[i]}…</div>
      </div>
    </div>
  );
}
