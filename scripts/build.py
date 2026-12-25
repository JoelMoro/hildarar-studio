#!/usr/bin/env python3
"""Hildarar Studio Hybrid Builder (Zero external dependencies, Python 3.10+).
Emits BOTH:
  1. dist/site/                  -> Unified offline-first GitHub Pages PWA (All 8 Tools)
  2. dist/site/standalone/*.html -> 8 Self-contained single-file HTML tools (zero CORS on file://)
"""
import base64
import json
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST_SITE = ROOT / "dist" / "site"
STANDALONE_DIR = DIST_SITE / "standalone"

IMPORT_RE = re.compile(r"^\s*import\s+[\s\S]*?from\s+['\"][^'\"]+['\"];?\s*$", re.MULTILINE)
EXPORT_KW_RE = re.compile(r"^\s*export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)", re.MULTILINE)


def strip_esm(source: str) -> str:
    """Convert clean ES module file into plain script code for single-file IIFE bundling."""
    cleaned = IMPORT_RE.sub("", source)
    cleaned = EXPORT_KW_RE.sub("", cleaned)
    return cleaned.strip()


def build_standalone(slug: str, title: str, subtitle: str, js_files: list[Path], mount_fn: str, embedded_data: dict, extra_css: str = "", extra_head_js: str = "", full_stage: bool = False):
    css = (ROOT / "src" / "ui" / "theme.css").read_text(encoding="utf-8")
    if extra_css:
        css = extra_css + "\n" + css
    js_chunks = []
    for jf in js_files:
        raw = jf.read_text(encoding="utf-8")
        js_chunks.append(f"// === {jf.relative_to(ROOT).as_posix()} ===\n" + strip_esm(raw))

    bundle_js = "\n\n".join(js_chunks)
    data_json = json.dumps(embedded_data, ensure_ascii=False)
    head_script = f"<script>\n{extra_head_js}\n</script>" if extra_head_js else ""

    if full_stage:
        body_markup = '<main id="app-root" style="height:100vh;height:100dvh;overflow:hidden;"></main>'
    else:
        body_markup = f"""  <header class="topbar">
    <div class="brand">
      <h1>{title}</h1>
      <span class="subtitle">{subtitle} · Pre-Release v0.26 Standalone</span>
    </div>
    <span class="badge warn">Pre-Release v0.26 · Offline HTML</span>
  </header>
  <main class="container" id="app-root"></main>
  <footer class="footer">
    <span><strong>{title}</strong> — Compiled from Hildarar Studio (v0.26 Pre-Release).</span>
    <span>Works 100% offline from any folder or Drive download.</span>
  </footer>"""

    html = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>{title} — Hildarar Standalone (v0.26 Pre-Release)</title>
  <style>
{css}
  </style>
  {head_script}
</head>
<body>
{body_markup}
  <script>
(function() {{
  const EMBEDDED_DATA = {data_json};
{bundle_js}

  const host = createHildararHost(EMBEDDED_DATA);
  const root = document.getElementById('app-root');
  {mount_fn}(root, host);
}})();
  </script>
