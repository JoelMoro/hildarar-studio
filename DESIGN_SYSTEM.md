# Hildarar Studio — Design System & Craft Charter

> **Purpose:** This document is the single source of truth for visual design, typography, layout architecture, and UX ergonomics across **Hildarar Studio** and all standalone HTML Folios.  
> It synthesizes award-winning web craft (2023–2026), classical Swiss/editorial graphic design, cognitive UX laws, dark-mode surface theory, TTRPG companion ergonomics, and explicit anti-"AI slop" guardrails.

---

## I. Benchmark Websites (2023–2026) — What We Steal & What We Reject

Hildarar Studio sits at a rare intersection: it is **half literary museum / cartographic atlas** and **half live tabletop RPG instrument**. Our benchmark references come from five proven lineages:

| Lineage | Benchmark References | What We Adopt for Hildarar | What We Explicitly Reject |
| :--- | :--- | :--- | :--- |
| **1. High-Craft Dark Tools** | **Linear**, **Stripe**, **Cosmos.so**, **Rauno Freiberg** (*Devouring Details*), *Refactoring UI* | Grayscale-first hierarchy; elevation via subtle surface lightness + `1px` translucent hairlines; `Ctrl K` command palette; single restrained accent color; micro-interactions with physical weight; real product/artifact as hero. | Generic purple/cyan SaaS glow; startup marketing fluff; cold pure-black `#000` tech sterility. |
| **2. Editorial & Museum Archives** | **Rijksmuseum / Rijksstudio**, **Stripe Press**, **Works in Progress**, **The Pudding**, **Map of Runeterra** | Museum framing of original artwork (never cropped); serif/grotesk/mono editorial authority; zoomable primary artifacts; generous margins and line-length discipline; bespoke visual essays instead of generic grids. | Infinite marketing scroll-walls that bury practical reference tools. |
| **3. Sensory Web Awards** | **Awwwards SOTY**: *Lando Norris* (2025), *Igloo Inc.* (2024), *Lusion v3* (2023); **FWA** (*Immersive Garden*, *Monks*) | Tactile surface depth (subtle grain, light, brass/ink warmth); full-viewport immersion on flagship canvases (*World Atlas*, *Cel de Hildarar*); transitions that orient spatial focus. | Heavy scroll-jacking, gratuitous 3D gimmicks, and 50 MB loaders that stall live play at the table. |
| **4. Digital TTRPG Companions** | **D&D Beyond**, **Alchemy RPG**, **Foundry VTT**, **Mothership Companion** | Guided step-by-step creation; inline rules drawers instead of blocking modals; phase-of-play hierarchy (glancing HP/FP/Basket in high stress); fast manual overrides alongside automation for hybrid real-dice tables. | Click-depth labyrinths (D&D Beyond nested accordions); cold engineering spreadsheet UI (default Foundry); illegible ultra-ornate fantasy fonts (heavy skeuomorphism). |
| **5. Hildarar's Own North Star** | **Pol Chacón's `Cel_de_Hildarar.html`** | Flat twilight-slate surfaces, warm antique parchment/brass ink (`#e4d6b4`), hairline pill toggles, canvas-first stillness, zero emojis, zero clutter. | Anything that feels louder, cheaper, or more "AI-dashboard" than `Cel_de_Hildarar.html`. |

---

## II. The 8 Pillars of Graphic & Web Design

### Pillar 1 — Grid, Alignment & Structural Restraint (*Josef Müller-Brockmann · Massimo Vignelli*)
- A layout is an architectural grid, not a pile of floating boxes.
- **Strict typographic family cap:** Never exceed **3 font roles** across the entire product:
  1. **Display / Editorial Serif** (`Cormorant Garamond` / `Cinzel` sparingly for Folio numerals & major titles) — voice, literary gravity.
  2. **UI Sans / Readable Body** (`Inter` / clean humanist sans or literary serif for long-form prose) — effortless scanning.
  3. **Technical Monospace** (`JetBrains Mono`) — dice, equations, coordinates, dates, tabular numbers.
