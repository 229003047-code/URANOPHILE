# URANOPHILE — Public Launch Master

**A Universe for Dreamers.** An immersive, client-side 3D experience built with React, Vite, Three.js, React Three Fiber, Drei, GSAP and Framer Motion.

This release is based on the V35–V39 master and adds a final homepage experience for public presentation. Existing worlds, game systems, explorer tools and local-first behaviour are retained.

## Final homepage upgrade — Interactive Orbital Atlas

- New **Living Atlas** section beneath the homepage hero.
- A responsive, CSS-3D orbital system with a central planetary core, three orbital paths, glowing destination worlds and a live network indicator.
- Six direct destination nodes: Moon World, Sunset Paradise, Galaxy Explorer, Dreamscape, Cosmic Arcade and My Universe.
- Matching destination list with short descriptions and direct launch actions.
- New hero shortcut to jump directly to the atlas.
- Keyboard-focusable destination controls with accessible labels.
- Reduced-motion handling and small-screen layout rules.
- Reused a memoized Three.js vector in the home camera interpolation loop to avoid a per-frame allocation.

## Included experience

- Cinematic intro and 3D home hub.
- Six 3D destination portals and Orbital Atlas.
- Moon World, Sunset Paradise, Galaxy Explorer, Dreamscape and Cosmic Arcade.
- My Universe, explorer identity, spaceship customization, flight and solar-system creator.
- Space station, planetary exploration, alien ecosystem and deep-space experiences.
- Missions, survival, racing, story campaign, achievements and discoveries.
- Explorer Command Centre, Discovery Journal and local progress tracking.
- Cosmic Sound Studio, Photo Mode and graphics quality profiles.
- About & Reviews and creator contact section.

## Run locally

```bash
npm ci
npm run dev
```

Create a production build:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

Vite's default production output directory is `dist`.

## Deployment

This is a static client-side Vite app. A backend is not required for the current feature set.

For Netlify:
- Build command: `npm run build`
- Publish directory: `dist`

For Vercel, use the Vite framework preset and the same build command. Confirm the output directory is `dist`.

## Local-first behaviour and privacy

Supported progress and preferences are stored in the visitor's browser. Browser storage is device/browser-specific and may be cleared by the visitor; use the application's export/restore tools for portable backups.

Reviews use the visitor's email application through a pre-addressed `mailto:` link. The visitor must press Send; the website does not upload or store review submissions.

## Verification status

Completed source-level checks:
- TypeScript/TSX transpile syntax check: **31 source files, zero syntax errors**.
- Relative source import check: **no missing local source imports**.
- CSS delimiter check: **balanced braces**.
- Orbital Atlas destination and section wiring: **reviewed**.
- Responsive and reduced-motion rules for the new atlas: **present**.
- Favicon and page metadata: **present**.
- ZIP archive integrity: **passed**.

Not completed in this environment:
- `npm ci` timed out, so dependencies are incomplete here.
- A production Vite build and live browser regression could not be run in this environment.

Before public deployment, run `npm ci`, `npm run build` and `npm run preview` on a machine with working package registry access. Test desktop and mobile production preview, including every atlas destination, all existing worlds, audio, local saves, About & Reviews and export/restore.
