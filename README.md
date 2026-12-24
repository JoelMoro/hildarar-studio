<div align="center">

# ✦ H I L D A R A R &nbsp; S T U D I O ✦

### *Codex, Cartographer’s Desk & Tale Teller Workbench*

[![Live Workbench](https://img.shields.io/badge/Live_Workbench-Open_App-1da6bd?style=for-the-badge)](https://joelmoro.github.io/hildarar-studio/)
[![Version](https://img.shields.io/badge/Pre--Release-v0.13-c8aa6e?style=for-the-badge)](https://github.com/JoelMoro/hildarar-studio)
[![Ruleset](https://img.shields.io/badge/Ruleset-TRPG_1.0.0_%C2%B7_Gift_v3.1_%C2%B7_Naval_V2-223244?style=for-the-badge)](https://joelmoro.github.io/hildarar-studio/)
[![Architecture](https://img.shields.io/badge/Zero_Dependencies-Offline--First_PWA_+_Single--File_HTML-43a36d?style=for-the-badge)](#hybrid-architecture)

<br/>

> *“Hildarar is a writing project first and foremost. Worldbuilding, roleplaying and others come second. We seek to maintain the sensation of reading a book, not playing a system.”*

</div>

---

<table>
  <tr>
    <td align="center" width="33%">
      <img src="./assets/places/hugh_moldhur.webp" alt="Hugh Moldhur — Official Art" height="270" /><br/>
      <sub><strong>Hugh Moldhur</strong> · <em>Official Canon Art</em></sub>
    </td>
    <td align="center" width="33%">
      <img src="./assets/places/pillar_elderisin.webp" alt="Pillar of Elderisin — Official Art" height="270" /><br/>
      <sub><strong>Pillar of Elderisin</strong> · <em>Body of Dreams (Official Art)</em></sub>
    </td>
    <td align="center" width="33%">
      <img src="./assets/places/isjavanar.webp" alt="Isjavanar — Official Art" height="270" /><br/>
      <sub><strong>Isjavanar</strong> · <em>Capital of the East (Official Art)</em></sub>
    </td>
  </tr>
</table>

---

## Overview

**Hildarar Studio** is a zero-dependency, local-first digital workbench for the **Hildarar TRPG** ecosystem (**`TRPG 1.0.0`**, **`Gift Chapter v3.1`**, **`Naval Combat V2`**, **`Tongues v0.8`**, and the **Dec 2026 `PLANTILLA`** character sheet).

Designed with a **Torean Twilight & Burnished Gold** editorial aesthetic, it unifies **9 interactive tools** and an **Offline Folios archive** into a single Progressive Web App hosted on GitHub Pages — while compiling every tool into a standalone, zero-CORS single-file `.html` that works anywhere without internet.

- **Live App:** [https://joelmoro.github.io/hildarar-studio/](https://joelmoro.github.io/hildarar-studio/)
- **100% Local-First Privacy:** Characters, custom pins, saved NPC rosters, and naval battles persist in your browser (`localStorage`) with portable `.hildarar.json`, Markdown, and `PLANTILLA` TSV exports.
- **Canon Discipline:** Every location dossier, historical date, skill, race, background, and lifepath table is grounded strictly in Hildarar’s literature (`TALES/`), `TRPG 1.0.0`, and official sheet templates.

---

## I. Interactive World & Dream Atlas

<table>
  <tr>
    <td width="52%" valign="top">
      <img src="./assets/hildarar_map_wash.webp" alt="Hildarar 2x Illuminated Wash Continent Map" width="100%" /><br/>
      <sub><em>2× Illuminated Wash restoration of the official Hildarar Continent Map (Leaflet CRS.Simple)</em></sub>
    </td>
    <td width="48%" valign="top">
      <h3>Cartography Built from the Tales</h3>
      <ul>
        <li><strong>Dual Realms:</strong> Switch seamlessly between the <strong>Waking World</strong> (2× <em>Illuminated Wash</em> &amp; <em>Restored Ink</em> layers) and the <strong>Body of Dreams</strong> (<em>Onirism 1–4</em>).</li>
        <li><strong>61 Canon-Audited Locations:</strong> 43 Waking World cities, capitals, ruins &amp; landmarks + 18 Dreamlands places — each split into <em>Explicit in the Tales</em>, <em>Implicit in the Literature</em>, <em>Attested Figures</em>, and <em>Sources</em>.</li>
        <li><strong>3-Tier Semantic Zoom:</strong> Continental capitals at full zoom-out, regional bastions at mid-zoom, and frontier towns/ports as you zoom in, rendered with hand-inked typography and SVG woodcut glyphs.</li>
        <li><strong>Era Slider (500–3821 ATG):</strong> Watch Pristine capitals (<em>Hugh Moldhur, Darhur, Iria, Pharos, Kuranos</em>) fall into ghostly ruins (<code>†</code>) after The Fall (2500 ATG).</li>
        <li><strong>Route &amp; Logistics Planner:</strong> Measure multi-leg journeys in canonical <strong>Beers (km), Vinos, and Whiskeys</strong> across Foot, Mule Caravan, Riverboat, War Galley (4-day water warning), and Round Merchant.</li>
        <li><strong>Archival Art Plates &amp; Lightbox:</strong> Zero-crop matted artwork plates with full-screen inspection (official art clearly stamped vs. Doré-style placeholders).</li>
      </ul>
    </td>
  </tr>
</table>

---

## All 10 Folios Included (`Pre-Release v0.13`)

| Folio | Module | Highlights |
| :---: | :--- | :--- |
| **I.** | **World & Dream Atlas** | Leaflet `CRS.Simple` map, 2× Wash/Ink layers, 61 lore dossiers, Era Slider, Cartographer drag mode & Beers/Vinos/Whiskeys route calculator. |
| **II.** | **Chronicle & Eras** | Interactive horizontal zoomable timeline (`0–3821 ATG`) covering **62 dated entries** (all **44 canonical dated Tales**, Milestones, and **9 Canon Table Sessions**), **11 Tales of Uncertain Age**, 4 God-Seasons calendar, and `ATG ↔ ATF` converter. |
| **III.** | **Tongues & Name Forge** | All **6 Hildarar Tongues** (*Low West, Low East, Mountain, Coarse, Silver, Northern Substrate*), persistent **Saved NPC Roster**, 1-click copy, **Silver Tongue** zero-stop checker, and canonical sound-change table. |
| **IV.** | **Survivors, Lifepath Creator & Dead Folk** | **Full 6-Step Guided Character Creator** (100% aligned with Pol’s Dec 2026 `PLANTILLA`: 4 Races, 17 Young Days Backgrounds with choice pickers, all **17 Ways / 48 Specs**, 132 skills, Life Events, Wounds & Scars, exact `ALIVE`/`DEAD` & CP formulas, `PLANTILLA` TSV export) + **Live Survivor Ledger** (HP/FP wound thresholds, Encumbrance, **The Basket**, native offline `.xlsx` importer) + **Hall of the Dead Folk**. |
| **V.** | **The Gift & TT Desk** | Live 5-question **Ritual Exchange Equation** (`Matter × Comp × Vol × Force/Depth`), Draw Limit gauge, Anchors, Brain Hemorrhage warnings, Smelling the Exchange, **3d6 / Quick Contest / Inverted Reaction / Asymmetric Aiding / Fright Check → Basket**, and collapsible **TT Quick Reference Screen**. |
| **VI.** | **Naval Combat V2** | Deep Torean Sea 75-shield SVG hex chart, all **6 canonical ships**, Wind Shift (`3d6 ≥ 15`), Sky Rating `0–4`, 8-step ship round, `Seafarer` Initiative order, **Part VII Grappling & Rail Frontage** alerts, Crew Morale flags, Spur/Ram, Volleys, and Naval Gift. |
| **VII.** | **Armour, Bags & Mods** | **Interactive SVG DR Anatomy** silhouette linked to the TRPG 1.0.0 Armour Builder, proportional **Burden Slot** bag packing meter, and Playtest Weapon Upgrades (`♦`) synced to Survivor `ST`. |
| **VIII.** | **Combat & Wounds** | **Clickable Anatomical Hit-Location Selector**, DR/Blunt Trauma/Wounding/Shock/Bleeding resolver, **3d6 Critical Hit Table** roller, Speed/Range lookup, and filterable TRPG 1.0.0 Combat Maneuvers. |
| **IX.** | **Sacred Decks** | All **50 Elder Gods cards** across **5 Deck Editions** rendered as luminous jewel-toned tarot plates with SVG Elder God sigils, Circle of Five / Shield Path / Twins spreads, Markdown reading export, and **Gods Rolls (6d6)**. |
| **X.** | **Offline Folios (`.html`)** | Direct one-click downloads of all **9 zero-dependency single-file `.html` tools** compiled automatically on every release. |

---

## Glimpses of Hildarar

<table>
  <tr>
    <td align="center" width="25%">
      <img src="./assets/places/iria.webp" alt="Iria — Official Art" height="215" /><br/>
      <sub><strong>Iria</strong><br/><em>Official Art</em></sub>
    </td>
    <td align="center" width="25%">
      <img src="./assets/places/mara.webp" alt="Mara — Official Art" height="215" /><br/>
      <sub><strong>Mara</strong><br/><em>Official Art</em></sub>
    </td>
    <td align="center" width="25%">
      <img src="./assets/places/fines.webp" alt="Fines — Official Art" height="215" /><br/>
      <sub><strong>Fines</strong><br/><em>Official Art</em></sub>
    </td>
    <td align="center" width="25%">
      <img src="./assets/places/five_dark_steps.webp" alt="The Five Dark Steps — Placeholder" height="215" /><br/>
      <sub><strong>Five Dark Steps</strong><br/><em>Doré-Style Placeholder</em></sub>
    </td>
  </tr>
</table>

---

## Hybrid Architecture

One canonical data spine (`data/*.json`) and zero-dependency ES-module rules engine (`src/core/*.js`) power **both** the unified GitHub Pages PWA and **9 standalone offline `.html` folios** — built exclusively with Python 3.10+ (zero `node_modules`, zero npm build bloat):

```mermaid
flowchart LR
  DATA["data/*.json<br/>(11 Canonical Datasets)"] --> BUILD["scripts/build.py<br/>(Python 3.10+, Zero Deps)"]
  CORE["src/core/*.js<br/>(Dice, Survivor, Creator, Gift, Naval, XLSX)"] --> BUILD
  TOOLS["src/tools/*.js<br/>(9 Interactive Folios)"] --> BUILD
  BUILD --> PWA["dist/site/<br/>GitHub Pages Offline-First PWA"]
  BUILD --> SOLO["dist/site/standalone/*.html<br/>9 Zero-CORS Single-File HTMLs"]
```

```text
hildarar-studio/
├── assets/               # 2x restored continent maps + 14 archival city/dream plates
├── data/                 # 11 canonical JSON datasets (atlas, creator, chronicle, ships, decks, tongues...)
├── scripts/
│   ├── build.py          # Emits unified PWA + 9 standalone offline HTML bundles
│   ├── enhance_map.py    # 2x cartographic Wash & Ink restoration pipeline
│   └── extract_creator_data.py  # Reproducible extractor from PLANTILLA + TRPG 1.0.0
├── src/
│   ├── core/             # Pure rules engines (dice, survivor, creator, gift, naval, xlsx-bridge)
│   ├── tools/            # All 9 interactive folios
│   ├── ui/               # Shared host bridge & Torean Twilight CSS design system
│   └── workbench/        # Unified Codex shell, Service Worker & Web App Manifest
├── tests/test_build.py   # Automated schema, canon-integrity & bundle verification suite
└── vendor/leaflet/       # Bundled offline Leaflet 1.9.4
```

---

## Build, Test & Run Locally

Requires only **Python 3.10+** (no Node.js or external packages needed):

```powershell
# 1. Validate all 11 canonical JSON datasets, 48 Way/Spec tables, 17 Backgrounds & build outputs
python tests/test_build.py

# 2. Rebuild Unified PWA + all 9 standalone single-file HTML folios
python scripts/build.py

# 3. Preview locally
python -m http.server 8080 --directory dist/site
```

Or double-click any file inside `dist/site/standalone/` to run it completely offline from a local folder.

---

## Enshrining Fallen Survivors (*Hall of the Dead Folk*)

1. Open **Folio IV (`Survivors & Dead Folk`)** and click **Mark Fallen** on a fallen Survivor to export `DEAD_FOLK_<Name>.json`.
2. Add the exported entry into [`data/dead_folk.json`](./data/dead_folk.json) and commit to `main`.
3. GitHub Actions (`.github/workflows/deploy.yml`) automatically runs `tests/test_build.py`, rebuilds the PWA and offline folios, and deploys the updated memorial to GitHub Pages in ~20 seconds.

---

<div align="center">

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/places/palus.webp" alt="Palus — Doré-Style Placeholder" height="190" /><br/>
      <sub><strong>Palus</strong> · <em>Great River Delta (Doré-Style Placeholder)</em></sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/places/crucis.webp" alt="Crucis — Doré-Style Placeholder" height="190" /><br/>
      <sub><strong>Crucis</strong> · <em>Walled Northern Bastion (Doré-Style Placeholder)</em></sub>
    </td>
  </tr>
</table>

<br/>

<sub><strong>World, Literature &amp; TRPG System of Hildarar</strong> created by <strong>Pol Chacón</strong> · Built with canon discipline &amp; zero backend dependencies.</sub>

</div>
