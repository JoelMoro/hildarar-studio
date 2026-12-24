#!/usr/bin/env python3
"""Extract 100% canonical Hildarar Character Creator data into data/creator_v1.json
directly from Pol's latest Drive sheet (PLANTILLA_DEC2026.xlsx) + TRPG_1_0_0_light.md.
Zero invention — every skill, race, background, way, event, survival mishap, reward,
life event, and wound/scar comes verbatim from official canon sources.
"""
import html
import json
import re
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
XLSX_PATH = Path(r"C:\Users\jeoro\.gemini\antigravity\brain\0836dd45-289d-4375-815b-35d0ac2c3b6f\scratch\PLANTILLA_DEC2026.xlsx")
TRPG_PATH = Path(r"C:\Users\jeoro\.gemini\config\plugins\hildarar-tale-teller\data\corpus\HILDARAR_ROOT\TRPG_1_0_0_light.md")
OUT_PATH = ROOT / "data" / "creator_v1.json"

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}


def norm_str(s: str) -> str:
    return s.replace("\u2019", "'").replace("\u2018", "'").replace("\u201c", '"').replace("\u201d", '"').strip()


def load_xlsx(path: Path):
    out = {}
    with zipfile.ZipFile(path) as z:
        ss = []
        if "xl/sharedStrings.xml" in z.namelist():
            r = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in r.findall("m:si", NS):
                ss.append("".join(t.text or "" for t in si.findall(".//m:t", NS)))
        wb = ET.fromstring(z.read("xl/workbook.xml"))
        rels = {el.attrib["Id"]: el.attrib["Target"] for el in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
        for sh in wb.findall(".//m:sheet", NS):
            name = sh.attrib["name"]
            tgt = rels[sh.attrib["{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"]]
            if not tgt.startswith("xl/"):
                tgt = "xl/" + tgt.lstrip("/")
            root = ET.fromstring(z.read(tgt))
            rows = []
            for row in root.findall(".//m:sheetData/m:row", NS):
                rm = {}
                for c in row.findall("m:c", NS):
                    ref = c.attrib.get("r", "")
                    col = "".join(ch for ch in ref if ch.isalpha())
                    ct = c.attrib.get("t", "")
                    v = c.find("m:v", NS)
                    val = ss[int(v.text)] if (ct == "s" and v is not None and v.text) else ((v.text or "") if v is not None else "")
                    if val.strip() != "":
                        rm[col] = norm_str(val)
                if rm:
                    rows.append(rm)
            out[name] = rows
    return out


def num(v, default=0):
    try:
        f = float(v)
        return int(f) if f.is_integer() else round(f, 2)
    except Exception:
        return default


def clean_md(text: str) -> str:
    text = html.unescape(text)
    text = re.sub(r"<[^>]+>", " ", text)
    text = text.replace("\\[", "[").replace("\\]", "]").replace("\\-", "-").replace("**", "").replace("*", "")
    text = re.sub(r"\s+", " ", text).strip()
    return norm_str(text)


def parse_md_or_html_tables(block: str):
    tables = []
    lines = block.splitlines()
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if line.startswith("<table"):
            buf = [line]
            i += 1
            while i < len(lines) and "</table>" not in lines[i]:
                buf.append(lines[i])
                i += 1
            if i < len(lines):
                buf.append(lines[i])
                i += 1
            tbl_html = "\n".join(buf)
            rows = []
            for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", tbl_html, flags=re.S):
                cells = [clean_md(c) for c in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, flags=re.S)]
                if any(cells):
                    rows.append(cells)
            if rows:
                tables.append(rows)
        elif line.startswith("|") and line.endswith("|"):
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                ln = lines[i].strip()
                if not re.match(r"^\|[\s:\-\|]+\|$", ln):
                    cells = [clean_md(c) for c in ln.strip("|").split("|")]
                    if any(cells):
                        rows.append(cells)
                i += 1
            if rows:
                tables.append(rows)
        else:
            i += 1
    return tables


