import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Compass, Gamepad2, Globe2, Mail, MoonStar, Rocket, Send, ShieldCheck, Sparkles, Star, X } from "lucide-react";
import { audio } from "../lib/audio";

const OWNER_EMAIL = "sriharsha1816@gmail.com";
const featureGroups = [
  {
    icon: Globe2,
    title: "Explore extraordinary worlds",
    color: "#9d7bff",
    items: ["Moon World — lunar landscapes, astronaut exploration and discoveries", "Sunset Paradise — animated ocean, changing skies and peaceful ambience", "Galaxy Explorer — planets, deep space and spaceship journeys", "Dreamscape — floating islands, aurora and a reflective dream lake"],
  },
  {
    icon: Rocket,
    title: "Build your own cosmic identity",
    color: "#3fe0d0",
    items: ["My Universe — create and save personal solar systems", "Explorer avatars, suit colours and spaceship choices", "Spaceship flight, planetary exploration and a 3D space station", "Alien ecosystems, deep-space scenes and planetary survival"],
  },
  {
    icon: Gamepad2,
    title: "Play, discover and collect",
    color: "#ff9ed2",
    items: ["Cosmic Arcade with six playable mini-games", "Cosmic racing, missions and the Lost Constellation story", "Discoveries, collectibles, achievements and explorer progress", "Secret portals, wishes, constellation creation and daily surprises"],
  },
  {
    icon: Sparkles,
    title: "Make every moment yours",
    color: "#ffd98a",
    items: ["Cosmic Photo Mode with visual filters and downloadable captures", "Cinematic transitions, world-aware ambience and sound effects", "Graphics quality and motion preferences", "Local save, backup and restore tools for supported progress"],
  },
];