- Every column, header, label, and table edge aligns to an intentional rhythm (`4px / 8px / 16px / 24px / 32px`).

### Pillar 2 — Typography as Architecture (*Robert Bringhurst · Matthew Butterick*)
- **The Measure (Line Length):** Running prose must stay between **45 and 75 characters per line** (`max-width: 65ch`–`72ch`). Never let lore paragraphs stretch across a 1440px monitor.
- **Legible Floor & Leading:** Body copy ≥ `15px–16px`; line-height `1.45–1.6` for prose, `1.15–1.25` for display headings.
- **Tabular Numerals (`font-variant-numeric: tabular-nums`):** Mandatory on every stat box, dice roll, HP/FP counter, price (`gp/sp/bp`), weight (`kg`), ATG year, and data table so columns align vertically.
- **Editorial Punctuation:** Always use proper typographic glyphs (`—` em-dash, `–` en-dash, `−` minus sign, `×` multiply, `“ ”` curly quotes, `·` interpunct). Never `--`, `*` as multiply, or `x` for multipliers in UI prose.

### Pillar 3 — Visual Hierarchy & Negative Space (*Dieter Rams · Refactoring UI*)
- *"Weniger, aber besser"* ("Less, but better"). Good design is unobtrusive and involves as little design as possible.
- **Grayscale-First Test:** Hierarchy must work through **size, weight, contrast, and spacing alone** before adding any color.
- **Whitespace is an active material**, not wasted space. Generous breathing room between major sections isolates concepts far better than adding another border.

### Pillar 4 — Data-Ink Ratio & Zero Chartjunk (*Edward Tufte*)
- Maximize the ratio of pixels conveying real information vs. decorative chrome.
- **Erase Box-Inside-Box Nesting:** Avoid placing bordered `.inline-panel` cards inside bordered `.card` boxes inside bordered columns. Prefer **whitespace, subtle hairline dividers (`1px`), or slight surface-tint shifts** over nested rectangles.
- **Clean Tables:**
  - **Zero vertical gridlines** inside tables — horizontal whitespace and faint `1px` row hairlines guide the eye.
  - **Left-align text**, **right-align numeric columns** (`tabular-nums`).
  - Subtle header typography (small caps / muted label) instead of heavy dark header slabs.

### Pillar 5 — Smoked Vellum & Oxidized Bronze Palette (*Apple HIG · Material · Rijksmuseum*)
- **Never use pure `#000000` backgrounds, pure `#FFFFFF` body text, or cold tech-blue SaaS dark mode.**
- **Elevation via Warm Charcoal-Umber Luminance + `1px` Aged-Bronze Hairlines:**
  - Level 0 (Canvas / Smoked Vellum): `#11100e`
  - Level 1 (Aged Walnut-Vellum): `#181613`
  - Level 2 (Raised Ledger Slate): `#211e1a`
  - Level 3 (Overlay / Popover / Palette): `#2b2722`
  - Separators: `1px solid rgba(217, 190, 138, 0.085)` (hairline) → `0.16` (mid) → `0.38` (active).
- **60–30–10 Color Discipline (TL3 Natural Mineral Pigments):**
  - **60%** warm charcoal-umber smoked vellum surfaces (`#11100e` → `#211e1a`).
  - **30%** archival bone & weathered linen inks (`#ede6d6` primary 13.4:1, `#b8afa0` secondary 7.5:1, `#8a8275` muted 4.7:1 WCAG AA).
  - **10%** desaturated historical pigments: Burnished Bronze (`#d9be8a`) for the single primary CTA pill, Venetian Terracotta (`#c45c4b`) for wounds/danger, Botanical Sage (`#6e9975`) for vitality/success, Oxidized Verdigris (`#6c96a4`) for esoteric/water notes, and Muted Mulberry Ash (`#9a86b8`) for Dreams.
