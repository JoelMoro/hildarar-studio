# Hildarar Studio

> *"Hildarar is a writing project first and foremost. Worldbuilding, roleplaying and others come second. We seek to maintain the sensation of reading a book, not playing a system."*

**Hildarar Studio** is a zero-dependency, offline-first **Hybrid Architecture** toolkit for **Hildarar TRPG (`TRPG 1.0.0`, `Gift Chapter v3.1`, `Naval Combat V2`)**.

From a single canonical data spine (`data/*.json`) and rules engine (`src/core/*.js`), one build command emits **both**:
1. **Unified Offline-First PWA (`dist/site/`)** — ready for free **GitHub Pages** hosting.
2. **Self-Contained Single-File `.html` Apps (`dist/site/standalone/*.html`)** — zero CORS, double-click offline on any PC/phone or archive in Google Drive.

## Included Modules (v1.0.0)
- **Survivor Ledger & Hall of the Dead Folk:** Live HP/FP, `Per = (IQ+DX)/2`, `Basic Lift = ST²/10`, Encumbrance, `1 gp = 5 sp = 25 bp` purse, **The Basket** (`Will × 5`) with Named Events & *Tell / Write / Sing / Shape* discharge, 1-click 3d6 skill rolls, **native offline `.xlsx` (`PLANTILLA_V2` & compact) drag-and-drop importer**, `.hildarar.json` export, and **Hall of the Dead Folk** memorial gallery.
- **The Gift & Tale Teller Live Desk:** Full 5-question Body of the Gods FP formula, Precision Ladder, Draw Limit, Anchors, Physical Tell & Brain Hemorrhage alerts, Smelling the Exchange, plus live **3d6**, **Quick Contest**, **Inverted Reaction Roll**, **Asymmetric Aiding**, and **Fright Check (Rule of 14) → Basket** pipeline.
- **Naval Combat V2 Command Table:** Interactive 75-shield SVG hex map, all 6 canonical ships (*Riverboat, Fast Raider/Lleny, Penteconter, War Galley, Round Merchant, Cog*), Wind Shift (`3d6 ≥ 15`), Sky Rating `0–4`, 8-Step Ship Round stepper, Posture + `Seafarer` Initiative order, Spur/Waterline Ram, Long/Close Volleys, and Naval Gift.

## Build & Run Locally (Python 3.10+, Zero npm)
```powershell
python tests/test_build.py
python scripts/build.py
# Preview locally:
python -m http.server 8080 --directory dist/site
```
Or double-click any standalone file in `dist/site/standalone/` directly!

## Deploy to GitHub Pages (2 Minutes)
1. Push `hildarar-studio/` to a GitHub repository (`main` branch).
2. Go to **Settings → Pages → Source: GitHub Actions**.
3. The included `.github/workflows/deploy.yml` automatically tests, builds, and deploys both the live PWA and all standalone HTML downloads in ~15 seconds.

## Adding Fallen Survivors to the Hall of the Dead Folk
1. In the Survivor Ledger, click **Mark Fallen (Dead Folk)** to export `DEAD_FOLK_<Name>.json` to your local machine.
2. Upload/paste that entry into `data/dead_folk.json` via GitHub's web UI (and/or drop the exported file into Google Drive manually).
3. GitHub Pages automatically rebuilds and enshrines the Survivor for everyone!