</body>
</html>
"""
    out_path = STANDALONE_DIR / f"{slug}.html"
    out_path.write_text(html, encoding="utf-8")
    print(f"  [STANDALONE] {out_path.relative_to(ROOT)} ({out_path.stat().st_size:,} bytes)")


def main():
    if DIST_SITE.exists():
        shutil.rmtree(DIST_SITE)
    STANDALONE_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Copy Unified PWA assets into dist/site/
    shutil.copytree(ROOT / "src", DIST_SITE / "src")
    shutil.copytree(ROOT / "data", DIST_SITE / "data")
    if (ROOT / "assets").exists():
        shutil.copytree(ROOT / "assets", DIST_SITE / "assets")
    if (ROOT / "vendor").exists():
        shutil.copytree(ROOT / "vendor", DIST_SITE / "vendor")
    for fname in ("index.html", "manifest.webmanifest", "sw.js"):
        shutil.copy2(ROOT / "src" / "workbench" / fname, DIST_SITE / fname)
    (DIST_SITE / ".nojekyll").write_text("", encoding="utf-8")
    print(f"[PWA] Built unified GitHub Pages site -> {DIST_SITE.relative_to(ROOT)}")

    # Load all canonical JSON datasets
    def load(name):
        return json.loads((ROOT / "data" / name).read_text(encoding="utf-8"))

    meta = load("meta.json")
    ships_v2 = load("ships_v2.json")
    gift_rules = load("gift_rules.json")
    dead_folk = load("dead_folk.json")
    equipment_v1 = load("equipment_v1.json")
    combat_v1 = load("combat_v1.json")
    sacred_decks = load("sacred_decks.json")
    tongues_v08 = load("tongues_v08.json")
    chronicle_timeline = load("chronicle_timeline.json")
    atlas_v1 = load("atlas_v1.json")
    creator_v1 = load("creator_v1.json")
    cel_hildarar = load("cel_hildarar.json")
    earth_sky = load("earth_sky.json")
    wash_b64 = base64.b64encode((ROOT / "assets" / "hildarar_map_wash.webp").read_bytes()).decode("ascii")
    ink_b64 = base64.b64encode((ROOT / "assets" / "hildarar_map_ink.webp").read_bytes()).decode("ascii")
    sky_hild_b64 = base64.b64encode((ROOT / "assets" / "sky_hildarar.webp").read_bytes()).decode("ascii")
    sky_earth_b64 = base64.b64encode((ROOT / "assets" / "sky_earth.webp").read_bytes()).decode("ascii")
    wash_data_url = f"data:image/webp;base64,{wash_b64}"
    ink_data_url = f"data:image/webp;base64,{ink_b64}"
    sky_hild_data_url = f"data:image/webp;base64,{sky_hild_b64}"
    sky_earth_data_url = f"data:image/webp;base64,{sky_earth_b64}"

    core_common = [
        ROOT / "src" / "core" / "dice.js",
        ROOT / "src" / "core" / "survivor.js",
        ROOT / "src" / "core" / "xlsx-bridge.js",
        ROOT / "src" / "ui" / "host.js",
    ]

    # 2. Build all 8 Self-Contained Single-File HTMLs
    build_standalone(
        slug="survivor-ledger",
        title="Hildarar — Survivor Ledger, Guided Creator & Dead Folk",
        subtitle="TRPG 1.0.0 · 6-Step Lifepath Creator, Live Basket & .xlsx Bridge",
        js_files=core_common + [ROOT / "src" / "core" / "creator.js", ROOT / "src" / "tools" / "survivor-creator.js", ROOT / "src" / "tools" / "survivor-ledger.js"],
        mount_fn="mountSurvivorLedger",
        embedded_data={"meta": meta, "deadFolk": dead_folk, "creatorV1": creator_v1, "tonguesV08": tongues_v08},
    )

    build_standalone(
        slug="gift-tt-desk",
        title="Hildarar — The Gift & TT Live Desk",
        subtitle="Gift Chapter v3.1 · 3d6, Reactions & Fright/Basket",
        js_files=core_common + [ROOT / "src" / "core" / "gift.js", ROOT / "src" / "tools" / "gift-tt-desk.js"],
        mount_fn="mountGiftTTDesk",
        embedded_data={"meta": meta, "giftRules": gift_rules},
    )

    build_standalone(
        slug="naval-combat-v2",
        title="Hildarar — Naval Combat V2 Command Table",
        subtitle="75-Shield Hex Map · Wind, Postures, Impacts & Volleys",
        js_files=core_common + [ROOT / "src" / "core" / "gift.js", ROOT / "src" / "core" / "naval.js", ROOT / "src" / "tools" / "naval-combat-v2.js"],
        mount_fn="mountNavalCombat",
        embedded_data={"meta": meta, "shipsV2": ships_v2},
    )

    build_standalone(
        slug="equipment-workshop",
        title="Hildarar — Armour, Bag & Weapon Workshop",
        subtitle="TRPG 1.0.0 · Upgraded from WoS v0.7.3",
        js_files=core_common + [ROOT / "src" / "tools" / "equipment-workshop.js"],
        mount_fn="mountEquipmentWorkshop",
        embedded_data={"meta": meta, "equipmentV1": equipment_v1},
    )

    build_standalone(
        slug="combat-maneuvers",
        title="Hildarar — Combat Maneuvers & Wounding Desk",
        subtitle="TRPG 1.0.0 · Hit Locations, DR, Shock & Bleeding",
        js_files=core_common + [ROOT / "src" / "tools" / "combat-maneuvers.js"],
        mount_fn="mountCombatManeuvers",
        embedded_data={"meta": meta, "combatV1": combat_v1},
    )

    build_standalone(
        slug="sacred-decks",
        title="Hildarar — Sacred Decks & Fortune-Telling",
        subtitle="All 50 Cards · 6 Editions · Laying of Fate & Gods Rolls",
        js_files=core_common + [ROOT / "src" / "tools" / "sacred-decks.js"],
        mount_fn="mountSacredDecks",
        embedded_data={"meta": meta, "sacredDecks": sacred_decks},
    )

    build_standalone(
        slug="name-forge",
        title="Hildarar — Tongues & Name Forge 2.0",
        subtitle="Tongues Guideline v0.8 · Full Phonological Engine, 86 Roots & Lab",
        js_files=core_common + [ROOT / "src" / "core" / "tongues.js", ROOT / "src" / "tools" / "name-forge.js"],
        mount_fn="mountNameForge",
        embedded_data={"meta": meta, "tonguesV08": tongues_v08},
    )

    build_standalone(
        slug="chronicle-timeline",
        title="Hildarar — Chronicle of Tales & Sessions",
        subtitle="0–3821 ATG Master Timeline & 9 Canon Table Sessions",
        js_files=core_common + [ROOT / "src" / "tools" / "chronicle-timeline.js"],
        mount_fn="mountChronicleTimeline",
        embedded_data={"meta": meta, "chronicleTimeline": chronicle_timeline},
    )

    leaflet_css = (ROOT / "vendor" / "leaflet" / "leaflet.css").read_text(encoding="utf-8")
    leaflet_js = (ROOT / "vendor" / "leaflet" / "leaflet.js").read_text(encoding="utf-8")
    build_standalone(
        slug="world-atlas",
        title="Hildarar — Interactive World & Dream Atlas",
        subtitle="Leaflet CRS.Simple · 2x Illuminated Wash & Restored Ink · Cartographer Mode",
        js_files=core_common + [ROOT / "src" / "core" / "tongues.js", ROOT / "src" / "tools" / "world-atlas.js"],
        mount_fn="mountWorldAtlas",
        embedded_data={"meta": meta, "atlasV1": atlas_v1, "tonguesV08": tongues_v08, "mapWashDataUrl": wash_data_url, "mapInkDataUrl": ink_data_url},
        extra_css=leaflet_css,
        extra_head_js=leaflet_js,
    )

    build_standalone(
        slug="cel-hildarar",
        title="Cel de Hildarar — Observatory & Editable Star Atlas",
        subtitle="WebGL Sky Dome · 25 Elder God Constellations, The Sea Star & Earth 5,044-Star Sky",
        js_files=core_common + [ROOT / "src" / "tools" / "cel-hildarar.js"],
        mount_fn="mountCelHildarar",
        embedded_data={
            "meta": meta,
            "celHildarar": cel_hildarar,
            "earthSky": earth_sky,
            "sacredDecks": sacred_decks,
            "chronicleTimeline": chronicle_timeline,
            "skyHildDataUrl": sky_hild_data_url,
            "skyEarthDataUrl": sky_earth_data_url,
        },
        full_stage=True,
    )

    print("Build complete! (Unified PWA + 10 Standalone Offline HTMLs)")


if __name__ == "__main__":
    main()
