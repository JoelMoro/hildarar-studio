// Hildarar Tongues v0.8 — Complete Historical Linguistics & Phonological Evolution Engine
// Ported faithfully from Pol Chacón's hildarar_name_forge_1126.html & Hildarar_Tongues_Guideline_v0.8.md
// Includes deterministic Lab Evolution, Silver Tongue Stop Auditor, Sacred Reversal & Mountain Hard-Rule Checker.

const M_ONSET = ['', 's', 'v', 'n', 'm', 'r', 'l', 'f', 'c', 't', 'd', 'sh', 'p'];
const M_NUC = ['a', 'e', 'i', 'o', 'u'];
const M_LONG = { a: 'ā', e: 'ē', i: 'ī', o: 'ō', u: 'ū' };
const M_SHORT = { ā: 'a', ē: 'e', ī: 'i', ō: 'o', ū: 'u' };
const M_CLUS = ['nt', 'ns', 'ct', 'nd', 'rv', 'lv', 'rc', 'st', 'nc', 'gn', 'll', 'ss', 'x'];
const END_PERSON = ['us', 'us', 'is', 'an', 'ar', 'or', 'o', 'ius', 'a', 'ia', 'ina', 'ella'];
const END_M = ['us', 'us', 'or', 'is', 'an', 'ar', 'ius', 'o'];
const END_F = ['a', 'a', 'ia', 'ina', 'ella', 'is', 'ea'];
const END_PLACE = ['a', 'a', 'um', 'is', 'ia', 'ium', 'ana'];
const LIT_END = ['us', 'or', 'ia', 'is', 'ax', 'um'];
const HYPO_END = ['i', 'a', 'o', 'in', 'el', 'et', 'ka', 'us'];

const SIL_ONSET = ['l', 'm', 'n', 'w', 'v', 'r', 's', 'h', '', '', '', ''];
const SIL_NUC = ['a', 'e', 'i', 'o', 'u', 'au', 'ai', 'ea', 'ā', 'ē', 'ī', 'ō', 'ū'];
const SIL_CODA = ['m', 'n', 'l', 'r', '', '', '', ''];
const SIL_LIQ = 'lmnwvrsh';

const REL_W = ['above', 'below', 'beyond', 'under', 'by', 'near'];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function isV(c) {
  return Boolean(c) && 'aeiouāēīōū'.includes(c);
}

