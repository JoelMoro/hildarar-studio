#!/usr/bin/env python3
"""Automated verification suite for Hildarar Studio data spine & 8-tool hybrid build."""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def test_data_spine():
    def load(name):
        return json.loads((ROOT / "data" / name).read_text(encoding="utf-8"))

    meta = load("meta.json")
    assert meta["ruleset"] == "TRPG 1.0.0"

    ships = load("ships_v2.json")
    assert len(ships["ships"]) == 6
    assert len(ships["skyRatings"]) == 5
    assert len(ships["roundSteps"]) == 8
    assert len(ships["seaWeapons"]) == 4
    assert len(ships["pcStations"]) == 8
    assert len(ships["openingEdges"]) == 4

    gift = load("gift_rules.json")
    assert len(gift["precisionLadder"]) == 7
    assert len(gift["drawLimitRungs"]) == 8
    assert len(gift["anchors"]) == 21
    assert len(gift["physicalTells"]) == 6
    assert len(gift["onirismTiers"]) == 4
    assert len(gift["orbitObjects"]) == 5
    assert len(gift["corruptionPaths"]) == 4
    assert len(gift["frightModifiers"]) == 8

    eq = load("equipment_v1.json")
    assert len(eq["armorTypes"]) == 32
    assert len(eq["locations"]) == 8
    assert len(eq["helmetTypes"]) == 6
    assert len(eq["faceMods"]) == 6
    assert len(eq["premadeBags"]) == 10
    assert len(eq["weaponUpgrades"]) == 7
    assert len(eq["codexItems"]) >= 140

    combat = load("combat_v1.json")
    assert len(combat["maneuvers"]) == 13
    assert len(combat["hitLocations"]) == 11
    assert len(combat["damageTypes"]) == 11
    assert len(combat["postures"]) == 6
    assert len(combat["critHit"]) == 16
    assert len(combat["critMiss"]) == 16
    assert len(combat["poisons"]) == 4
    assert len(combat["afflictions"]) == 8

    decks = load("sacred_decks.json")
    assert len(decks["gods"]) == 5
    assert len(decks["editions"]) == 5
    assert len(decks["relations"]) == 10
    assert len(decks["spreads"]) == 5
    assert sum(len(g["wardens"]) + 5 for g in decks["gods"]) == 50, "Expected 50 sacred cards"
    assert sum(len(g["sunQuotes"]) for g in decks["gods"]) == 20
    assert sum(len(g["dreamQuotes"]) for g in decks["gods"]) == 20

    tongues = load("tongues_v08.json")
    assert len(tongues["cultures"]) == 6
    assert len(tongues["roots"]) == 86
    assert sum(1 for r in tongues["roots"] if r.get("canon")) == 7
    assert len(tongues["titles"]) == 15
    assert len(tongues["mountainSuffixes"]) == 7
    assert len(tongues["mountainRegisters"]) == 3
    assert len(tongues["curated"]["silver"]) == 30
    assert len(tongues["silverSacred"]) == 10

    chron = load("chronicle_timeline.json")
    assert len(chron["calendar"]) == 4
    assert len(chron["months12"]) == 12
    assert len(chron["sessions"]) == 9
    assert len(chron["personThreads"]) == 3
    assert len(chron["placeThreads"]) == 3
    assert len(chron["undatedDetails"]) == 11
    assert sum(1 for e in chron["events"] if e["type"] == "Session") == 9
    assert len(set(e["id"] for e in chron["events"])) == len(chron["events"]), "Duplicate event ids in chronicle_timeline.json"
    atlas_ids = {p["id"] for p in load("atlas_v1.json")["places"]} | {p["id"] for p in load("atlas_v1.json")["dreamPlaces"]}
    for ev in chron["events"]:
        if ev.get("atlasId"):
            assert ev["atlasId"] in atlas_ids, f"Invalid atlasId in chronicle_timeline.json: {ev['id']} -> {ev['atlasId']}"

    atlas = load("atlas_v1.json")
    assert len(atlas["places"]) >= 25
    assert len(atlas["dreamPlaces"]) == 18
    assert len(atlas["routes"]) >= 8
    assert len(atlas["canonSessions"]) == 9
    assert len(atlas["tongueZones"]) == 6
    assert (ROOT / "assets" / "hildarar_map.jpg").exists()

    creator = load("creator_v1.json")
    assert len(creator["skills"]) >= 130
    assert len(creator["races"]) == 4
    assert len(creator["backgrounds"]) == 17
    assert len(creator["waysSpecs"]) == 48
    assert len(creator["wayDetails"]) == 17
    assert len(creator["lifeEvents"]) == 21
    assert len(creator["woundsScars"]) == 9
    # Forensic invariants: zero stray '»' choice prompts inside fixed skills, 48/48 exact spec matches!
    for bg in creator["backgrounds"]:
        for sk in bg["skills"]:
            assert not sk["name"].startswith("»"), f"Stray choice prompt in fixed skills: {bg['name']} -> {sk['name']}"
    for ws in creator["waysSpecs"]:
        wd = creator["wayDetails"].get(ws["way"])
        assert wd, f"Missing wayDetails for {ws['way']}"
        sp = wd["specs"].get(ws["spec"])
        assert sp and len(sp["specSkills"]) == 6 and len(sp["steps"]) >= 1, f"Spec mismatch/incomplete: {ws['key']}"
        assert len(wd["events"]) == 11, f"Events != 11 on {ws['way']}"
        assert len(wd["survival"]) == 6, f"Survival != 6 on {ws['way']}"
        if ws["way"] != "Scutier":
            assert len(wd["rewards"]) == 6, f"Rewards != 6 on {ws['way']}"

    cel = load("cel_hildarar.json")
    assert len(cel["defaultSky"]["constellations"]) == 25
    assert cel["defaultSky"]["seaStar"]["ra"] == 252
    assert len(cel["defaultSky"]["galaxies"]) == 3
    assert len(cel["bgStars"]) >= 2400
    assert (ROOT / "assets" / "sky_hildarar.webp").exists()
    assert (ROOT / "assets" / "sky_earth.webp").exists()

    earth = load("earth_sky.json")
    assert len(earth["stars"]) >= 5000
    assert len(earth["constellations"]) >= 88

    print("[PASS] All 13 canonical JSON datasets, Cel de Hildarar sky textures, 48 Way/Spec tables & 17 Backgrounds validated.")