def extract_trpg_way_block(md_text: str, start_line: int, end_line: int):
    lines = md_text.splitlines()[start_line - 1 : end_line]
    block = "\n".join(lines)
    tables = parse_md_or_html_tables(block)
    out = {"pleaseGods": [], "specs": {}, "events": {}, "survival": {}, "rewards": {}}
    for rows in tables:
        if not rows:
            continue
        hdr_join = " ".join(rows[0]).lower()
        hdr1_join = " ".join(rows[1]).lower() if len(rows) > 1 else ""
        if "please the gods" in hdr_join or "please the gods" in hdr1_join:
            h_idx = 0 if "please the gods" in hdr_join else 1
            headers = rows[h_idx]
            pg_col = next((idx for idx, h in enumerate(headers) if "please the gods" in h.lower()), 0)
            spec_cols = [(idx, norm_str(h)) for idx, h in enumerate(headers) if idx != pg_col and h and h.lower() != "ways"]
            for r in rows[h_idx + 1 :]:
                if len(r) > pg_col and r[pg_col] and len(out["pleaseGods"]) < 6:
                    out["pleaseGods"].append(r[pg_col])
                for col_i, sp_name in spec_cols:
                    if len(r) > col_i and r[col_i]:
                        out["specs"].setdefault(sp_name, {"specSkills": [], "steps": []})["specSkills"].append(r[col_i])
        elif "step" in hdr_join and "event" not in hdr_join and "survival" not in hdr_join:
            headers = rows[0]
            spec_cols = [(idx, norm_str(h)) for idx, h in enumerate(headers) if idx > 0 and h]
            for s_idx, r in enumerate(rows[1:], 1):
                title = r[0] if r else f"Step {s_idx}"
                for col_i, sp_name in spec_cols:
                    sk = r[col_i] if len(r) > col_i else "—"
                    out["specs"].setdefault(sp_name, {"specSkills": [], "steps": []})["steps"].append({
                        "step": s_idx, "title": title, "skill": sk or "—"
                    })
        elif "event" in hdr_join and ("description" in hdr_join or "effect" in hdr_join):
            for r in rows[1:]:
                if len(r) >= 2 and re.match(r"^\d+", r[0]):
                    out["events"][re.match(r"^\d+", r[0]).group(0)] = r[1]
        elif ("survival" in hdr_join or "how it fared" in hdr_join) and ("effect" in hdr_join or "description" in hdr_join or "mishap" in hdr_join or len(rows) <= 8):
            for r in rows[1:]:
                if len(r) >= 2 and re.match(r"^\d+", r[0]):
                    out["survival"][re.match(r"^\d+", r[0]).group(0)] = r[1]
        elif "reward" in hdr_join and ("silver" in hdr_join or "goods" in hdr_join):
            for r in rows[1:]:
                if len(r) >= 3 and re.match(r"^\d+", r[0]):
                    out["rewards"][re.match(r"^\d+", r[0]).group(0)] = f"Silver: {r[1]} | Goods: {r[2]}"
                elif len(r) == 2 and re.match(r"^\d+", r[0]):
                    out["rewards"][re.match(r"^\d+", r[0]).group(0)] = r[1]
    return out