export default function AboutFeedback() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("uranophile:open-about", show);
    return () => window.removeEventListener("uranophile:open-about", show);
  }, []);

  const close = () => { audio.sfx("click"); setOpen(false); };
  const sendReview = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanReview = review.trim();
    if (cleanReview.length < 8) { setNotice("Please write a little more so the review is useful."); return; }
    const subject = `URANOPHILE website review — ${rating}/5 stars`;
    const body = [
      `Review from: ${name.trim() || "A URANOPHILE visitor"}`,
      `Rating: ${rating}/5`,
      "",
      cleanReview,
      "",
      "Sent from the URANOPHILE website review form.",
    ].join("\n");
    window.location.href = `mailto:${OWNER_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setNotice("Your email app should open with the review ready. Press Send there to deliver it.");
    audio.sfx("win");
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[100] overflow-y-auto bg-[#02030a]/90 px-3 py-5 backdrop-blur-xl sm:px-6 sm:py-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div role="dialog" aria-modal="true" aria-labelledby="uranophile-about-title" initial={{ opacity: 0, y: 28, scale: .97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 18, scale: .98 }} transition={{ duration: .35 }} className="about-shell relative mx-auto max-w-5xl overflow-hidden rounded-[2rem] border border-white/15 bg-[#080b1b]/95 shadow-[0_30px_120px_rgba(0,0,0,.65)]">
            <div className="about-stars pointer-events-none absolute inset-0 opacity-50" />
            <button onClick={close} className="glass absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full" aria-label="Close about and reviews"><X size={18}/></button>
            <div className="relative border-b border-white/10 px-6 pb-8 pt-12 sm:px-10 sm:pt-14">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#9d7bff]/30 bg-[#9d7bff]/10 px-3 py-1.5 text-[9px] tracking-[.28em] text-[#d7caff] uppercase"><MoonStar size={13}/> The universe, explained</div>
              <h2 id="uranophile-about-title" className="font-display text-3xl tracking-[.16em] text-gradient sm:text-5xl">URANOPHILE</h2>
              <p className="mt-3 font-serif text-xl italic text-white/80 sm:text-2xl">A Universe for Dreamers.</p>
              <p className="mt-5 max-w-3xl text-sm leading-7 text-white/65 sm:text-base">URANOPHILE is an immersive, browser-based 3D universe made for curiosity, creativity and escape. Travel through imaginative worlds, pilot a spaceship, explore planets, play cosmic games, create a personal solar system and collect discoveries — all from one experience.</p>
              <div className="mt-6 flex flex-wrap gap-2 text-[9px] tracking-[.18em] text-white/55 uppercase">
                <span className="glass rounded-full px-3 py-2">Interactive 3D</span><span className="glass rounded-full px-3 py-2">Client-side experience</span><span className="glass rounded-full px-3 py-2">Local progress</span><span className="glass rounded-full px-3 py-2">Desktop + mobile</span>
              </div>
            </div>

            <div className="relative grid gap-4 px-5 py-6 sm:grid-cols-2 sm:px-10 sm:py-8">
              {featureGroups.map((group) => {
                const Icon = group.icon;
                return <article key={group.title} className="glass rounded-3xl p-5 sm:p-6">
                  <div className="mb-4 flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-2xl" style={{ color: group.color, background: `${group.color}18`, boxShadow: `0 0 28px ${group.color}20` }}><Icon size={20}/></span><h3 className="font-display text-sm tracking-[.12em] text-white/90 uppercase">{group.title}</h3></div>
                  <ul className="space-y-2.5">{group.items.map((item) => <li key={item} className="flex gap-2 text-sm leading-6 text-white/62"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: group.color, boxShadow: `0 0 9px ${group.color}` }}/><span>{item}</span></li>)}</ul>
                </article>;
              })}
            </div>

            <div className="relative grid gap-8 border-t border-white/10 px-5 py-8 sm:grid-cols-[1fr_1.05fr] sm:px-10 sm:py-10">
              <div>
                <div className="font-display text-[10px] tracking-[.32em] text-[#3fe0d0] uppercase">Your voice shapes the journey</div>
                <h3 className="mt-3 font-display text-2xl text-white">Share your experience</h3>
                <p className="mt-3 text-sm leading-6 text-white/55">Tell us what you enjoyed, what felt confusing, and what you would love to see improved. Your review will be prepared as an email to the creator.</p>
                <div className="glass mt-6 rounded-2xl p-4">
                  <div className="text-[9px] tracking-[.25em] text-white/40 uppercase">Created by</div>
                  <div className="mt-2 font-display text-lg tracking-[.12em] text-white">D SRI HARSHA</div>
                  <a className="mt-2 inline-flex items-center gap-2 text-sm text-[#bcaaff] transition hover:text-white" href={`mailto:${OWNER_EMAIL}`}><Mail size={14}/>{OWNER_EMAIL}<ArrowUpRight size={13}/></a>
                </div>
              </div>
              <form onSubmit={sendReview} className="glass rounded-3xl p-5 sm:p-6">
                <label className="block text-[9px] tracking-[.22em] text-white/50 uppercase" htmlFor="review-name">Your name <span className="text-white/30">(optional)</span></label>
                <input id="review-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="How should we address you?" className="review-input mt-2 w-full rounded-xl px-4 py-3 text-sm text-white placeholder:text-white/25" />
                <div className="mt-5 text-[9px] tracking-[.22em] text-white/50 uppercase">Your rating</div>
                <div className="mt-2 flex gap-1" role="radiogroup" aria-label="Rating out of five">
                  {[1,2,3,4,5].map((value) => <button key={value} type="button" role="radio" aria-checked={rating === value} aria-label={`${value} stars`} onClick={() => { setRating(value); audio.sfx("click"); }} className="rounded-lg p-1.5 transition hover:scale-110"><Star size={23} fill={value <= rating ? "#ffd98a" : "transparent"} color={value <= rating ? "#ffd98a" : "rgba(255,255,255,.3)"}/></button>)}
                </div>
                <label className="mt-5 block text-[9px] tracking-[.22em] text-white/50 uppercase" htmlFor="review-text">Your review</label>
                <textarea id="review-text" required minLength={8} maxLength={2000} rows={5} value={review} onChange={(e) => setReview(e.target.value)} placeholder="What did you explore? What did you love? What should we improve?" className="review-input mt-2 w-full resize-y rounded-xl px-4 py-3 text-sm leading-6 text-white placeholder:text-white/25" />
                <div className="mt-2 flex justify-between text-[10px] text-white/35"><span>{review.length}/2000 characters</span><span>Sent to creator by email</span></div>
                <button type="submit" className="btn-glow mt-5 flex w-full items-center justify-center gap-3 rounded-full px-5 py-3.5 text-[10px]"><Send size={14}/> Prepare email review</button>
                {notice && <p role="status" className="mt-3 text-xs leading-5 text-[#bceee6]">{notice}</p>}
                <p className="mt-3 text-[10px] leading-5 text-white/35">No review data is uploaded or stored by this website. Your email application opens with the message; you must press Send to deliver it.</p>
              </form>
            </div>
            <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-6 py-5 text-[9px] tracking-[.18em] text-white/35 uppercase sm:px-10"><span>Made for wonder · Built for dreamers</span><span className="inline-flex items-center gap-2"><ShieldCheck size={13}/> No website account required</span></div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
