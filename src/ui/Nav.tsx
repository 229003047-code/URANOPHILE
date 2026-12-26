import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, Compass, Gauge, Info, Menu, Volume2, VolumeX, X } from "lucide-react";
import { NAV, RITUALS, useApp, type Quality, type View } from "../lib/app";
import { audio } from "../lib/audio";

const PHOTO_VIEWS: View[] = ["home", "moon", "beach", "galaxy", "dream", "wish", "daily", "universe"];
const NEXTQ: Record<Quality, Quality> = { low: "medium", medium: "high", high: "low" };

export default function Nav() {
  const { view, go, muted, toggleMute, quality, setQuality, setPhoto, found, portals } = useApp();
  const [open, setOpen] = useState(false);
  const active = (id: View) => view === id || (id === "arcade" && view === "arcade");
  const nav = (v: View) => { setOpen(false); if (v !== view) go(v); };

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-3 px-4 py-3 sm:px-8 sm:py-5">
        <button onClick={() => nav("home")} className="pointer-events-auto group flex items-center gap-3" aria-label="URANOPHILE home">
          <span className="relative h-7 w-7">
            <span className="absolute inset-0 rounded-full border border-white/70" />
            <span className="absolute inset-[5px] rounded-full bg-gradient-to-br from-[#dfe6f5] to-[#9d7bff] shadow-[0_0_14px_#9d7bff]" />
            <span className="absolute -right-1 top-0 h-2 w-2 rounded-full bg-[#3fe0d0] shadow-[0_0_8px_#3fe0d0]" />
          </span>
          <span className="font-display text-sm tracking-[0.4em] text-white/90 transition group-hover:text-white sm:text-base">URANOPHILE</span>
        </button>

        <nav className="glass pointer-events-auto hidden items-center gap-1 rounded-full px-2 py-1.5 min-[1340px]:flex">
          {NAV.map((n) => (
            <button key={n.id} onClick={() => nav(n.id)}
              className={`relative whitespace-nowrap rounded-full px-4 py-2 text-[11px] font-medium tracking-[0.2em] uppercase transition ${active(n.id) ? "text-white" : "text-white/55 hover:text-white"}`}>
              {active(n.id) && <motion.span layoutId="navpill" className="absolute inset-0 rounded-full bg-white/12 shadow-[0_0_20px_rgba(157,123,255,.4)]" />}
              <span className="relative">{n.label}</span>
            </button>
          ))}
        </nav>

        <div className="pointer-events-auto flex items-center gap-2">
          <button className="glass flex h-10 w-10 items-center justify-center rounded-full text-cyan-100/90 transition hover:text-white" onClick={() => { audio.sfx("click"); window.dispatchEvent(new Event("uranophile:open-explorer")); }} title="Explorer command centre" aria-label="Open explorer command centre">
            <Compass size={17} />
          </button>
          <button className="glass hidden h-10 w-10 items-center justify-center rounded-full text-white/80 transition hover:text-white sm:flex" onClick={() => { audio.sfx("click"); window.dispatchEvent(new Event("uranophile:open-about")); }} title="About URANOPHILE and reviews" aria-label="About URANOPHILE and reviews">
            <Info size={17} />
          </button>
          {PHOTO_VIEWS.includes(view) && (
            <button className="glass flex h-10 w-10 items-center justify-center rounded-full text-white/80 transition hover:text-white" onClick={() => setPhoto(true)} title="Cosmic Photo Mode" aria-label="Photo mode">
              <Camera size={17} />
            </button>
          )}
          <button className="glass flex h-10 items-center gap-1.5 rounded-full px-3 text-white/80 transition hover:text-white" onClick={() => { audio.sfx("click"); setQuality(NEXTQ[quality]); }} title="Graphics quality" aria-label="Graphics quality">
            <Gauge size={16} /><span className="hidden text-[10px] tracking-[0.2em] uppercase sm:inline">{quality}</span>
          </button>
          <button className="glass flex h-10 w-10 items-center justify-center rounded-full text-white/80 transition hover:text-white" onClick={() => { audio.sfx("click"); toggleMute(); }} title={muted ? "Unmute" : "Mute"} aria-label={muted ? "Unmute sound" : "Mute sound"}>
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <button className="glass flex h-10 w-10 items-center justify-center rounded-full text-white/80 transition hover:text-white" onClick={() => { audio.sfx("click"); setOpen(true); }} aria-label="Menu">
            <Menu size={18} />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}
            className="fixed inset-0 z-[60] overflow-y-auto thin-scroll"
            style={{ background: "radial-gradient(circle at 80% 10%, rgba(80,40,160,.55), rgba(2,3,10,.96) 60%)", backdropFilter: "blur(14px)" }}>
            <button onClick={() => { audio.sfx("click"); setOpen(false); }} className="glass fixed right-4 top-3 flex h-10 w-10 items-center justify-center rounded-full sm:right-8 sm:top-5" aria-label="Close menu"><X size={18} /></button>
            <div className="mx-auto grid max-w-5xl gap-10 px-6 pb-16 pt-24 md:grid-cols-2">
              <div>
                <div className="mb-4 font-display text-[11px] tracking-[0.4em] text-white/40 uppercase">Worlds</div>
                {NAV.map((n, i) => (
                  <motion.button key={n.id} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }}
                    onClick={() => nav(n.id)} className={`block w-full py-2 text-left font-display text-2xl tracking-[0.15em] uppercase transition hover:translate-x-2 hover:text-white sm:text-4xl ${active(n.id) ? "text-gradient" : "text-white/70"}`}>
                    <span className="mr-4 font-serif text-sm text-white/30">0{i + 1}</span>{n.label}
                  </motion.button>
                ))}
              </div>
              <div>
                <div className="mb-4 font-display text-[11px] tracking-[0.4em] text-white/40 uppercase">Cosmic Rituals</div>
                <div className="grid gap-3">
                  {RITUALS.map((r, i) => (
                    <motion.button key={r.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + 0.06 * i }}
                      onClick={() => nav(r.id)} className="glass group rounded-2xl p-4 text-left transition hover:bg-white/10">
                      <div className="flex items-center gap-3"><span className="h-2 w-2 rounded-full" style={{ background: r.color, boxShadow: `0 0 12px ${r.color}` }} />
                        <span className="font-display text-sm tracking-[0.2em] uppercase">{r.label}</span></div>
                      <div className="mt-1 font-serif text-base text-white/55">{r.blurb}</div>
                    </motion.button>
                  ))}
                </div>
                <button onClick={() => { setOpen(false); window.dispatchEvent(new Event("uranophile:open-explorer")); }} className="glass mt-6 flex w-full items-center justify-between rounded-2xl px-5 py-4 text-left transition hover:bg-white/10">
                  <span><span className="block font-display text-xs tracking-[.2em] text-cyan-200 uppercase">Explorer Command Centre</span><span className="mt-1 block font-serif text-base text-white/55">Your journey, discovery journal and sound settings.</span></span><Compass size={19} className="text-cyan-100"/>
                </button>
                <div className="glass mt-3 flex items-center justify-between rounded-2xl px-5 py-4 text-sm text-white/70">
                  <span>Discoveries <b className="ml-1 font-display text-[#ffd98a]">{found.length}</b></span>
                  <span>Secret portals <b className="ml-1 font-display text-[#3fe0d0]">{portals.length}/7</b></span>
                </div>
                <p className="mt-4 font-serif text-sm italic text-white/40">Tip: portals hide in every world — look for a faint swirling ring.</p>
                <button onClick={() => { setOpen(false); window.dispatchEvent(new Event("uranophile:open-about")); }} className="glass mt-5 flex w-full items-center justify-between rounded-2xl px-5 py-4 text-left transition hover:bg-white/10">
                  <span><span className="block font-display text-xs tracking-[.2em] text-[#d8c8ff] uppercase">About & Reviews</span><span className="mt-1 block font-serif text-base text-white/55">Explore the full feature guide and share feedback.</span></span><span className="text-xl text-white/60">↗</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