function cap(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

function stripMacrons(s) {
  return String(s ?? '').replace(/[āēīōū]/g, (c) => M_SHORT[c] || c);
}

// ===========================================================================
// 1. ORDERED PHONOLOGICAL SOUND-CHANGE CHAINS (Pol's Exact Rules)
// ===========================================================================

export function toMountain(word, kind = 'person', gender = 'm', { deterministic = false, trace = null } = {}) {
  let s = String(word ?? '').trim().toLowerCase();
  if (!s) return '';
  const log = (rule, before, after) => {
    if (trace && before !== after) trace.push({ stage: 'Old → Mountain', rule, before, after });
  };

  // R1: Latin re-spelling & aspirate/labiovelar simplification
  const r1 = s
    .replace(/kh/g, 'ch')
    .replace(/kw/g, 'qu')
    .replace(/gw/g, 'gu')
    .replace(/bh/g, 'b')
    .replace(/dh/g, 'd')
    .replace(/gh/g, 'g')
    .replace(/k/g, 'c')
    .replace(/j/g, 'i')
    .replace(/w/g, 'v');
  log('R1 Latin re-spelling (k→c, kw→qu, bh/dh/gh→b/d/g, w→v)', s, r1);
  s = r1;

  // R2: Laryngeal loss with compensatory vowel lengthening (ruk' -> rūc)
  const r2 = s.replace(/([aeiou])([^aeiou']*)'/g, (_, v, c) => (M_LONG[v] || v) + c).replace(/'/g, '');
  log('R2 Laryngeal loss + compensatory lengthening', s, r2);
  s = r2;

  // R3: Lenition of h (after consonant, between vowels, word-final)
  const r3 = s.replace(/([^aeiouāēīōū])h/g, '$1').replace(/([aeiouāēīōū])h(?=[aeiouāēīōū])/g, '$1').replace(/h$/, '');
  log('R3 Lenition of h (Moldhur→Moldur)', s, r3);
  s = r3;

  // R4: Repair un-Latin consonant clusters with weakened -i-
  const LAT_ON = ['cr', 'dr', 'tr', 'br', 'gr', 'fr', 'pr', 'cl', 'pl', 'fl', 'sc', 'st', 'sp', 'ch'];
  const MED_OK = ['ct', 'nt', 'ns', 'nd', 'nr', 'rn', 'rm', 'rc', 'rg', 'rt', 'rd', 'rs', 'lv', 'lc', 'lg', 'ld', 'lt', 'lm', 'sd', 'mn', 'gn', 'mb', 'mp', 'nc', 'ng', 'pt', 'gm'];
  const beforeClus = s;
  if (s.length >= 2 && !isV(s[0]) && !isV(s[1]) && !LAT_ON.includes(s.slice(0, 2))) {
    s = s[0] + 'i' + s.slice(1);
  }
  let t = '';
  for (let i = 0; i < s.length; i++) {
    t += s[i];
    const a = s[i];
    const b = s[i + 1] || '';
    if (b && !isV(a) && !isV(b) && a !== b && !MED_OK.includes(a + b) && !LAT_ON.includes(a + b)) {
      t += 'i';
    }
  }
  s = t;
  log('R4 Un-Latin cluster repair (-i-)', beforeClus, s);

  // R5: Latin termination
  const beforeEnd = s;
  if (s.length && !isV(s[s.length - 1]) && kind !== 'bare') {
    if (deterministic) {
      s += kind === 'place' ? 'a' : (gender === 'f' ? 'a' : 'us');
    } else if (kind === 'person') {
      s += pick(gender === 'f' ? END_F : gender === 'm' ? END_M : END_PERSON);
    } else {
      s += pick(END_PLACE);
    }
  }
  log('R5 Latin termination', beforeEnd, s);

  // R6: Lengthen open penultimate vowel (Persian melody + Latin stress law)
  const beforeLong = s;
  const idx = [...s].map((c, i) => (isV(c) ? i : -1)).filter((i) => i >= 0);
  if (idx.length >= 2) {
    const p = idx[idx.length - 2];
    const open = !isV(s[p + 1] || '') && isV(s[p + 2] || '');
    if (open && M_LONG[s[p]]) {
      s = s.slice(0, p) + M_LONG[s[p]] + s.slice(p + 1);
    }
  }
  log('R6 Open penultimate vowel lengthening', beforeLong, s);

  // R7: Optional early unstressed a -> e weakening (random mode only)
  if (!deterministic) {
    const firstA = s.indexOf('a');
    if (firstA > 1 && firstA < s.length - 3 && Math.random() < 0.5) {
      s = s.slice(0, firstA) + 'e' + s.slice(firstA + 1);
    }
  }

  return cap(s);
}

export function toLowW(word, sub = 'w', { deterministic = false, trace = null } = {}) {
  let s = String(word ?? '').trim().toLowerCase();
  if (!s) return '';
  const log = (rule, before, after) => {
    if (trace && before !== after) trace.push({ stage: sub === 'wt' ? 'Mountain → Low West (Hard)' : 'Mountain → Low West (Soft)', rule, before, after });
  };

  // L1: Lose vowel length
  const l1 = stripMacrons(s);
  log('L1 Vowel length lost', s, l1);
  s = l1;

  // L3: Merge sibilants
  const l3 = s.replace(/sh/g, 's').replace(/x/g, 's');
  log('L3 Sibilant merger (sh/x → s)', s, l3);
  s = l3;

  // L4 & W1: Erode Latin endings
  const l4 = s.replace(/ius$/, 'io').replace(/ium$/, 'io').replace(/us$/, 'o').replace(/ia$/, 'ea').replace(/um$/, 'o');
  log('L4/W1 Ending erosion (-us/-um→-o, -ia→-ea)', s, l4);
  s = l4;

  // W2: Palatalization (c before e/i -> z)
  if (deterministic || Math.random() < 0.6) {
    const w2 = s.replace(/c(?=[ei])/g, 'z');
    log('W2 Palatalization (c before e/i → z)', s, w2);
    s = w2;
  }

  // L5: Romance lenition (single voiceless stops voice; geminates simplify without voicing)
  const l5a = s
    .replace(/([aeiou])c(?=[aeiou])/g, '$1g')
    .replace(/([aeiou])t(?=[aeiou])/g, '$1d')
    .replace(/([aeiou])p(?=[aeiou])/g, '$1b');
  const l5b = l5a.replace(/cc/g, 'c').replace(/tt/g, 't').replace(/ll/g, 'l').replace(/pp/g, 'p');
  log('L5 Romance lenition (intervocalic c/t/p→g/d/b; cc→c)', s, l5b);
  s = l5b;

  // L2: Medial syncope
  if (!deterministic) {
    const idx = [...s].map((c, i) => (isV(c) ? i : -1)).filter((i) => i >= 0);
    if (idx.length >= 3) {
      for (let k = 1; k < idx.length - 1; k++) {
        const i = idx[k];
        if (!isV(s[i - 1]) && !isV(s[i + 1]) && Math.random() < 0.5) {
          const t = s.slice(0, i) + s.slice(i + 1);
          if (!/[^aeiou]{3}/.test(t) && !/[cgtdpb]{2}/.test(t)) {
            s = t;
            break;
          }
        }
      }
    }
  }

  // W3: Stressed short o -> ue (Sinazo-Floris Soft West only)
  if (sub === 'w' && !deterministic && Math.random() < 0.25) {
    const vi = [...s].map((c, i) => ('aeiou'.includes(c) ? i : -1)).filter((i) => i >= 0);
    if (vi.length >= 2) {
      const p = vi[vi.length - 2];
      if (s[p] === 'o') s = s.slice(0, p) + 'ue' + s.slice(p + 1);
    }
  }

  // Anavis-Torea Hard West (Italic/Catalan)
  if (sub === 'wt') {
    const beforeWt = s;
    if (deterministic) {
      if (/[aeiou]o$/.test(s)) s = s.replace(/o$/, '');
      else s = s.replace(/([aeiou])([ptkcd])([aeiou])/, '$1$2$2$3');
    } else {
      if (/[aeiou]o$/.test(s) && Math.random() < 0.45) s = s.replace(/o$/, pick(['', '', 's']));
      if (Math.random() < 0.35) s = s.replace(/([aeiou])([ptkcd])([aeiou])/, '$1$2$2$3');
      if (/[aeiou]$/.test(s) && Math.random() < 0.12) s = s.replace(/[aeiou]$/, pick(['ny', 'll', 'u']));
    }
    s = s.replace(/([^aeiou])\1\1+/g, '$1$1');
    log('Anavis–Torea Hard West (clipped -o / geminate stop)', beforeWt, s);
  }

  return cap(s);
}

export function toLowE(word, sub = 'e', { deterministic = false, trace = null } = {}) {
  let s = String(word ?? '').trim().toLowerCase();
  if (!s) return '';
  const log = (rule, before, after) => {
    if (trace && before !== after) trace.push({ stage: sub === 'el' ? 'Mountain → Low East (Blue Lake)' : 'Mountain → Low East (Arid)', rule, before, after });
  };

  // E2: Keep only the last stressed long vowel
  const longs = [...s].map((c, i) => ('āēīōū'.includes(c) ? i : -1)).filter((i) => i >= 0);
  const keep = longs.length ? longs[longs.length - 1] : -1;
  const e2 = [...s].map((c, i) => (i === keep ? c : (M_SHORT[c] || c))).join('');
  log('E2 Retain stressed long vowel', s, e2);
  s = e2;

  // E3: x -> sh
  const e3 = s.replace(/x/g, 'sh');
  log('E3 Eastern sibilant (x → sh)', s, e3);
  s = e3;

  // E1: Apocope (or archaic -os in Blue Lake)
  const beforeE1 = s;
  if (sub === 'el' && deterministic) {
    if (/(us|is)$/.test(s)) s = s.replace(/(us|is)$/, 'os');
    else {
      const t = s.replace(/(ius|ium|ea|ia|um|o|a)$/, '');
      if (t.length >= 3) s = t;
    }
  } else {
    const osChance = sub === 'el' ? 0.55 : 0.12;
    if (!deterministic && /us$/.test(s) && Math.random() < osChance) {
      s = s.replace(/us$/, 'os');
    } else if (!deterministic && sub === 'el' && /is$/.test(s) && Math.random() < 0.4) {
      s = s.replace(/is$/, 'os');
    } else {
      const t = s.replace(/(ius|ium|ea|ia|us|is|um|os|o|a)$/, '');
      if (t.length >= 3) s = t;
    }
  }
  log(sub === 'el' ? 'E1 Blue Lake archaic -os / apocope' : 'E1 Apocope (termination falls silent)', beforeE1, s);

  // E4: No lenition; Persian k-spelling
  const e4 = s.replace(/qu/g, 'k').replace(/c/g, 'k');
  log('E4 Conservative velars (c/qu → k)', s, e4);
  s = e4;

  return cap(s);
}

export function toCoarse(word, { deterministic = false, trace = null } = {}) {
  let s = String(word ?? '').trim().toLowerCase();
  if (!s) return '';
  const log = (rule, before, after) => {
    if (trace && before !== after) trace.push({ stage: 'Mountain → Coarse (Ondor)', rule, before, after });
  };

  // C3: Long vowels become mid-word glottal catch (stød)
  const c3 = s.replace(/ā/g, "a'").replace(/ē/g, "e'").replace(/ī/g, "i'").replace(/ō/g, "o'").replace(/ū/g, "u'");
  log("C3 Vowel length → mid-word glottal catch (stød ')", s, c3);
  s = c3;

  // C2: Terminations collapse to fossil consonants
  const c2 = s
    .replace(/ius$/, 's')
    .replace(/(us|is|os|as)$/, 's')
    .replace(/(um|am)$/, 'm')
    .replace(/(or|ar|er)$/, 'r')
    .replace(/(an|on|in)$/, 'n')
    .replace(/[aeiou]+$/, '');
  log('C2 Fossilized Latin terminations (-us/-is→-s, -um→-m)', s, c2);
  s = c2;

  // Syncope of non-first unstressed vowels
  if (!deterministic) {
    let vs = [...s].map((c, i) => ('aeiou'.includes(c) ? i : -1)).filter((i) => i >= 0);
    for (let k = vs.length - 1; k >= 1; k--) {
      const i = vs[k];
      const t = s.slice(0, i) + s.slice(i + 1);
      if (!/[^aeiou']{4}/.test(t) && Math.random() < 0.6) {
        s = t;
        vs = [...s].map((c, j) => ('aeiou'.includes(c) ? j : -1)).filter((j) => j >= 0);
      }
    }
  }

  // C4: Fortition & final devoicing
  const c4 = s
    .replace(/qu/g, 'kw')
    .replace(/c/g, 'k')
    .replace(/b(s?)$/, 'p$1')
    .replace(/d(s?)$/, 't$1')
    .replace(/g(s?)$/, 'k$1')
    .replace(/ds/g, 'ts');
  log('C4 Fortition & final devoicing (c→k, qu→kw, d/b/g→t/p/k, ds→ts)', s, c4);
  s = c4;

  return cap(s);
}

export function silverSoften(str) {
  return String(str ?? '')
    .toLowerCase()
    .replace(/[pb]/g, 'v')
    .replace(/[td]/g, 'l')
    .replace(/[kg]/g, 'h')
    .replace(/c/g, 's')
    .replace(/q/g, 'h')
    .replace(/x/g, 's')
    .replace(/j/g, 'i')
    .replace(/'/g, '')
    .replace(/([^aeiouāēīōū])\1+/g, '$1')
    .replace(/z/g, 's');
}

export function silverReverse(root) {
  let r = stripMacrons(String(root ?? '').trim().toLowerCase());
  if (!r) return '';
  r = [...r].reverse().join('');
  r = silverSoften(r);
  if (r && !SIL_LIQ.includes(r[0]) && !'aeiou'.includes(r[0])) r = 'a' + r;
  if (r && !'aeioumnlr'.includes(r[r.length - 1])) r += 'en';
  r = r.replace(/([^aeiou]{2,})/g, (m) => m[m.length - 1]);
  return cap(r);
}

export function checkSilverStops(input) {
  const raw = String(input ?? '');
  const stops = [...raw].filter((c) => /[ptkbdg']/i.test(c));
  return {
    valid: stops.length === 0,
    stops,
    softened: cap(silverSoften(raw)),
    reversed: silverReverse(raw),
  };
}

export function checkMountainHardRule(input) {
  const s = String(input ?? '').trim();
  const hasEzafe = /[-–][ei]\s+/i.test(s);
  const words = s.split(/\s+/);
  const hasFrozenLatin = words.some((w) => /(us|ius|ium|um|ax|ox|onis)$/i.test(w));
  const afterEzafeLatin = hasEzafe && /[-–][ei]\s+\S*(us|ius|ium|um|ax|ox|onis)\b/i.test(s);
  if (hasEzafe && afterEzafeLatin) {
    return {
      ok: false,
      verdict: 'Hard Rule Violation — Mixed Registers!',
      detail: 'Living Ezafe (-e/-i) and Frozen Latinate declensions (-us/-um/-ax) do the same job. Use EITHER Living Ezafe (e.g. Kirjan-e Moldūra) OR Frozen Latinate (e.g. Serānus Custos), never both in one phrase.',
    };
  }
  if (hasEzafe) {
    return { ok: true, verdict: 'Living Register (Ezafe)', detail: 'Valid spoken/courtly Mountain Tongue using Persian-style ezafe chaining.' };
  }
  if (hasFrozenLatin) {
    return { ok: true, verdict: 'Frozen Register (Latinate)', detail: 'Valid liturgical/chancery/inscribed Mountain Tongue using Latin terminations.' };
  }
  return { ok: true, verdict: 'Neutral / Bare Stem', detail: 'No register clash detected.' };
}

export function hypocorism(name, deterministic = false) {
  let s = stripMacrons(String(name ?? '').toLowerCase());
  const vi = [...s].map((c, i) => ('aeiou'.includes(c) ? i : -1)).filter((i) => i >= 0);
  if (vi.length >= 2) {
    s = s.slice(0, vi[1] + 1);
  }
  s = s.replace(/([^aeiou])[^aeiou]+$/, '$1');
  const end = deterministic ? 'i' : pick(HYPO_END);
  if (isV(s[s.length - 1]) && /^[aeiou]/.test(end)) s = s.slice(0, -1);
  return cap(s + end);
}

export function evolveWord(rawWord, { startStage = 'old', kind = 'person', gender = 'm' } = {}) {
  const clean = String(rawWord ?? '').trim();
  if (!clean) return null;
  const trace = [];
  const oldForm = startStage === 'old' ? cap(clean) : null;
  const mountain = startStage === 'old'
    ? toMountain(clean, kind, gender, { deterministic: true, trace })
    : cap(clean);
  const lowWestSoft = toLowW(mountain, 'w', { deterministic: true, trace });
  const lowWestHard = toLowW(mountain, 'wt', { deterministic: true, trace });
  const lowEastArid = toLowE(mountain, 'e', { deterministic: true, trace });
  const lowEastLake = toLowE(mountain, 'el', { deterministic: true, trace });
  const coarse = toCoarse(mountain, { deterministic: true, trace });
  const silverLoan = cap(silverSoften(clean));
  const silverRev = silverReverse(clean);
  const hypo = hypocorism(mountain, true);
  return {
    input: clean,
    old: oldForm,
    mountain,
    lowWestSoft,
    lowWestHard,
    lowEastArid,
    lowEastLake,
    coarse,
    silverLoan,
    silverRev,
    hypocorism: hypo,
    trace,
  };
}

// ===========================================================================
// 2. PROCEDURAL FORGE GENERATORS (Persons & Places Across All 8 Groups)
// ===========================================================================

function isFemName(n) {
  return /(a|ia|ina|ella|ea)$/.test(String(n).toLowerCase());
}

export function forgeFromDataset(data, { tongue = 'chain', kind = 'person', gender = 'any' } = {}) {
  const ROOTS = data.roots || [];
  const TERRAIN = data.terrainRoots || ['hur', 'dar', 'mold', 'hald', 'krag', 'gard'];
  const MREG = data.mountainRegisters || {};
  const M_SUFFIX = data.mountainSuffixes || [];
  const CUR = data.curated || {};
  const TITLES = data.titles || [];
  const DEEDS = data.deeds || [];
  const TRAITS = data.traits || [];
  const EPITHETS = data.epithets || [];
  const EAST_EP = data.eastEpithets || [];
  const ADJ = data.transparentAdj || [];
  const NOUN = data.transparentNoun || [];
  const NOMAD = data.nomadPlaces || [];
  const NORTH_A = data.northA || [];
  const NORTH_B = data.northB || [];
  const EAST_OS = data.eastOs || [];
  const SIL_SACRED = data.silverSacred || [];
  const SIL_MEANING = data.silverMeanings || [];

  const G = () => (gender === 'any' ? (Math.random() < 0.5 ? 'm' : 'f') : gender);

  function pickRoot(exclude) {
    let r;
    do { r = pick(ROOTS); } while (exclude && r.r === exclude.r);
    return r;
  }

  function pickRootG(g, exclude) {
    const lean = ROOTS.filter((x) => x.gd === g && (!exclude || x.r !== exclude.r));
    const neut = ROOTS.filter((x) => x.gd === 'n' && (!exclude || x.r !== exclude.r));
    const pool = Math.random() < 0.6 && lean.length ? lean : (neut.length ? neut.concat(lean) : lean);
    return pool.length ? pick(pool) : pickRoot(exclude);
  }

  function oldPerson(gIn) {
    const g = gIn || G();
    const b = pickRootG(g);
    const a = pickRootG(Math.random() < 0.5 ? g : 'n', b);
    return { name: cap(a.r + b.r), roots: [a, b], gender: g };
  }

  function oldPlace() {
    let a;
    do { a = pickRoot(); } while (TERRAIN.includes(a.r));
    const t = pick(TERRAIN);
    const b = ROOTS.find((x) => x.r === t) || { r: t, g: 'terrain', canon: false };
    return { name: cap(a.r + b.r), roots: [a, b] };
  }

  function mountainGiven(gIn, reg = 'classical') {
    const g = gIn || G();
    const R = MREG[reg] || MREG.classical;
    if ((reg == null || reg === 'classical') && Math.random() < 0.35 && CUR.mGiven?.length) {
      const pool = CUR.mGiven.filter((n) => (g === 'f' ? isFemName(n) : !isFemName(n)));
      if (pool.length) return pick(pool);
    }
    if (R.cm && Math.random() < 0.3) {
      const pool = g === 'f' ? R.cf : R.cm;
      if (pool?.length) return pick(pool);
    }
    const syl = 1 + (Math.random() < 0.6 ? 1 : 0) + (Math.random() < 0.25 ? 1 : 0) + (R.extra || 0);
    let stem = '';
    for (let i = 0; i < syl; i++) {
      const on = i === 0 ? pick(['v', 's', 'n', 'b', 't', 'r', 'l', 'm', 'f', 'd', 'c', 'p', 'g', 'qu']) : pick(M_ONSET);
      stem += on + pick(M_NUC);
      if (i < syl - 1 && Math.random() < (R.clus ?? 0.5)) stem += pick(M_CLUS);
    }
    const idx = [...stem].map((c, i) => (isV(c) ? i : -1)).filter((i) => i >= 0);
    if (idx.length && Math.random() < (R.lenLong ?? 0.75)) {
      const pp = idx[idx.length - 1];
      stem = stem.slice(0, pp) + (M_LONG[stem[pp]] || stem[pp]) + stem.slice(pp + 1);
    }
    if (isV(stem[stem.length - 1])) stem += pick(['n', 'r', 'l', 's', 'v', 't']);
    let out = stem + pick(g === 'f' ? R.f : R.m);
    if (reg === 'late') {
      out = out.replace(/([aeiouāēīōū])c(?=[aeiouāēīōū])/g, '$1g').replace(/([aeiouāēīōū])t(?=[aeiouāēīōū])/g, '$1d');
      out = stripMacrons(out);
    }
    out = out.replace(/(.)\1\1+/g, '$1$1').replace(/([^aeiouāēīōū]{3,})/g, (m) => m.slice(0, 2)).replace(/([aeiouāēīōū])\1+/g, '$1');
    const maxN = g === 'f' ? 4 : 5;
    const vn = [...out].map((c, i) => (/[aeiouāēīōū]/.test(c) ? i : -1)).filter((i) => i >= 0);
    if (vn.length > maxN) {
      out = out.slice(0, vn[maxN - 1] + 1).replace(/[^aeiouāēīōū]+$/, '') + pick(g === 'f' ? R.f : R.m);
      out = out.replace(/([^aeiouāēīōū]{3,})/g, (x) => x.slice(0, 2)).replace(/([aeiouāēīōū])\1+/g, '$1');
    }
    return cap(out);
  }

  function mountainPlace(reg = 'classical') {
    const R = MREG[reg] || MREG.classical;
    if ((reg == null || reg === 'classical') && Math.random() < 0.35 && CUR.mPlace?.length) {
      return { name: pick(CUR.mPlace), curated: true };
    }
    const root = pickRoot();
    const m = toMountain(root.r, 'bare').toLowerCase().replace(/[aāeēiīoōuū]+$/, '');
    if (reg === 'archaic' || reg === 'late') {
      if (R.cp && Math.random() < 0.3) return { name: pick(R.cp), curatedReg: true };
      let name = m + pick(R.p);
      if (reg === 'late') name = name.replace(/([aeiou])c(?=[aeiou])/g, '$1g').replace(/([aeiou])t(?=[aeiou])/g, '$1d');
      name = name.replace(/(.)\1\1+/g, '$1$1').replace(/([^aeiou]{3,})/g, (x) => x.slice(0, 2));
      return { name: cap(name), root, regEnd: true };
    }
    const suf = pick(M_SUFFIX);
    return { name: cap(m + suf.s), root, suf };
  }

  function clip(w) {
    let s = stripMacrons(String(w).toLowerCase());
    const idx = [...s].map((c, i) => (isV(c) ? i : -1)).filter((i) => i >= 0);
    if (idx.length >= 2) {
      let cut = idx[1] + 1;
      if (!isV(s[cut] || 'a')) cut++;
      s = s.slice(0, cut);
    }
    if (/^(beta|data|nero|vino|cola|sola|mota|pesa|toga|vista|salsa)$/.test(s) && CUR.wGiven?.length) return pick(CUR.wGiven);
    return cap(s);
  }

  function northPlace() {
    return cap((pick(NORTH_A) + pick(NORTH_B)).toLowerCase());
  }

  function westOutlier() {
    if (Math.random() < 0.5) return northPlace();
    let base = toLowW(mountainGiven('m')).replace(/[aeiou]$/, '');
    const vi = [...base].map((c, i) => ('aeiou'.includes(c) ? i : -1)).filter((i) => i >= 0);
    if (vi.length >= 2) base = base.slice(0, vi[1] + 1).replace(/[aeiou]$/, '');
    return cap(base + pick(['é', 'é', 'ré', 'né']));
  }

  function relPlaceW() {
    const a = Math.random() < 0.5 ? pick(CUR.wPlace) : cap(toLowW(mountainPlace().name));
    const b = Math.random() < 0.5 ? pick(CUR.wPlace) : cap(toLowW(mountainPlace().name));
    const shape = Math.random();
    if (shape < 0.4) return { name: `${a} ${pick(['Ford', 'Pass', 'Reach', 'Gate', 'Watch', 'Crossing'])}`, note: 'Relational place (feature of a named seat)' };
    if (shape < 0.7) return { name: `the ${pick(['Pass', 'Vale', 'Fields', 'Marches', 'Heights'])} ${pick(REL_W)} ${b}`, note: 'Relational place (position relative to a seat)' };
    return { name: `${a}'s ${pick(['Rest', 'End', 'Ford', 'Fall', 'Watch', 'Hollow'])}`, note: 'Possessive place name' };
  }

  function relPlaceE() {
    const a = pick(['Dar', 'Pol', 'Chāh', 'Rūd', 'Kūh', 'Dasht', 'Bāgh']);
    const b = Math.random() < 0.5 ? pick(CUR.ePlace).replace(/^Al-/, '') : pick(CUR.eGiven);
    return { name: `${a}-e ${b}`, note: 'Ezafe place chain (Persian feature-of-seat construction)' };
  }

  function surnameW() {
    return cap(pick(['c', 's', 'th', 'v', 'r', 'g', 'd', 'm', 'h', 'b', 'p']) + pick(['y', 'a', 'e', 'o', 'i']) + pick(['r', 'rn', 'l', 'th', 's', 'st', 'n', 'rd', 'lm']) + pick(['', '', '', 're', 'in', 'an', 'e']));
  }

  function coarseClan() {
    const a = pickRoot();
    const b = pickRoot(a);
    const hard = (r) => cap(r.replace(/c/g, 'k').replace(/[aeiou']+$/, ''));
    return { name: `${hard(a.r)}'${hard(b.r)}${pick(['', '', 's', 'ts'])}`, roots: [a, b] };
  }

  function silverWord(n) {
    const syl = n || (2 + (Math.random() < 0.4 ? 1 : 0));
    let s = '';
    for (let i = 0; i < syl; i++) {
      let on = pick(SIL_ONSET);
      if (i === 0 && on === '') on = pick(['l', 'm', 'n', 'w', 'v', 's']);
      s += on + pick(SIL_NUC) + (i < syl - 1 ? pick(SIL_CODA) : pick(['m', 'n', 'l', 'r', '', '']));
    }
    return s.replace(/([^aeiouāēīōū]{2,})/g, (m) => m[m.length - 1]);
  }

  function silverBirthWord() {
    return cap(silverWord(1) + pick(['', '', 'n', 'm']));
  }

  function silverName() {
    const roll = Math.random();
    if (roll < 0.24 && SIL_SACRED.length) {
      const sac = pick(SIL_SACRED);
      let nm = silverReverse(sac.from);
      if (Math.random() < 0.5) nm += pick(['en', 'el', 'une', 'a']);
      return { name: cap(nm), meaning: `${sac.g} · sacred reversal stratum (from Old '${sac.from}')`, sacred: true };
    }
    if (roll < 0.54 && CUR.silver?.length) {
      const c = pick(CUR.silver);
      return { name: c.n, meaning: c.g, curated: true };
    }
    return { name: cap(silverWord(2 + (Math.random() < 0.35 ? 1 : 0))), meaning: pick(SIL_MEANING) };
  }

  // ---- DISPATCH BY TONGUE ----

  if (tongue === 'chain') {
    const g = G();
    const o = kind === 'person' ? oldPerson(g) : oldPlace();
    const m = toMountain(o.name, kind, o.gender);
    const lw = toLowW(m, 'w');
    const le = toLowE(m, 'e');
    const cz = toCoarse(m);
    return {
      mode: 'chain',
      kind,
      gender: o.gender || null,
      primary: m,
      tongueLabel: 'Full Evolutionary Chain',
      roots: o.roots,
      stages: [
        { label: 'Old Tongue', name: o.name },
        { label: 'Mountain Tongue', name: m, hero: true },
        { label: 'Low West (Romance)', name: lw },
        { label: 'Low East (Persian)', name: le },
        { label: 'Coarse (Ondor)', name: cz },
      ],
      note: `${o.gender ? (o.gender === 'f' ? 'Feminine head root' : 'Masculine head root') : 'Old terrain compound'} · Provisional framework ◆`,
    };
  }

  if (tongue === 'old') {
    const o = kind === 'person' ? oldPerson(G()) : oldPlace();
    return {
      mode: 'single',
      kind,
      gender: o.gender || null,
      primary: o.name,
      tongueLabel: 'Old Tongue (Pre-Gift Pristine)',
      roots: o.roots,
      note: o.gender ? `Dithematic PIE-style compound (${o.gender === 'f' ? 'feminine' : 'masculine'} head root)` : 'Pre-Gift Pristine compound (descriptor + terrain root)',
    };
  }

  if (tongue === 'mountain' || tongue === 'mountarch' || tongue === 'mountlate') {
    const reg = tongue === 'mountarch' ? 'archaic' : tongue === 'mountlate' ? 'late' : 'classical';
    const regName = MREG[reg]?.label || reg;
    if (kind === 'person') {
      const g = G();
      const nm = mountainGiven(g, reg);
      const seat = mountainPlace(reg);
      const stemL = stripMacrons(nm.toLowerCase()).replace(/(ax|ux|onis|ius|us|is|an|ar|or|um|ia|io|en|es|o|a|e)$/, '');
      const lit = cap(stemL + pick(LIT_END));
      const hyp = hypocorism(nm);
      const tt = pick(TITLES);
      return {
        mode: 'single',
        kind,
        gender: g,
        primary: nm,
        tongueLabel: `Mountain Tongue (${regName})`,
        details: [
          `Formal (Living Ezafe): ${nm}-e ${seat.name}`,
          `With Office (Frozen Latinate): ${nm} ${tt.m} (${tt.en})`,
          `Liturgical / Inscribed: ${lit} · Cradle Hypocorism: ${hyp}`,
          `Cognates → West: ${toLowW(nm)} · East: ${toLowE(nm)} · Coarse: ${toCoarse(nm)}`,
        ],
        note: `${g === 'f' ? 'Feminine' : 'Masculine'} · ${regName} · Hard Rule: never mix Living Ezafe with Frozen Latinate`,
      };
    }
    const p = mountainPlace(reg);
    return {
      mode: 'single',
      kind,
      primary: p.name,
      tongueLabel: `Mountain Tongue Place (${regName})`,
      roots: p.root ? [p.root] : null,
      note: p.curated || p.curatedReg
        ? `◆ Curated ${reg} place from reservoir`
        : p.suf
          ? `${p.root.r} (“${p.root.g}”) + ◆ -${p.suf.s} (“${p.suf.g}”)`
          : `${p.root.r} (“${p.root.g}”) with ${reg} place ending`,
    };
  }

  if (tongue === 'loww' || tongue === 'lowwt' || tongue === 'lowe' || tongue === 'lowel') {
    const isE = tongue === 'lowe' || tongue === 'lowel';
    const sub = tongue === 'lowwt' ? 'wt' : tongue === 'lowel' ? 'el' : isE ? 'e' : 'w';
    const subName = {
      w: 'Low West · Sinazo–Floris (Soft)',
      wt: 'Low West · Anavis–Torea (Hard)',
      e: 'Low East · Arid / Isjavanar',
      el: 'Low East · Blue Lake (-os)',
    }[sub];

    if (kind === 'person') {
      const g = G();
      const base = mountainGiven(g);
      if (isE) {
        const pool = CUR.eGiven.filter((n) => (g === 'f' ? /[aā]$|ish$/.test(n) : true));
        const given = Math.random() < 0.35 && pool.length ? pick(pool) : toLowE(base, sub);
        const mode = Math.random();
        if (mode < 0.42) {
          const pl = Math.random() < 0.3 ? pick(CUR.ePlace) : toLowE(mountainPlace().name, sub);
          return { mode: 'single', kind, gender: g, primary: `${given}-e ${pl}`, tongueLabel: subName, note: 'Living ezafe toponymic chain (Persian style)' };
        }
        if (mode < 0.56) {
          const ep = pick(EAST_EP);
          return { mode: 'single', kind, gender: g, primary: `${given}-e ${ep[0]}`, tongueLabel: subName, note: `Ezafe epithet: “${given} ${ep[1]}”` };
        }
        if (mode < 0.7) {
          const tt = pick(TITLES);
          return { mode: 'single', kind, gender: g, primary: `${given}-e ${tt.e}`, tongueLabel: subName, note: `Ezafe occupational title: “${given} ${tt.en}”` };
        }
        if (mode < 0.82) {
          const d = pick(DEEDS);
          return { mode: 'single', kind, gender: g, primary: `${given}-e ${d[1]}`, tongueLabel: subName, note: `Ezafe deed-name: “${given} ${d[0]}”` };
        }
        if (mode < 0.92) {
          const tr = pick(TRAITS);
          return { mode: 'single', kind, gender: g, primary: `${given}-e ${tr[1]}`, tongueLabel: subName, note: `Ezafe physical trait: “${given} ${tr[0]}”` };
        }
        const parent = pick(CUR.eGiven);
        return { mode: 'single', kind, gender: g, primary: `${given} ${parent}-zād`, tongueLabel: subName, note: `Eastern patronymic/matronymic: “${given}, born of ${parent}”` };
      }

      // Low West Person
      const wp = CUR.wGiven.filter((n) => (g === 'f' ? /(a|ia|ina|ela|ella|ea)$/.test(n) : !/(a|ia|ina|ela|ella|ea)$/.test(n)));
      const given = Math.random() < 0.3 && wp.length ? pick(wp) : (Math.random() < 0.55 ? toLowW(base, sub) : clip(base));
      const mode = Math.random();
      if (mode < 0.22) return { mode: 'single', kind, gender: g, primary: `${given} ${pick(EPITHETS)}`, tongueLabel: subName, note: 'Epithet byname' };
      if (mode < 0.4) {
        const pl = Math.random() < 0.3 ? pick(CUR.wPlace) : toLowW(mountainPlace().name, sub);
        return { mode: 'single', kind, gender: g, primary: `${given} of ${pl}`, tongueLabel: subName, note: 'Toponymic byname' };
      }
      if (mode < 0.56) {
        const tt = pick(TITLES);
        const nm = Math.random() < 0.5 ? `${given} ${tt.en}` : `${given} ${tt.w}`;
        return { mode: 'single', kind, gender: g, primary: nm, tongueLabel: subName, note: `Occupational byname (${tt.en} · Mountain: ${tt.m})` };
      }
      if (mode < 0.68) return { mode: 'single', kind, gender: g, primary: `${given} ${pick(DEEDS)[0]}`, tongueLabel: subName, note: 'Deed byname' };
      if (mode < 0.79) return { mode: 'single', kind, gender: g, primary: `${given} ${pick(TRAITS)[0]}`, tongueLabel: subName, note: 'Physical-trait byname' };
      if (mode < 0.89) {
        const parent = clip(mountainGiven(Math.random() < 0.5 ? 'm' : 'f'));
        const nm = Math.random() < 0.5 ? `${given} ${parent}${pick(['ez', 'es', 'in', 'ic'])}` : `${given} ${g === 'f' ? 'daughter' : 'son'} of ${parent}`;
        return { mode: 'single', kind, gender: g, primary: nm, tongueLabel: subName, note: 'Patronymic / matronymic byname' };
      }
      const sn = Math.random() < 0.45 ? pick(CUR.wSurname) : surnameW();
      return { mode: 'single', kind, gender: g, primary: `${given} ${sn}`, tongueLabel: subName, note: 'Short hereditary surname' };
    }

    // Low East Place
    if (isE) {
      if (Math.random() < (sub === 'el' ? 0.35 : 0.14)) {
        return { mode: 'single', kind, primary: pick(EAST_OS), tongueLabel: subName, note: '◆ Archaic -os residue (older than Persian coloring, as Kuranos & Pharos)' };
      }
      if (Math.random() < 0.24) {
        const rp = relPlaceE();
        return { mode: 'single', kind, primary: rp.name, tongueLabel: subName, note: rp.note };
      }
      if (Math.random() < 0.3) {
        const nm = pick(CUR.ePlace);
        return { mode: 'single', kind, primary: nm, tongueLabel: subName, note: `◆ Curated eastern place${nm.startsWith('Al-') ? ' with article Al-' : ''}` };
      }
      let nm = toLowE(mountainPlace().name, sub);
      if (Math.random() < 0.35) nm = 'Al-' + nm;
      return { mode: 'single', kind, primary: nm, tongueLabel: subName, note: `Apocope place name (length retained)${nm.startsWith('Al-') ? ' with Al- prefix' : ''}` };
    }

    // Low West Place
    if (Math.random() < 0.12) {
      return { mode: 'single', kind, primary: westOutlier(), tongueLabel: subName, note: '◆ Germanic-cored western outlier or acute-final form (as Ratré)' };
    }
    if (Math.random() < 0.22) {
      const rp = relPlaceW();
      return { mode: 'single', kind, primary: rp.name, tongueLabel: subName, note: rp.note };
    }
    if (Math.random() < 0.52) {
      const nm = Math.random() < 0.3 ? pick(CUR.wPlace) : toLowW(mountainPlace().name, sub);
      return { mode: 'single', kind, primary: nm, tongueLabel: subName, note: 'Eroded ancient name — original meaning forgotten in-world' };
    }
    const nm = Math.random() < 0.72
      ? `${pick(ADJ)} ${pick(NOUN)}`
      : `Lake ${pick(['Blessing', 'Sorrow', 'Ash', 'Glass', 'Mercy', 'Stone', 'Silence', 'Iron', 'Reeds', 'Mothers', 'Teeth', 'Hunger'])}`;
    return { mode: 'single', kind, primary: nm, tongueLabel: subName, note: 'Transparent common-speech toponym (English translation convention)' };
  }

  if (tongue === 'coarse') {
    if (kind === 'person') {
      const given = Math.random() < 0.35 ? pick(CUR.cGiven) : toCoarse(mountainGiven());
      const clan = Math.random() < 0.45 ? pick(CUR.clan) : coarseClan().name;
      return {
        mode: 'single',
        kind,
        primary: `A soul of ${clan}`,
        secondaryCopy: given,
        tongueLabel: 'Coarse Tongue (Kin of Ondor)',
        details: [
          `Outsider introduction: “a man/woman of ${clan}” (never gives personal name to outsiders)`,
          `Internal kin name (spoken only around Ondor fires): ${given}`,
        ],
        note: 'Hardened Mountain daughter (~1900 ATG) · Mid-word glottal catch (stød) & fossil -s/-ts endings',
      };
    }
    const roll = Math.random();
    if (roll < 0.3) return { mode: 'single', kind, primary: pick(CUR.cPlace), tongueLabel: 'Coarse Tongue Place', note: '◆ Curated Ondor place name from reservoir' };
    if (roll < 0.68) {
      const o = oldPlace();
      const m = toMountain(o.name, 'place');
      const cz = toCoarse(m);
      return { mode: 'single', kind, primary: cz, tongueLabel: 'Coarse Tongue Place', roots: o.roots, note: `Hardened from Mountain ${m}` };
    }
    return { mode: 'single', kind, primary: pick(NOMAD), tongueLabel: 'Coarse Tongue (Nomad)', note: 'Transparent hardship name — named for what the land does to you' };
  }

  if (tongue === 'silver') {
    const s = silverName();
    if (kind === 'place') {
      return {
        mode: 'single',
        kind,
        primary: s.name,
        tongueLabel: 'Silver Tongue Place (Statues)',
        details: [`Meaning: “${s.meaning}”`],
        note: '◆ Built in refusal of Pristine roots — zero stop consonants (p, t, k, b, d, g forbidden)',
      };
    }
    const birth = silverBirthWord();
    return {
      mode: 'single',
      kind,
      primary: s.name,
      tongueLabel: 'Silver Tongue (Statues)',
      details: [
        `Chosen majority name meaning: “${s.meaning}” · No lineage or surname`,
        `Mother's childhood birth-word (set aside at majority): ${birth}`,
      ],
      note: '◆ Anti-Pristine refusal tongue — zero stops, only humming liquids/nasals/open vowels',
    };
  }

  // Northern Substrate (fixes Pol's original missing out.innerHTML render bug!)
  if (kind === 'person') {
    const g = G();
    const given = clip(mountainGiven(g));
    const seat = northPlace();
    return {
      mode: 'single',
      kind,
      gender: g,
      primary: `${given} of ${seat}`,
      tongueLabel: 'Northern Substrate (Far North)',
      note: '◆ Worn northern given name + Germanic-substrate seat (as Vallberg; bounded to the far North)',
    };
  }
  const npl = northPlace();
  return {
    mode: 'single',
    kind,
    primary: npl,
    tongueLabel: 'Northern Substrate Place',
    note: '◆ Northern Germanic substrate compound (older than Mountain Tongue, as Vallberg)',
  };
}