def test_build_outputs():
    res = subprocess.run([sys.executable, str(ROOT / "scripts" / "build.py")], capture_output=True, text=True)
    assert res.returncode == 0, f"Build failed:\n{res.stderr}"

    site = ROOT / "dist" / "site"
    expected = [
        "index.html",
        "manifest.webmanifest",
        "sw.js",
        ".nojekyll",
        "assets/hildarar_map.jpg",
        "assets/sky_hildarar.webp",
        "assets/sky_earth.webp",
        "vendor/leaflet/leaflet.js",
        "vendor/leaflet/leaflet.css",
        "standalone/world-atlas.html",
        "standalone/cel-hildarar.html",
        "standalone/survivor-ledger.html",
        "standalone/gift-tt-desk.html",
        "standalone/naval-combat-v2.html",
        "standalone/equipment-workshop.html",
        "standalone/combat-maneuvers.html",
        "standalone/sacred-decks.html",
        "standalone/name-forge.html",
        "standalone/chronicle-timeline.html",
    ]
    for rel in expected:
        p = site / rel
        assert p.exists(), f"Missing build artifact: {rel}"
        if rel.endswith(".html"):
            txt = p.read_text(encoding="utf-8")
            assert len(txt) > 500, f"HTML unexpectedly small: {rel}"
            if "standalone/" in rel:
                script_part = txt.split("<script>", 1)[1]
                assert "\nimport " not in script_part, f"Stray import in {rel}"
                assert "\nexport " not in script_part, f"Stray export in {rel}"
    print("[PASS] Unified PWA and all 10 Standalone Single-File HTMLs built cleanly.")


def test_esm_imports():
    """Verify every named ES module import in src/**/*.js resolves to an actual export in the target file."""
    import re
    src_root = ROOT / "src"
    imp_re = re.compile(r"import\s+\{([^}]+)\}\s+from\s+['\"]([^'\"]+)['\"]")
    exp_re = re.compile(r"export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z0-9_$]+)")
    exports_cache = {}
    for jf in src_root.rglob("*.js"):
        txt = jf.read_text(encoding="utf-8")
        exports_cache[jf.resolve()] = set(exp_re.findall(txt))
    for jf in src_root.rglob("*.js"):
        txt = jf.read_text(encoding="utf-8")
        for m in imp_re.finditer(txt):
            names = [n.strip().split(" as ")[0].strip() for n in m.group(1).split(",") if n.strip()]
            rel_spec = m.group(2).split("?")[0]
            target = (jf.parent / rel_spec).resolve()
            assert target in exports_cache, f"Broken import path in {jf.name}: {rel_spec}"
            for name in names:
                assert name in exports_cache[target], f"Missing export '{name}' in {target.name} (imported by {jf.name})"
    print("[PASS] All ES module named imports verified against exports across src/**/*.js.")


if __name__ == "__main__":
    test_data_spine()
    test_esm_imports()
    test_build_outputs()
    print("ALL HILDARAR STUDIO CHECKS PASSED!")
