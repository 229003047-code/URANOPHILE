import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Activity, Award, BookOpen, Bookmark, Check, ChevronRight, Compass, Headphones, MapPin, Rocket, Search, SlidersHorizontal, Sparkles, Star, Volume2, X } from "lucide-react";
import { loadJSON, saveJSON, useApp, type Quality, type View } from "../lib/app";
import { audio } from "../lib/audio";

type Tab = "overview" | "journal" | "sound" | "performance";
type FieldNote = { id: string; text: string; createdAt: string };
const VIEW_NAMES: Record<string, string> = {
  home: "Universe Gateway", moon: "Moon World", beach: "Sunset Paradise", galaxy: "Galaxy Explorer",
  dream: "Dreamscape", arcade: "Cosmic Arcade", wish: "Wish Upon a Star", constellation: "Constellation Creator",
  daily: "Daily Cosmic Surprise", universe: "My Universe",
};
const DISCOVERY_NAMES = (id: string) => id.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function ExplorerCenter() {
  const { found, portals, visited, go, quality, setQuality } = useApp();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<string[]>(() => loadJSON("uranophile.journal.favorites.v36", []));
  const [notes, setNotes] = useState<FieldNote[]>(() => loadJSON("uranophile.journal.notes.v36", []));
  const [noteDraft, setNoteDraft] = useState("");
  const [introVolume, setIntroVolume] = useState(() => loadJSON("uranophile.audio.intro.v38", 0.38));
  const [ambienceVolume, setAmbienceVolume] = useState(() => loadJSON("uranophile.audio.ambience.v38", 0.72));
  const [sfxVolume, setSfxVolume] = useState(() => loadJSON("uranophile.audio.sfx.v38", 0.38));
  const profile = loadJSON<{ name?: string; kind?: string; ship?: string; color?: string }>("uranophile.explorer", {});
  const missions = loadJSON<Record<string, unknown>>("uranophile.missions.v22", {});
  const achievements = loadJSON<string[]>("uranophile.achievements.v22", []);
  const systems = loadJSON<unknown[]>("uranophile.systems", []);

  useEffect(() => {
    const handler = () => { setOpen(true); setTab("overview"); };
    window.addEventListener("uranophile:open-explorer", handler);
    return () => window.removeEventListener("uranophile:open-explorer", handler);
  }, []);
  useEffect(() => {
    const restore = () => { setFavorites(loadJSON("uranophile.journal.favorites.v36", [])); setNotes(loadJSON("uranophile.journal.notes.v36", [])); setIntroVolume(loadJSON("uranophile.audio.intro.v38", 0.38)); setAmbienceVolume(loadJSON("uranophile.audio.ambience.v38", 0.72)); setSfxVolume(loadJSON("uranophile.audio.sfx.v38", 0.38)); };
    window.addEventListener("uranophile:restore-local-state", restore);
    return () => window.removeEventListener("uranophile:restore-local-state", restore);
  }, []);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [open]);
  useEffect(() => { saveJSON("uranophile.journal.favorites.v36", favorites); }, [favorites]);
  useEffect(() => { saveJSON("uranophile.journal.notes.v36", notes); }, [notes]);
  useEffect(() => { audio.setIntroVolume(introVolume); saveJSON("uranophile.audio.intro.v38", introVolume); }, [introVolume]);
  useEffect(() => { audio.setAmbienceVolume(ambienceVolume); saveJSON("uranophile.audio.ambience.v38", ambienceVolume); }, [ambienceVolume]);
  useEffect(() => { audio.setSfxVolume(sfxVolume); saveJSON("uranophile.audio.sfx.v38", sfxVolume); }, [sfxVolume]);

  const discoveryItems = useMemo(() => found.map((id) => ({ id, title: DISCOVERY_NAMES(id) })), [found]);
  const filtered = discoveryItems.filter((item) => item.title.toLowerCase().includes(query.toLowerCase()));
  const completedMissions = Object.entries(missions).filter(([key, value]) => key !== "crystals" && key !== "lifeforms" && value === true).length
    + (Number(missions.crystals) >= 3 ? 1 : 0) + (Number(missions.lifeforms) >= 2 ? 1 : 0);
  const addNote = () => {
    const text = noteDraft.trim();
    if (!text) return;
    setNotes((old) => [{ id: `${Date.now()}`, text, createdAt: new Date().toISOString() }, ...old].slice(0, 60));
    setNoteDraft(""); audio.sfx("found");
  };
  const toggleFavorite = (id: string) => setFavorites((old) => old.includes(id) ? old.filter((x) => x !== id) : [...old, id]);
  const openWorld = (view: View) => { setOpen(false); go(view); };
  const qualityOptions: Quality[] = ["low", "medium", "high"];

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[85] flex items-center justify-center overflow-y-auto bg-[#02030a]/80 p-3 backdrop-blur-xl sm:p-6"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <motion.section role="dialog" aria-modal="true" aria-label="Explorer command centre" className="explorer-center relative my-auto w-full max-w-5xl overflow-hidden rounded-[2rem] border border-white/15 bg-[#080b1c]/95 shadow-[0_30px_120px_rgba(0,0,0,.65)]"
            initial={{ opacity: 0, y: 24, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 14, scale: .98 }} transition={{ duration: .28 }}>
            <div className="explorer-center-grid pointer-events-none absolute inset-0" />
            <div className="relative flex items-start justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-8 sm:py-6">
              <div><div className="flex items-center gap-2 text-[9px] tracking-[.35em] text-cyan-200/70 uppercase"><Compass size={13}/> Personal navigation system · V35–V39</div>
                <h2 className="mt-2 font-display text-xl tracking-[.12em] text-white sm:text-3xl">EXPLORER COMMAND CENTRE</h2>
                <p className="mt-1 font-serif text-sm text-white/50">Your journey, discoveries and universe settings — in one place.</p></div>
              <button onClick={() => setOpen(false)} className="glass flex h-10 w-10 shrink-0 items-center justify-center rounded-full" aria-label="Close explorer centre"><X size={18}/></button>
            </div>
            <div className="relative grid md:grid-cols-[220px_1fr]">
              <aside className="flex gap-2 overflow-x-auto border-b border-white/10 p-3 md:flex-col md:border-b-0 md:border-r md:p-4">
                {([
                  ["overview", Compass, "Overview"], ["journal", BookOpen, "Discovery journal"], ["sound", Headphones, "Sound studio"], ["performance", SlidersHorizontal, "Performance"],
                ] as const).map(([id, Icon, label]) => <button key={id} onClick={() => setTab(id)} className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left text-[10px] tracking-[.12em] uppercase transition ${tab === id ? "bg-violet-400/15 text-white ring-1 ring-violet-300/30" : "text-white/50 hover:bg-white/5 hover:text-white"}`}><Icon size={16}/>{label}</button>)}
                <div className="mt-auto hidden rounded-2xl border border-white/10 bg-white/[.035] p-4 md:block"><div className="text-[9px] tracking-[.22em] text-white/35 uppercase">Journal entries</div><div className="mt-2 font-display text-xl text-cyan-100">{found.length + portals.length + notes.length}</div><p className="mt-2 text-[10px] text-white/40">Discoveries, portals and field notes.</p></div>
              </aside>
              <main className="relative max-h-[68vh] min-h-[390px] overflow-y-auto p-4 sm:p-7">
                {tab === "overview" && <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-gradient-to-br from-violet-400/10 via-white/[.035] to-cyan-300/5 p-5">
                    <div className="flex items-center gap-4"><div className="relative grid h-16 w-16 place-items-center rounded-full border border-violet-200/30 bg-violet-300/10 text-violet-100 shadow-[0_0_35px_rgba(157,123,255,.2)]"><Rocket size={27}/><span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-emerald-300 shadow-[0_0_12px_#6ee7b7]"/></div><div><div className="text-[9px] tracking-[.28em] text-white/40 uppercase">Welcome back, explorer</div><div className="mt-1 font-display text-xl text-white">{profile.name || "Stargazer"}</div><div className="mt-1 text-xs text-white/45">{(profile.kind || "astronaut").toUpperCase()} · {(profile.ship || "scout").toUpperCase()} CLASS SHIP</div></div></div>
                    <button onClick={() => openWorld("universe")} className="btn-glow flex items-center gap-2 rounded-full px-5 py-3 text-[9px] tracking-[.18em] uppercase">Open My Universe <ChevronRight size={14}/></button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {[[MapPin, visited.length, "Worlds visited"], [Sparkles, found.length, "Discoveries"], [Compass, portals.length, "Secret portals"], [Award, achievements.length, "Achievements"]].map(([Icon, value, label]: any) => <div key={label} className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><Icon size={17} className="text-cyan-200"/><div className="mt-3 font-display text-2xl">{value}</div><div className="mt-1 text-[9px] tracking-[.13em] text-white/40 uppercase">{label}</div></div>)}
                  </div>
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-white/[.035] p-5"><div className="flex items-center justify-between"><h3 className="font-display text-xs tracking-[.2em]">YOUR EXPLORATION</h3><span className="text-xs text-cyan-200">{found.length + portals.length + notes.length} journal entries</span></div><div className="mt-4 grid grid-cols-3 gap-2"><div className="rounded-xl bg-white/[.04] p-3"><div className="font-display text-lg">{completedMissions}</div><div className="text-[9px] text-white/40">Missions</div></div><div className="rounded-xl bg-white/[.04] p-3"><div className="font-display text-lg">{systems.length}</div><div className="text-[9px] text-white/40">Saved systems</div></div><div className="rounded-xl bg-white/[.04] p-3"><div className="font-display text-lg">{notes.length}</div><div className="text-[9px] text-white/40">Field notes</div></div></div></div>
                    <div className="rounded-2xl border border-white/10 bg-white/[.035] p-5"><h3 className="font-display text-xs tracking-[.2em]">QUICK DESTINATIONS</h3><div className="mt-3 grid grid-cols-2 gap-2">{([["moon", "Moon World"], ["galaxy", "Galaxy Explorer"], ["dream", "Dreamscape"], ["universe", "My Universe"]] as [View,string][]).map(([v,label]) => <button key={v} onClick={() => openWorld(v)} className="rounded-xl border border-white/10 bg-white/[.04] px-3 py-3 text-left text-[10px] text-white/70 transition hover:border-cyan-200/30 hover:bg-cyan-200/10">{label}<span className="float-right text-cyan-200">↗</span></button>)}</div></div>
                  </div>
                  <p className="text-[10px] text-white/35">Your progress is stored locally in this browser. Export a backup from My Universe before clearing browser data.</p>
                </div>}

                {tab === "journal" && <div className="space-y-5">
                  <div className="flex flex-wrap items-end justify-between gap-3"><div><div className="text-[9px] tracking-[.3em] text-cyan-200/60 uppercase">Personal archive</div><h3 className="mt-1 font-display text-xl tracking-[.1em]">COSMIC DISCOVERY JOURNAL</h3><p className="mt-1 font-serif text-sm text-white/45">A record of the things you've found along the way.</p></div><div className="text-right"><div className="font-display text-2xl text-amber-100">{found.length}</div><div className="text-[9px] tracking-[.18em] text-white/40 uppercase">logged discoveries</div></div></div>
                  <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3 py-2.5"><Search size={15} className="text-white/40"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search your discoveries…" className="w-full bg-transparent text-sm outline-none placeholder:text-white/30"/></label>
                  <div className="grid gap-2 sm:grid-cols-2">{filtered.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[.035] p-3"><div className="flex min-w-0 items-center gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-300/10 text-violet-100"><Sparkles size={16}/></span><div className="min-w-0"><div className="truncate text-xs text-white/85">{item.title}</div><div className="mt-1 text-[9px] text-white/35">Discovery record · saved on this device</div></div></div><button onClick={() => toggleFavorite(item.id)} aria-label={favorites.includes(item.id) ? "Remove favourite" : "Add favourite"} className={`rounded-full p-2 ${favorites.includes(item.id) ? "text-amber-200" : "text-white/30 hover:text-amber-200"}`}><Star size={16} fill={favorites.includes(item.id) ? "currentColor" : "none"}/></button></div>)}{filtered.length === 0 && <div className="rounded-xl border border-dashed border-white/15 p-8 text-center text-xs text-white/40 sm:col-span-2">{found.length ? "No discoveries match that search." : "Your journal is waiting for its first discovery. Explore a world and interact with something glowing."}</div>}</div>
                  <div className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><div className="flex items-center gap-2 text-[10px] tracking-[.2em] text-white/70 uppercase"><Bookmark size={14}/> Field notes</div><textarea value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} maxLength={500} rows={2} placeholder="Write a thought, a place to revisit, or a memory from your journey…" className="review-input mt-3 w-full resize-y rounded-xl p-3 text-sm placeholder:text-white/30"/><div className="mt-2 flex items-center justify-between"><span className="text-[9px] text-white/30">{noteDraft.length}/500 · saved locally</span><button onClick={addNote} disabled={!noteDraft.trim()} className="btn-glow rounded-full px-4 py-2 text-[9px] uppercase disabled:opacity-35">Save note</button></div>{notes.length > 0 && <div className="mt-4 space-y-2">{notes.map((note) => <div key={note.id} className="flex items-start justify-between gap-3 rounded-xl bg-black/20 p-3"><div><p className="whitespace-pre-wrap text-xs leading-relaxed text-white/75">{note.text}</p><p className="mt-2 text-[9px] text-white/30">{new Date(note.createdAt).toLocaleString()}</p></div><button onClick={() => setNotes((old) => old.filter((n) => n.id !== note.id))} className="text-white/30 hover:text-rose-200" aria-label="Delete field note"><X size={14}/></button></div>)}</div>}</div>
                </div>}

                {tab === "sound" && <div className="space-y-5"><div><div className="text-[9px] tracking-[.3em] text-cyan-200/60 uppercase">Immersion controls</div><h3 className="mt-1 font-display text-xl tracking-[.1em]">COSMIC SOUND STUDIO</h3><p className="mt-1 font-serif text-sm text-white/45">Balance the soundtrack and environmental layers independently.</p></div>
                  {([["Intro soundtrack", introVolume, setIntroVolume, "The opening piano theme and home arrival."], ["World ambience", ambienceVolume, setAmbienceVolume, "Ocean, wind and deep-space atmosphere."], ["Sound effects", sfxVolume, setSfxVolume, "Clicks, discoveries, rewards and gameplay cues."]] as const).map(([label, value, setter, desc]) => <div key={label} className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2 text-xs"><Volume2 size={15} className="text-cyan-200"/>{label}</div><span className="font-display text-xs text-cyan-100">{Math.round(value * 100)}%</span></div><input aria-label={label} type="range" min="0" max="1" step="0.01" value={value} onChange={(e) => setter(Number(e.target.value))} className="mt-4 w-full accent-violet-300"/><p className="mt-2 text-[10px] text-white/40">{desc}</p></div>)}
                  <button onClick={() => { void audio.unlock(); audio.sfx("found"); }} className="btn-glow flex items-center gap-2 rounded-full px-5 py-3 text-[9px] tracking-[.18em] uppercase"><Headphones size={14}/> Preview discovery sound</button><p className="text-[10px] text-white/35">The main mute control still silences all audio. Your three volume levels are remembered on this device.</p>
                </div>}

                {tab === "performance" && <div className="space-y-5"><div><div className="text-[9px] tracking-[.3em] text-cyan-200/60 uppercase">Rendering profile</div><h3 className="mt-1 font-display text-xl tracking-[.1em]">PERFORMANCE CONTROL</h3><p className="mt-1 font-serif text-sm text-white/45">Choose the right balance of detail and smoothness for this device.</p></div>
                  <div className="grid gap-3 sm:grid-cols-3">{qualityOptions.map((q) => <button key={q} onClick={() => { setQuality(q); audio.sfx("click"); }} className={`rounded-2xl border p-4 text-left transition ${quality === q ? "border-cyan-200/45 bg-cyan-200/10" : "border-white/10 bg-white/[.035] hover:bg-white/[.07]"}`}><Activity size={18} className={quality === q ? "text-cyan-200" : "text-white/45"}/><div className="mt-3 font-display text-sm uppercase">{q}</div><p className="mt-1 text-[10px] leading-relaxed text-white/40">{q === "low" ? "Prioritizes smoother performance and lower device load." : q === "medium" ? "Balanced detail and performance for most devices." : "Higher rendering detail for capable desktop hardware."}</p>{quality === q && <div className="mt-3 flex items-center gap-1 text-[9px] text-cyan-200 uppercase"><Check size={12}/> Active profile</div>}</button>)}</div>
                  <div className="rounded-2xl border border-white/10 bg-white/[.035] p-4"><div className="flex items-center gap-2 text-xs"><SlidersHorizontal size={15} className="text-violet-200"/> Stability recommendations</div><ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-white/50"><li>• Use Low on older phones or when the device becomes warm.</li><li>• Close other heavy browser tabs before entering a detailed 3D world.</li><li>• Keep reduced-motion enabled in your operating-system settings if you prefer fewer animations.</li><li>• The app pauses its audio when the browser tab loses focus.</li></ul></div>
                  <div className="text-[10px] text-white/35">Graphics profile: {quality.toUpperCase()} · Your preference is saved locally.</div>
                </div>}
              </main>
            </div>
            <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-3 text-[9px] tracking-[.14em] text-white/30 uppercase sm:px-8"><span>URANOPHILE · A Universe for Dreamers</span><span>Private to this browser · No account required</span></div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
