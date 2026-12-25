---
description: Hildarar Studio UI/UX & Graphic Design Constitution (enforced on all web app, CSS, and Folio tool edits)
---

# Hildarar Studio — Design Constitution (`R1–R12`)

Whenever creating, editing, or auditing any HTML, CSS, SVG, or JavaScript UI inside `hildarar-studio/` (or any standalone Hildarar HTML tool), strictly obey these **12 Design Laws**. Full benchmark rationale and examples live in [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).

## Aesthetic North Star
**Literary Dark-Maritime Codex × Precision Table Instrument** — matching the quiet, handcrafted restraint of Pol Chacón's `Cel_de_Hildarar.html`, Linear's dark-surface craft, Rijksmuseum's archival framing, and Edward Tufte's data-ink discipline. Never look like an "AI-generated dashboard."

## The 12 Hard Laws
- **R1 · One Primary CTA:** At most **1** `.primary` warm-brass button (`#e4d6b4` on `#131820`) per primary view/task region. All other buttons must be quiet flat secondary or `.wb-ghost`.
- **R2 · No Button Walls:** Any filter, preset, category, or mode group with **> 4 options** MUST use a `<select>` (with `<optgroup>` when > 10), a compact stepper (`‹ Step X/N ›`), or search — never a cloud of bordered buttons.
- **R3 · Zero Emojis in UI Chrome:** Never put Unicode system emojis (`🔥`, `⚔️`, `🧭`, `🎲`, `📋`, `✨`, `🔒`, etc.) in navigation, headers, buttons, or badges. Use Roman numerals (`I–IX`), subtle monochrome glyphs (`✦ ◈ · ‹ › — †`), or bespoke inline SVG.
- **R4 · No Box-in-Box-in-Box:** Maximum **2** nested bordered container levels. Replace nested `.inline-panel`-inside-`.card` clutter with whitespace, subtle `1px` horizontal hairlines, or gentle surface-luminance shifts.
- **R5 · Tufte Tables & Tabular Numerals:** Every stat box, dice readout, cost (`gp/sp/bp`), weight (`kg`), year, and numeric table cell MUST use `font-variant-numeric: tabular-nums`. Tables have **zero vertical gridlines**, left-aligned text, right-aligned numbers, and understated headers.
- **R6 · Editorial Measure & Typography:** Cap prose/lore paragraphs at `65ch–72ch`, `≥ 15px` body size, `1.45–1.6` line-height, and max **3 font families** (Display Serif, UI Sans, Technical Mono). Use proper punctuation (`—`, `–`, `−`, `×`, `“ ”`, `·`).
- **R7 · 80/20 Progressive Disclosure:** Show the 80% frequent task cleanly on load; fold rare situational modifiers, formula breakdowns, and reference tables inside `<details class="codex-fold">` or contextual drawers.
- **R8 · Canvas-First Flagships:** Full-stage visual tools (*World Atlas*, *Cel de Hildarar*, *Naval Hex Chart*, *Chronicle Ribbon*) prioritize uninterrupted canvas space with light, collapsible floating controls.
- **R9 · Unified Navigation Grammar:** Hide the left sidebar on `#home` (zero duplicate navigation). Every multi-view Folio uses underline `.tabs` directly beneath `.folio-header`, and `.folio-header` holds at most `0–2` utility actions.
- **R10 · Smoked Vellum & Oxidized Bronze Palette:** Never use pure `#000000`, pure `#FFFFFF` body copy, cold tech-blue dark mode, or neon accents. Communicate elevation through 4 warm charcoal-umber luminance steps (`#11100e` → `#181613` → `#211e1a` → `#2b2722`) + `1px` aged-bronze hairlines (`rgba(217, 190, 138, 0.08–0.18)`), bone parchment ink (`#ede6d6`), burnished bronze CTA (`#d9be8a`), and natural TL3 mineral pigments (terracotta `#c45c4b`, sage `#6e9975`, oxidized verdigris `#6c96a4`), obeying WCAG AA (≥ 4.5:1) contrast.
- **R11 · Museum Framing of Artwork:** Never crop canonical Hildarar art/maps inside arbitrary aspect boxes; mat plates cleanly and clearly distinguish `Canon` vs `Placeholder`.
- **R12 · Hybrid Tabletop Ergonomics:** Never block the screen with modals for reference lookup (use inline expansion or side drawers). Keep all RPG stats manually overridable for physical-dice play, and verify zero console errors in live browser QA.