- **Zero optical vibration:** Never use saturated neon cyan, violet, or pure RGB reds on dark ground.

### Pillar 6 — Cognitive Load, Hick's Law & Progressive Disclosure (*Nielsen Norman Group*)
- **Hick's Law:** Decision time grows logarithmically with visible choices. Never present a wall of 6–25 equal-weight buttons.
- **The 80 / 20 Surface Rule:** Put the 80% frequent workflow directly on the canvas; tuck the 20% deep tables, modifiers, edge rules, and reference charts inside `<details class="codex-fold">` or contextual side drawers.
- **One Primary Action per Viewport:** Each view gets **at most ONE** high-contrast warm-brass `.primary` button. Everything else is secondary flat, ghost text, or a clean `<select>` / stepper.

### Pillar 7 — Fitts's Law & Hybrid Tabletop Ergonomics (*TTRPG Companions*)
- **Action Proximity:** Put actions directly next to the data they affect (e.g., `Roll 3d6 Location` directly under the anatomical figure; `+ Pack` directly on the item row).
- **Comfortable Targets:** Primary interactive controls ≥ `36px` height (`40px+` on mobile).
- **No Blocking Modals for Reference:** Prefer inline expansion or side drawers (like the Atlas Dossier or Guide Drawer) so users keep seeing the map/sheet while reading rules.
- **Hybrid Real-Dice Freedom:** Never lock players out of manual edits; every automated value (HP, FP, DR, skill target) remains directly editable when the Tale Teller rules on the fly.

### Pillar 8 — Anti-"AI Slop" Craft Charter
Automated UI generation converges on sterile, recognizable clichés. Every single one below is **explicitly forbidden** in Hildarar Studio:
1. **Zero system emojis** (`🔥`, `⚔️`, `🧭`, `🎲`, `📋`, `✨`, `🔒`, etc.) anywhere in chrome, navigation, headers, or buttons.
2. **Zero rainbow/multi-colored card top-borders** or decorative "status pill" spam.
3. **Zero generic purple-blue mesh gradients** or glowing glassmorphism blobs.
4. **Zero symmetric "bento-slop" walls** where 12 identical rounded boxes compete for attention.
5. **Zero duplicate navigation** (e.g., hiding the sidebar on `#home` where cards already navigate).
6. **Zero empty decorative filler text** ("Click here to effortlessly explore..."). Every line must carry real worldbuilding or mechanical information.

---

## III. The 12 Enforceable Design Laws (`R1–R12`)

Every future edit, Folio redesign, or new tool MUST pass this 12-point checklist before shipping:

| ID | Rule | Concrete Pass Criterion |
| :--- | :--- | :--- |
| **R1** | **One Primary CTA** | At most **1** `.primary` warm-brass button visible per primary task region. |
| **R2** | **No Button Walls** | Any filter/preset/mode group with **> 4 options** MUST use a `<select>`, segmented stepper (`‹ X/N ›`), or search input — never a cloud of buttons. |
| **R3** | **Zero Emojis in UI** | `0` Unicode emojis in HTML/JS interface labels (only Roman numerals `I–IX`, typographic glyphs `✦ ◈ · ‹ › — †`, and bespoke inline SVG). |
| **R4** | **No Box-in-Box-in-Box** | Maximum **2** nested bordered container levels. Prefer whitespace and `1px` horizontal hairlines over nested cards inside cards. |
| **R5** | **Tabular Numerals & Right-Aligned Numbers** | Every stat tile, dice total, cost, weight, HP/FP, and numeric table column uses `font-variant-numeric: tabular-nums`; numeric table columns are right-aligned with **0 vertical gridlines**. |
| **R6** | **Editorial Measure Cap** | Prose paragraphs, lore dossiers, and rule explanations cap at `65ch–72ch` with `line-height: 1.5–1.6` and `≥ 15px` font size. |
| **R7** | **80/20 Progressive Disclosure** | Reference tables, formula breakdowns, and edge-case rules default to collapsed `<details class="codex-fold">` or contextual drawers. |
| **R8** | **Canvas-First Flagships** | Full-stage instruments (*World Atlas*, *Cel de Hildarar*, *Naval Hex Sea*, *Chronicle Ribbon*) maximize uninterrupted canvas real estate; chrome floats lightly and can collapse. |
| **R9** | **Consistent Navigation Grammar** | All multi-view Folios use identical underline `.tabs` directly beneath `.folio-header`; `.folio-header` holds at most `0–2` utility actions. |
| **R10** | **Dark-Mode Surface Discipline** | No `#000000`, no `#FFFFFF` body copy, no neon accents; elevation strictly via 4 slate luminance tiers + `1px` warm-parchment hairlines (`0.08–0.18` alpha). |
| **R11** | **Zero Uncropped Artwork** | Canonical illustrations, plates, and maps preserve full aspect ratio with museum matting and clear `Canon` / `Placeholder` provenance. |
| **R12** | **Direct Manipulation & Manual Override** | Every RPG value supports direct manual editing; zero blocking modals for rules lookup; zero console errors verified in live browser QA. |