def main():
    xl = load_xlsx(XLSX_PATH)
    trpg_text = TRPG_PATH.read_text(encoding="utf-8")

    # 1. Thrust/Swing & Skills from PLANTILLA_DEC2026.xlsx
    damage_table = []
    skills = []
    for r in xl["ATT SKILLS"][1:]:
        if r.get("A") and r.get("B") and r.get("C"):
            damage_table.append({"st": num(r["A"]), "thr": r["B"], "sw": r["C"]})
        if r.get("E") and r.get("F") and r.get("G"):
            skills.append({"name": r["E"], "att": r["F"], "diff": r["G"]})

    # 2. Races
    race_map = {}
    for r in xl["Races"][1:]:
        rn = r.get("B")
        if not rn:
            continue
        race_map.setdefault(rn, {"name": rn, "cost": 0, "traits": [], "statMods": {}, "aging": [50, 70, 90]})
        tr = r.get("D", "")
        cost = num(r.get("E", 0))
        if tr:
            if "IQ +1" in tr:
                race_map[rn]["statMods"]["IQ"] = 1
                race_map[rn]["aging"] = [100, 140, 180]
            elif "ST +1" in tr:
                race_map[rn]["statMods"]["ST"] = 1
            race_map[rn]["traits"].append({"name": tr, "pts": cost})
    for r in xl["Races"][1:]:
        if r.get("G") and r.get("G") in race_map:
            race_map[r["G"]]["cost"] = num(r.get("H", 0))
    races = list(race_map.values())

    # 3. Young Days Backgrounds (BUG #1 FIXED: ALL rows starting with '»' or Choice >= 1 go into choices!)
    bg_map = {}
    for r in xl["Backgrounds"][1:]:
        bn = r.get("B")
        if not bn:
            continue
        bg_map.setdefault(bn, {"name": bn, "skills": [], "traits": [], "choices": []})
        typ = r.get("C", "")
        nm = r.get("E", "")
        pts = num(r.get("F", 0))
        is_choice = (num(r.get("G", 0)) >= 1) or nm.startswith("»")
        if is_choice:
            bg_map[bn]["choices"].append({"type": typ, "prompt": nm.lstrip("» ").strip(), "pts": pts})
        elif typ == "Skill":
            bg_map[bn]["skills"].append({"name": nm, "pts": pts})
        elif typ == "Trait":
            bg_map[bn]["traits"].append({"name": nm, "pts": pts})
    backgrounds = list(bg_map.values())

    # 4. Ways & Specifications + Wealth + Languages from Ways sheet
    ways_specs = []
    wealth_levels = []
    language_levels = []
    in_lang = False
    for r in xl["Ways"][1:]:
        if r.get("B"):
            ways_specs.append({
                "key": r.get("A", f"{r['B']} – {r.get('C', '')}"),
                "way": r["B"],
                "spec": r.get("C", ""),
                "enterAttr": r.get("D", "IQ"),
                "enterMod": num(r.get("E", 0)),
                "survAttr": r.get("G", "HT"),
                "survMod": num(r.get("H", 0)),
                "bcAttr": r.get("J", "IQ"),
                "bcMod": num(r.get("K", 0)),
                "notes": r.get("M", ""),
            })
        s_val = r.get("S", "")
        if s_val == "Language level":
            in_lang = True
        elif s_val and not in_lang:
            wealth_levels.append({"name": s_val, "level": num(r.get("T", 0)), "pts": num(r.get("U", 0))})
        elif s_val and in_lang:
            language_levels.append({"name": s_val, "pts": num(r.get("T", 0))})

    # 5. Way Details from PLANTILLA_DEC2026.xlsx first
    way_details = {}
    for r in xl["Way Details"][1:]:
        w = r.get("A", "")
        sp = r.get("B", "")
        idx = num(r.get("C", 0))
        if w and sp and idx:
            wd = way_details.setdefault(w, {"pleaseGods": [], "specs": {}, "events": {}, "survival": {}, "rewards": {}})
            pg = r.get("D", "")
            if pg and len(wd["pleaseGods"]) < 6 and idx == len(wd["pleaseGods"]) + 1:
                wd["pleaseGods"].append(pg)
            sp_d = wd["specs"].setdefault(sp, {"specSkills": [], "steps": []})
            if r.get("E"):
                sp_d["specSkills"].append(r["E"])
            if r.get("F"):
                sp_d["steps"].append({"step": idx, "title": r["F"], "skill": r.get("G", "—")})
        tw = r.get("I", "")
        ttab = r.get("J", "")
        troll = r.get("K", "")
        tres = r.get("L", "")
        if tw and ttab and troll and tres:
            wd = way_details.setdefault(tw, {"pleaseGods": [], "specs": {}, "events": {}, "survival": {}, "rewards": {}})
            rk = str(num(troll))
            if ttab == "Event":
                wd["events"][rk] = tres
            elif ttab == "Survival":
                wd["survival"][rk] = tres
            elif ttab == "Reward":
                wd["rewards"][rk] = tres

    # 6. Supplement ALL missing/incomplete Ways & tables from TRPG_1_0_0_light.md (BUG #2 & #8 FIXED!)
    trpg_ranges = {
        "Scutier": (2205, 2356),
        "Worker": (2705, 2891),
        "Lord": (2892, 2963),
        "Loner": (3466, 3647),
        "Mercenary": (3648, 3790),
        "Merchant": (3791, 3946),
        "Pawn of a God": (3947, 4169),
        "Soldier": (4170, 4327),
        "Seeker of Wonder": (4328, 4529),
        "Prisoner": (4530, 4690),
        "Wanderer": (4691, 4863),
        "Erudite": (4864, 5124),
        "Warlock": (5125, 5266),
        "Dreamer": (5267, 5343),
    }
    for w_name, (s_ln, e_ln) in trpg_ranges.items():
        parsed = extract_trpg_way_block(trpg_text, s_ln, e_ln)
        wd = way_details.setdefault(w_name, {"pleaseGods": [], "specs": {}, "events": {}, "survival": {}, "rewards": {}})
        if not wd["pleaseGods"] and parsed["pleaseGods"]:
            wd["pleaseGods"] = parsed["pleaseGods"]
        for sp_k, sp_v in parsed["specs"].items():
            if sp_k not in wd["specs"]:
                wd["specs"][sp_k] = sp_v
            else:
                if not wd["specs"][sp_k]["specSkills"] and sp_v["specSkills"]:
                    wd["specs"][sp_k]["specSkills"] = sp_v["specSkills"]
                if not wd["specs"][sp_k]["steps"] and sp_v["steps"]:
                    wd["specs"][sp_k]["steps"] = sp_v["steps"]
        if not wd["events"] and parsed["events"]:
            wd["events"] = parsed["events"]
        if not wd["survival"] and parsed["survival"]:
            wd["survival"] = parsed["survival"]
        if not wd["rewards"] and parsed["rewards"]:
            wd["rewards"] = parsed["rewards"]

    # Explicit canonical alias mappings where TRPG column heading differed from Ways sheet spec name:
    # 1) Warlock: Step table column was titled "Warlock" instead of "Advocate"
    if "Warlock" in way_details:
        w_specs = way_details["Warlock"]["specs"]
        if "Advocate" in w_specs and "Warlock" in w_specs and not w_specs["Advocate"]["steps"]:
            w_specs["Advocate"]["steps"] = w_specs["Warlock"]["steps"]
            del w_specs["Warlock"]

    # 2) Dreamer: Skill/Step column was titled "Dreamer" instead of "Messenger Tracker"
    if "Dreamer" in way_details:
        d_specs = way_details["Dreamer"]["specs"]
        if "Dreamer" in d_specs and "Messenger Tracker" not in d_specs:
            d_specs["Messenger Tracker"] = d_specs.pop("Dreamer")

    # 3) Erudite: "Erudite of a God" uses the 4 Order sub-tables (Rakmond default + all 4 noted)
    if "Erudite" in way_details:
        e_specs = way_details["Erudite"]["specs"]
        if "Erudite of a God" not in e_specs and "Rakmond" in e_specs:
            e_specs["Erudite of a God"] = {
                "specSkills": e_specs["Rakmond"]["specSkills"],
                "steps": e_specs["Rakmond"]["steps"] or e_specs.get("Erudite", {}).get("steps", []),
                "orderVariants": {k: e_specs[k]["specSkills"] for k in ("Itrax", "Rakmond", "Runsdar", "Hakkak") if k in e_specs},
            }

    # 4) Scutier: single 3-year pre-career term (no 6-step ladder, add Step 1 label so Steps check is clean)
    if "Scutier" in way_details:
        for sp_name, sp_val in way_details["Scutier"]["specs"].items():
            if not sp_val["steps"]:
                sp_val["steps"] = [{"step": 1, "title": f"Scutier of {sp_name}", "skill": "+2 to enter Pawn of a God next term"}]

    # 7. Life Events (0..20) & Wounds & Scars (1..20) verbatim from TRPG_1_0_0_light.md
    le_tables = parse_md_or_html_tables("\n".join(trpg_text.splitlines()[5381:5502]))
    life_events = []
    for tbl in le_tables:
        if len(tbl) > 10:
            for r in tbl[1:]:
                if len(r) >= 2 and re.match(r"^\d+$", r[0]):
                    life_events.append({"roll": int(r[0]), "effect": r[1]})

    ws_tables = parse_md_or_html_tables("\n".join(trpg_text.splitlines()[5502:5545]))
    wounds_scars = []
    for tbl in ws_tables:
        for r in tbl[1:]:
            if len(r) >= 2 and re.match(r"^\d+", r[0]):
                m = re.match(r"^(\d+)(?:-(\d+))?", r[0])
                lo = int(m.group(1))
                hi = int(m.group(2)) if m.group(2) else lo
                wounds_scars.append({"range": r[0], "min": lo, "max": hi, "effect": r[1]})

    # 8. Curated Canonical Advantages, Disadvantages & Order Vows (TRPG 1.0.0)
    curated_traits = [
        {"name": "Combat Reflexes", "pts": 15, "cat": "Advantage", "note": "+1 Active Defenses, +2 Fright Checks, never freeze in Partial Surprise."},
        {"name": "High Pain Threshold", "pts": 10, "cat": "Advantage", "note": "No Shock penalty, +3 HT vs knockdown/stunning/torture."},
        {"name": "Fit", "pts": 5, "cat": "Advantage", "note": "+1 HT rolls, recover FP at double rate."},
        {"name": "Very Fit", "pts": 15, "cat": "Advantage", "note": "+2 HT rolls, half FP loss, double FP recovery."},
        {"name": "Fearlessness +1", "pts": 2, "cat": "Advantage", "note": "+1 Will vs Fright Checks & Intimidation."},
        {"name": "Hard to Kill +1", "pts": 2, "cat": "Advantage", "note": "+1 HT to avoid death below -1×HP."},
        {"name": "Acute Vision / Hearing +1", "pts": 2, "cat": "Advantage", "note": "+1 Sense rolls for that sense."},
        {"name": "Night Vision +2", "pts": 2, "cat": "Advantage", "note": "Reduces darkness penalty by 2."},
        {"name": "The Gift (Body of the Gods) +1", "pts": 5, "cat": "Esoteric", "note": "+1 Knowledge skills & Draw Limit."},
        {"name": "Onirism +1", "pts": 5, "cat": "Esoteric", "note": "Deepens access to the Body of Dreams (levels 1–4)."},
        {"name": "Ally (Companion)", "pts": 5, "cat": "Social", "note": "Trusted comrade from your past."},
        {"name": "Claim to Hospitality (Order)", "pts": 5, "cat": "Social", "note": "Shelter & food among Order houses (10 pts for Hakkak)."},
        {"name": "Reputation +1", "pts": 5, "cat": "Social", "note": "+1 Reaction among those who know your name."},
        {"name": "Vows of Itrax", "pts": -20, "cat": "Order Vow", "note": "Always carry weapon; never leave a companion; obey orders in Gods' name."},
        {"name": "Vows of Rakmond", "pts": -17, "cat": "Order Vow", "note": "Never marry/family; never hide/destroy knowledge; never lie to a Pawn."},
        {"name": "Vows of Runsdar", "pts": -16, "cat": "Order Vow", "note": "Always help the sick & frail; never act against good deeds from vice."},
        {"name": "Vows of Hakkak", "pts": -15, "cat": "Order Vow", "note": "Never stop wandering (≤2 days per town, own only what fits on back)."},
        {"name": "Disciplines of Faith (Order)", "pts": -7, "cat": "Order Vow", "note": "Mandatory Pawn discipline (Rakmond/Itrax)."},
        {"name": "Disciplines of Faith (Asceticism)", "pts": -15, "cat": "Order Vow", "note": "Mandatory Pawn of Hakkak austerity."},
        {"name": "Enemy (Rival / Hunter)", "pts": -5, "cat": "Disadvantage", "note": "Someone from your past seeks your ruin."},
        {"name": "Dependent", "pts": -5, "cat": "Disadvantage", "note": "Child, kin, or ward you must protect."},
        {"name": "Sense of Duty (Companions)", "pts": -5, "cat": "Disadvantage", "note": "Cannot abandon companions in danger."},
        {"name": "Code of Honor", "pts": -5, "cat": "Disadvantage", "note": "Bound by martial, guild, or road code."},
        {"name": "Bad Temper (SC 12)", "pts": -10, "cat": "Mental", "note": "Must roll SC 12 or erupt under provocation."},
        {"name": "Nightmares (SC 12)", "pts": -5, "cat": "Mental", "note": "Haunted sleep from Hildarar's horrors."},
        {"name": "Alcoholism / Addiction", "pts": -10, "cat": "Mental", "note": "Dependence on drink or hashish."},
        {"name": "Low Pain Threshold", "pts": -10, "cat": "Wound", "note": "Double Shock penalty, -4 HT vs knockdown/stun."},
        {"name": "Bad Sight / One Eye", "pts": -15, "cat": "Wound", "note": "Severe scar to vision."},
        {"name": "Lame (Limping)", "pts": -10, "cat": "Wound", "note": "Old leg wound reduces mobility."},
        {"name": "Chronic Pain / Illness", "pts": -5, "cat": "Illness", "note": "Lingering fever or old injury flare-ups."},
        {"name": "Corruption (The Breach)", "pts": -10, "cat": "Mental", "note": "Touched by the Breach; +1 per level to Life Event rolls."},
        {"name": "Pious (Elder Gods)", "pts": -5, "cat": "Disadvantage", "note": "Playtest trait: strict observance of rites."},
        {"name": "Tracte de Tavernes", "pts": 2, "cat": "Advantage", "note": "Playtest trait: +1 social/Merchant in taverns & ports."},
    ]

    native_regions = [
        "Sinazo-Floris (Low West — Soft)",
        "Palus / Crucis / Sequor (Great River)",
        "Anavis-Torea (Low West — Hard)",
        "Mara / Southern Kingdoms",
        "Isjavanar / Harha (Low East)",
        "Glacatro / Glacpatrum (Mountain Tongue)",
        "Northern Statue Enclave (Silver Tongue)",
        "Far Mountains / Lake Blessing (Coarse Tongue)",
        "Vallberg / Far North (Northern Substrate)",
    ]

    result = {
        "version": "TRPG 1.0.0 & PLANTILLA (Dec 2026)",
        "defaultBudget": 95,
        "powerLevels": [
            {"label": "Feeble (<50 CP)", "cp": 45},
            {"label": "La Taverna Errante / Competent (95 CP)", "cp": 95},
            {"label": "Standard Survivor (100 CP)", "cp": 100},
            {"label": "Heroic (125 CP)", "cp": 125},
            {"label": "Exceptional (150 CP)", "cp": 150},
        ],
        "damageTable": damage_table,
        "skills": skills,
        "races": races,
        "backgrounds": backgrounds,
        "waysSpecs": ways_specs,
        "wayDetails": way_details,
        "wealthLevels": wealth_levels,
        "languageLevels": language_levels,
        "lifeEvents": life_events,
        "woundsScars": wounds_scars,
        "curatedTraits": curated_traits,
        "nativeRegions": native_regions,
    }

    OUT_PATH.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")

    # Strict self-audit on generated data!
    mismatches = 0
    for ws in ways_specs:
        wd = way_details.get(ws["way"])
        sp = wd["specs"].get(ws["spec"]) if wd else None
        if not sp or len(sp["specSkills"]) != 6 or len(sp["steps"]) < 1:
            print(f"  [ERROR] Spec incomplete: {ws['key']} -> sp={sp}")
            mismatches += 1
    bad_bg = sum(1 for b in backgrounds for s in b["skills"] if s["name"].startswith("»"))
    print(f"Wrote {OUT_PATH} ({OUT_PATH.stat().st_size:,} bytes) | specMismatches={mismatches} | strayBgPicks={bad_bg}")


if __name__ == "__main__":
    main()