---

## IV. Honest Audit of Hildarar Studio Today (`v0.25.1`) vs. Our New Charter

While `v0.25` made a major leap (killing emojis, auto-hiding the sidebar on `#home`, and collapsing 90+ filter/preset buttons), applying the **12 Laws (`R1–R12`)** reveals the exact high-leverage design debt still holding Hildarar Studio back from feeling like a true **Linear × Rijksmuseum × Pol's Cel de Hildarar** artifact:

1. **Box-in-Box Container Fatigue (`R4`)**: Across Folios IV, V, VI, VII, VIII, and IX, we still nest `.inline-panel` (bordered boxes) AND `.stat-box` (bordered boxes) AND `.alert` (bordered boxes) inside `.card` (bordered boxes). Replacing inner boxes with clean horizontal hairline rules, subtle tint bands, and whitespace will immediately cut visual clutter in half.
2. **Table Typography & Data-Ink (`R5`)**: Tables still use default proportional digits, left-aligned numbers, heavy header shading, and sometimes bordered cells. Switching globally to Tufte-style tables (zero vertical rules, right-aligned `tabular-nums`, airy row padding, crisp muted headers) will elevate every table across all 10 Folios simultaneously.
3. **Form Density & Input Micro-Clutter (`R6`, `R7`)**: Folios V (*The Gift*) and VIII (*Combat & Wounds*) still expose 14–16 raw `<input type="number">` fields simultaneously on initial load (e.g., Distraction, Hotspot, Depth, Stacking, Cur/Max FP, HT all side-by-side). Grouping core vs. situational modifiers (putting rare situational modifiers into a compact `Situational Modifiers` fold or clean 2-step summary strip) will make calculators feel effortless instead of intimidating.
4. **Inconsistent Sub-Navigation (`R9`)**: Folios II (*Chronicle*), III (*Name Forge*), V (*The Gift*), and VI (*Naval*) still render sub-views using `.ct-subnav` button rows instead of the unified underline `.tabs` grammar used in Folios IV, VII, VIII, and IX.
5. **Home Desk & Editorial Polish (`R6`, `R11`)**: On `#home`, only 2 of the 4 World tiles have artwork (Atlas & Sky), while *Chronicle & Eras* and *Tongues & Name Forge* sit on blank dark rectangles — giving them subtle bespoke SVG engraved motifs (an astrolabe/chronicle axis and an Old Tongue rune/phonology plate) will make the Home Frontispiece feel genuinely museum-grade and handcrafted.
6. **Consistent Spacing Scale & Typographic Scale (`R1–R6`)**: `theme.css` has accumulated 3,170 lines across 25 incremental versions with overlapping overrides. Consolidating design tokens (4 slate surfaces, unified spacing tokens, strict typographic scale, Tufte tables, quiet form controls) into one clean architectural layer will make every Folio feel designed by one human hand.
