// Folio IX (v0.23): Sacred Decks, The Laying of Fate, Gods Rolls Casting Circle & 50-Card Grimoire
// 100% aligned with TRPG 1.0.0 Fortune-Telling (L14114–14292) & Pol Chacón's 5 Canonical Deck Files (Oct 2026 SIGIL_SPEC)

import { rollDie, roll3d6 } from '../core/dice.js';

const JOURNAL_KEY = 'hildarar_sacred_readings_v1';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Pol's exact Oct 2026 SIGIL_SPEC vector paths (-100..+100 coordinate space)
function godSigilSvg(godId, color, bgCutColor = '#141c28', size = 54) {
  if (godId === 'hakkak') {
    return `<svg width="${size}" height="${size}" viewBox="-112 -112 224 224" aria-hidden="true">
      <path d="M-90,40 L90,40" fill="none" stroke="${color}" stroke-width="7" stroke-linecap="round"/>
      <path d="M-62,40 A62,62 0 0,1 62,40" fill="none" stroke="${color}" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M-80.6,40.3 A80.6,80.6 0 0,1 80.6,40.3" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 16"/>
      <path d="M10,96 L10,-58 C10,-92 -34,-92 -34,-62" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round"/>
    </svg>`;
  }
  if (godId === 'itrax') {
    return `<svg width="${size}" height="${size}" viewBox="-112 -112 224 224" aria-hidden="true">
      <path d="M-49.6,-48 C-82.2,-27.3 -97,0.8 -76.3,27.5 C-63,45.2 -58.5,73.4 -70.4,100 C-37.8,82.2 -27.4,51.2 -43.7,26 C-57,5.3 -61.5,-19.9 -49.6,-48 Z M8.2,-75 C-30.1,-50.6 -47.5,-17.6 -23.1,13.7 C-7.5,34.6 -2.3,67.7 -16.2,99 C22.1,78.1 34.3,41.6 15.1,12 C-0.5,-12.4 -5.7,-41.9 8.2,-75 Z M68,-100 C24,-72 4,-34 32,2 C50,26 56,64 40,100 C84,76 98,34 76,0 C58,-28 52,-62 68,-100 Z" fill="${color}"/>
    </svg>`;
  }
  if (godId === 'rakmond') {
    const dots = [[0, -96, 6], [68, -68, 4], [96, 0, 6], [68, 68, 4], [0, 96, 6], [-68, 68, 4], [-96, 0, 6], [-68, -68, 4]];
    return `<svg width="${size}" height="${size}" viewBox="-112 -112 224 224" aria-hidden="true">
      <circle cx="0" cy="0" r="56" fill="${color}"/>
      <circle cx="0" cy="0" r="38" fill="none" stroke="${bgCutColor}" stroke-width="4.5"/>
      <circle cx="0" cy="0" r="88" fill="none" stroke="${color}" stroke-width="3" stroke-dasharray="2 14" stroke-linecap="round"/>
      ${dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join('')}
    </svg>`;
  }
  if (godId === 'runsdar') {
    const leaf = 'M0,-8 C-10,-16 -46,-34 -46,-66 C-46,-92 -16,-98 0,-76 C16,-98 46,-92 46,-66 C46,-34 10,-16 0,-8 Z';
    return `<svg width="${size}" height="${size}" viewBox="-112 -112 224 224" aria-hidden="true">
      <path d="${leaf}" fill="${color}"/>
      <path d="${leaf}" fill="${color}" transform="rotate(90)"/>
      <path d="${leaf}" fill="${color}" transform="rotate(180)"/>
      <path d="${leaf}" fill="${color}" transform="rotate(270)"/>
      <path d="M0,-18 L0,-60 M18,0 L60,0 M0,18 L0,60 M-18,0 L-60,0" stroke="${bgCutColor}" stroke-width="5" stroke-linecap="round"/>
      <circle cx="0" cy="0" r="9" fill="${bgCutColor}"/>
    </svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="-112 -112 224 224" aria-hidden="true">
    <path d="M-90,0 C-54,-58 54,-58 90,0 C54,58 -54,58 -90,0 Z" fill="none" stroke="${color}" stroke-width="7" stroke-linejoin="round"/>
    <circle cx="0" cy="0" r="40" fill="none" stroke="${color}" stroke-width="7"/>
    <path d="M0,-40 A40,40 0 0,1 0,40 A12,40 0 0,0 0,-40 Z" fill="${color}" stroke="${color}" stroke-width="3"/>
  </svg>`;
}

function getGodTheme(godId, runsdarIvory = true) {
  if (godId === 'runsdar' && runsdarIvory) {
    return {
      bg: 'radial-gradient(circle at 50% 28%, #e6decb 0%, #d4c7ac 100%)',
      cut: '#e6decb',
      border: '#5c8464',
      accent: '#23452c',
      text: '#1c2b1f',
      muted: '#475c4b',
      isLight: true,
    };
  }
  const map = {
    itrax: { bg: 'radial-gradient(circle at 50% 30%, #44211b 0%, #211312 100%)', cut: '#301815', border: '#c45c4b', accent: '#ebb0a3', text: '#f6ede8', muted: '#bfa097' },
    rakmond: { bg: 'radial-gradient(circle at 50% 30%, #1d2932 0%, #13191f 100%)', cut: '#172129', border: '#6c96a4', accent: '#c0d7df', text: '#edf2f4', muted: '#97adb5' },
    runsdar: { bg: 'radial-gradient(circle at 50% 30%, #1f3326 0%, #131d17 100%)', cut: '#18281e', border: '#6e9975', accent: '#b7d7bc', text: '#edf4ee', muted: '#90ad95' },
    hakkak: { bg: 'radial-gradient(circle at 50% 30%, #3d2e1e 0%, #1e1812 100%)', cut: '#2c2217', border: '#c9ad79', accent: '#e7d3ad', text: '#f5ede0', muted: '#b3a086' },
    drornrukja: { bg: 'radial-gradient(circle at 50% 30%, #2d233b 0%, #17131f 100%)', cut: '#221b2d', border: '#9a86b8', accent: '#d2c5e6', text: '#f0ecf7', muted: '#a89cb8' },
  };
  return map[godId] || map.hakkak;
}

export function mountSacredDecks(root, host) {
  const data = host.data.sacredDecks || { editions: [], gods: [], relations: [], spreads: [] };

  const state = {
    tab: 'fate', // 'fate' | 'gods' | 'grimoire'
    editionId: 'gaspar',
    spreadId: 'circle5',
    runsdarIvory: true,
    question: '',
    ftSkill: 11,
    psychSkill: 10,
    ftRollBanner: '',
    drawn: [],
    journal: host.loadState(JOURNAL_KEY, []),
    // Gods Rolls state
    wandererName: 'The Wanderer',
    allowEdgeMiss: false,
    godsRoll: null,
    // Grimoire state
    filterGod: 'all',
    filterKind: 'all',
    selectedCardId: null,
  };

  // Handle cross-folio jump from Cel de Hildarar (or elsewhere)
  const navPayload = typeof host.consumeNav === 'function' ? host.consumeNav() : null;
  if (navPayload && (navPayload.god || navPayload.warden)) {
    state.tab = 'grimoire';
    state.editionId = 'stargazer';
    const gObj = data.gods.find((g) => g.name.toLowerCase() === String(navPayload.god || '').toLowerCase() || g.id === navPayload.god);
    if (gObj) {
      state.filterGod = gObj.id;
      const wObj = gObj.wardens.find((w) => w.name.toLowerCase() === String(navPayload.warden || '').toLowerCase());
      if (wObj) state.selectedCardId = `${gObj.id}-w${wObj.num}`;
    }
  }

  function findRelation(g1, g2) {
    if (g1 === g2) return null;
    return data.relations.find((r) => (r.pair[0] === g1 && r.pair[1] === g2) || (r.pair[0] === g2 && r.pair[1] === g1)) || null;
  }

  function buildFullDeck(edition) {
    const edId = edition?.id || 'standard';
    const minorSuit = edition?.minorSuit || 'Sun';
    const romans = ['I', 'II', 'III', 'IV'];
    const deck = [];
    for (const g of data.gods) {
      romans.forEach((rn, idx) => {
        const quote = edId === 'gaspar'
          ? (g.sunQuotes?.[idx] || null)
          : ((edId === 'dreamer' || edId === 'stargazer') ? (g.dreamQuotes?.[idx] || null) : null);
        deck.push({
          id: `${g.id}-${rn}`,
          num: idx + 1,
          god: g,
          kind: 'Minor',
          title: `${minorSuit} ${rn} of ${g.name}`,
          subtitle: `${idx < 2 ? 'Low' : 'High'} ${minorSuit} · ${g.domain}`,
          headerTag: quote ? quote.src : g.season,
          omen: quote ? `“${quote.lines.join(' / ')}”` : (idx < 2
            ? `Low ${minorSuit} of ${g.name}: earthly trial or less virtuous aspect (${g.season}).`
            : `High ${minorSuit} of ${g.name}: rising mastery and zenith of ${g.domain.toLowerCase()}.`),
          story: '',
          dreamPlace: '',
        });
      });
      for (const w of g.wardens) {
        const headerTag = edId === 'gaspar'
          ? w.story
          : ((edId === 'dreamer' || edId === 'stargazer') ? (w.dreamPlace || '◆ Unassigned Dreamland') : `Warden of ${g.name}`);
        deck.push({
          id: `${g.id}-w${w.num}`,
          num: w.num,
          god: g,
          kind: 'Warden',
          wardenName: w.name,
          title: `${['', '', '', '', '', 'V', 'VI', 'VII', 'VIII', 'IX'][w.num]} · ${w.name}`,
          subtitle: `Warden of ${g.name}`,
          headerTag,
          omen: w.phrase && (edId === 'standard' || edId === 'ink') ? `“${w.phrase}”` : w.omen,
          story: w.story || '',
          dreamPlace: w.dreamPlace || '',
        });
      }
      const godTag = edId === 'gaspar'
        ? g.godStory
        : ((edId === 'dreamer' || edId === 'stargazer') ? g.godDreamPlace : g.sigil);
      deck.push({
        id: `${g.id}-god`,
        num: 10,
        god: g,
        kind: 'Elder God',
        title: `X · ${g.name}`,
        subtitle: `${g.sigil} · ${g.season}`,
        headerTag: godTag || g.sigil,
        omen: `“${g.motto}”`,
        story: g.godStory || '',
        dreamPlace: g.godDreamPlace || '',
      });
    }
    return deck;
  }

  function analyzeSpread(slots) {
    if (!slots.length) return [];
    const findings = [];
    const godCounts = {};
    let wardens = 0, gods = 0, minors = 0, inverted = 0;
    const minorNums = [];

    slots.forEach((s) => {
      const gid = s.card.god.id;
      godCounts[gid] = (godCounts[gid] || 0) + 1;
      if (s.card.kind === 'Warden') wardens++;
      else if (s.card.kind === 'Elder God') gods++;
      else { minors++; minorNums.push(s.card.num); }
      if (s.reversed) inverted++;
    });

    const uniqueGods = Object.keys(godCounts);
    if (uniqueGods.length === 1) {
      const gName = slots[0].card.god.name;
      findings.push({ kind: 'ok', text: `Single-God Harmony (${gName}): cards of the same God signify unity and calm — though not always to the questioner's benefit.` });
    } else {
      // Detect all canonical pairwise relations among drawn Gods
      for (let i = 0; i < uniqueGods.length; i++) {
        for (let j = i + 1; j < uniqueGods.length; j++) {
          const rel = findRelation(uniqueGods[i], uniqueGods[j]);
          if (rel) {
            const g1 = data.gods.find((g) => g.id === uniqueGods[i])?.name;
            const g2 = data.gods.find((g) => g.id === uniqueGods[j])?.name;
            const k = rel.tone === 'doom' || rel.tone === 'danger' ? 'danger' : (rel.tone === 'harmony' ? 'ok' : 'warn');
            findings.push({ kind: k, text: `${g1} + ${g2}: ${rel.meaning}` });
          }
        }
      }
    }

    if (wardens === slots.length) {
      findings.push({ kind: 'warn', text: 'Complete Warden Lay: the divination is resolute — the Gods have already decided this fate.' });
    }
    if (gods === slots.length) {
      findings.push({ kind: 'danger', text: 'Complete Elder God Lay: extreme caution — monumental divine events are unravelling!' });
    } else if (gods >= 2) {
      findings.push({ kind: 'warn', text: `${gods} Elder Gods Present: multiple deities directly intervene in this question.` });
    } else if (gods === 1) {
      const gSlot = slots.find((s) => s.card.kind === 'Elder God');
      const foreignWarden = slots.some((s) => s.card.kind === 'Warden' && s.card.god.id !== gSlot.card.god.id);
      if (foreignWarden) {
        findings.push({ kind: 'danger', text: `Elder God (${gSlot.card.god.name}) paired with another God's Warden: conflict above the questioner's ability or field of action!` });
      }
    }

    if (minorNums.length >= 2) {
      const rising = minorNums.every((v, i) => i === 0 || v >= minorNums[i - 1]) && minorNums[minorNums.length - 1] > minorNums[0];
      const setting = minorNums.every((v, i) => i === 0 || v <= minorNums[i - 1]) && minorNums[minorNums.length - 1] < minorNums[0];
      if (rising) findings.push({ kind: 'ok', text: `Rising Sequence (${minorNums.join(' → ')}): gradual improvement and waxing fortune.` });
      if (setting) findings.push({ kind: 'warn', text: `Setting Sequence (${minorNums.join(' → ')}): waning quality or declining path.` });
    }

    if (inverted > slots.length / 2) {
      findings.push({ kind: 'warn', text: `Inverted Majority (${inverted}/${slots.length} upside down): wrong fate or shadow aspects dominating the reading.` });
    }
    return findings;
  }

  function drawSpread() {
    const ed = data.editions.find((e) => e.id === state.editionId) || data.editions[0];
    const spread = data.spreads.find((s) => s.id === state.spreadId) || data.spreads[0];
    let pool = buildFullDeck(ed);
    if (!spread.allowSuns) pool = pool.filter((c) => c.kind !== 'Minor');
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    state.drawn = spread.positions.map((pos, i) => ({
      position: pos,
      card: pool[i],
      reversed: Math.random() < 0.28,
    }));
    const entry = {
      id: `rd_${Date.now()}`,
      time: new Date().toLocaleString(),
      question: state.question.trim() || '(Unspoken question)',
      edition: ed.name,
      spread: spread.name,
      cards: state.drawn.map((s) => `${s.position}: ${s.card.title}${s.reversed ? ' (Inv)' : ''}`),
    };
    state.journal.unshift(entry);
    if (state.journal.length > 20) state.journal.length = 20;
    host.saveState(JOURNAL_KEY, state.journal);
    host.pushRollLog({ label: `Laying of Fate (${spread.name})`, detail: entry.cards.slice(0, 3).join(' · ') });
    host.toast(`Laid ${spread.name} (${ed.name}).`, 'ok');
  }

  function castGodsDice() {
    const actors = [
      ...data.gods.map((g) => ({ id: g.id, name: g.name, color: g.color, accent: g.isLightDeck ? '#4FA064' : g.light })),
      { id: 'wanderer', name: state.wandererName.trim() || 'The Wanderer', color: '#c8aa6e', accent: '#f0e6d2' },
    ];
    // Physically scatter dice inside a circular casting bowl (radius 100; outside > 90 if edge-miss enabled)
    const maxR = state.allowEdgeMiss ? 106 : 80;
    const dice = actors.map((a) => {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * maxR;
      return {
        ...a,
        val: rollDie(6),
        x: Math.cos(angle) * dist,
        y: Math.sin(angle) * dist,
        outside: dist > 92,
      };
    });

    const outCount = dice.filter((d) => d.outside).length;
    const touching = [];
    const near = [];
    for (let i = 0; i < dice.length; i++) {
      for (let j = i + 1; j < dice.length; j++) {
        const dist = Math.hypot(dice[i].x - dice[j].x, dice[i].y - dice[j].y);
        if (dist <= 26) touching.push([dice[i], dice[j]]);
        else if (dist <= 52) near.push([dice[i], dice[j]]);
      }
    }

    // Frequency analysis: repeated numbers, 3 identical evens (dream omen), 3 identical odds (prayer clue)
    const counts = {};
    dice.forEach((d) => { counts[d.val] = (counts[d.val] || 0) + 1; });
    const repeated = Object.entries(counts).filter(([, n]) => n >= 2).map(([v, n]) => `${v} (×${n})`);
    const dreamTriples = Object.entries(counts).filter(([v, n]) => n >= 3 && Number(v) % 2 === 0).map(([v]) => v);
    const prayerTriples = Object.entries(counts).filter(([v, n]) => n >= 3 && Number(v) % 2 === 1).map(([v]) => v);

    // 4+ die Scale detection (1-2-3-4, 2-3-4-5, 3-4-5-6)
    const uniq = [...new Set(dice.map((d) => d.val))].sort((a, b) => a - b);
    let maxRun = 1, run = 1;
    for (let i = 1; i < uniq.length; i++) {
      if (uniq[i] === uniq[i - 1] + 1) { run++; if (run > maxRun) maxRun = run; }
      else run = 1;
    }
    const divineScale = maxRun >= 4;

    // Active God pairs (both ≤ 2 OR physically touching!)
    const matchedRelations = [];
    const seenPairs = new Set();
    for (const rel of data.relations) {
      const d1 = dice.find((d) => d.id === rel.pair[0]);
      const d2 = dice.find((d) => d.id === rel.pair[1]);
      if (!d1 || !d2) continue;
      const dist = Math.hypot(d1.x - d2.x, d1.y - d2.y);
      const bothLow = d1.val <= 2 && d2.val <= 2;
      const isClose = dist <= 34;
      if (bothLow || isClose) {
        const key = rel.pair.join('-');
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          const trigger = bothLow && isClose ? 'Active (≤2) & Touching' : (bothLow ? 'Both Active (≤2)' : 'Touching in Circle');
          matchedRelations.push({ ...rel, g1: d1.name, g2: d2.name, trigger });
        }
      }
    }

    const yesCount = dice.filter((d) => d.val < 3).length;
    const noCount = dice.filter((d) => d.val > 3).length;
    const evenCount = dice.filter((d) => d.val % 2 === 0).length;

    state.godsRoll = {
      dice, outCount, touching, near, repeated, dreamTriples, prayerTriples,
      divineScale, matchedRelations, yesCount, noCount, evenCount,
    };
    host.pushRollLog({
      label: 'Gods Rolls (6d6)',
      detail: dice.map((d) => `${d.name.slice(0, 3)}:${d.val}`).join(' ') + (divineScale ? ' [DIVINE SCALE!]' : ''),
    });
    const hasDoom = matchedRelations.some((m) => m.tone === 'doom');
    host.toast(outCount > 0 ? `${outCount} die fell outside circle — the Gods are still thinking!` : (hasDoom ? "Hakkak & Drornruk'ja align — DOOM!" : 'Cast the 6 Elder Dice in the circle.'), hasDoom ? 'danger' : (outCount > 0 ? 'warn' : 'ok'));
  }

  function renderCardPlate(slotOrCard, isSpread = false) {
    const card = isSpread ? slotOrCard.card : slotOrCard;
    const reversed = isSpread ? slotOrCard.reversed : false;
    const th = getGodTheme(card.god.id, state.runsdarIvory);
    return `
      <div class="sacred-card ${reversed ? 'is-reversed' : ''} ${state.selectedCardId === card.id ? 'sd-selected' : ''}" data-card-id="${esc(card.id)}" style="background:${th.bg}; color:${th.text}; border:1px solid ${th.border}; cursor:pointer;">
        <div style="text-align:center;">
          ${isSpread ? `
            <div class="row space-between" style="font-family:var(--font-display); font-size:0.61rem; letter-spacing:0.12em; text-transform:uppercase; color:${th.muted};">
              <span>${esc(slotOrCard.position)}</span>
              <span style="color:${reversed ? '#e0604c' : th.accent};">${reversed ? 'Inverted' : 'Upright'}</span>
            </div>
          ` : `
            <div style="font-family:var(--font-display); font-size:0.6rem; letter-spacing:0.14em; text-transform:uppercase; color:${th.muted};">
              ${esc(card.headerTag || card.god.name)}
            </div>
          `}
          <h3 style="color:${th.accent}; margin:0.45rem 0 0.08rem; font-size:1.18rem; letter-spacing:0.03em;">${esc(card.title)}</h3>
          <div style="font-size:0.74rem; color:${th.muted}; font-style:italic;">${esc(isSpread && card.headerTag ? card.headerTag : card.subtitle)}</div>
        </div>

        <div class="sacred-card-sigil" style="transform:${reversed ? 'rotate(180deg)' : 'none'};">
          ${godSigilSvg(card.god.id, th.accent, th.cut, isSpread ? 66 : 52)}
        </div>

        <div style="text-align:center;">
          <p style="font-family:var(--font-body); font-style:italic; font-size:0.9rem; color:${th.text}; margin:0; line-height:1.4;">${esc(card.omen)}</p>
        </div>
      </div>
    `;
  }

  function renderFateTab(ed) {
    const spread = data.spreads.find((s) => s.id === state.spreadId) || data.spreads[0];
    const analysis = analyzeSpread(state.drawn);
    let spreadMarkup = '';

    if (state.drawn.length) {
      if (spread.layout === 'twins' && state.drawn.length === 4) {
        spreadMarkup = `
          <div class="sd-twins-grid">
            <div class="sd-twins-top">
              ${renderCardPlate(state.drawn[0], true)}
              ${renderCardPlate(state.drawn[1], true)}
            </div>
            <div class="sd-twins-stem">${renderCardPlate(state.drawn[2], true)}</div>
            <div class="sd-twins-stem">${renderCardPlate(state.drawn[3], true)}</div>
          </div>
        `;
      } else {
        spreadMarkup = `<div class="sacred-spread-grid ${spread.layout === 'shield' ? 'sd-shield-grid' : ''}">${state.drawn.map((s) => renderCardPlate(s, true)).join('')}</div>`;
      }
    } else {
      const cardCount = spread.positions?.length || 3;
      const previewSvg = spread.layout === 'twins'
        ? `<svg width="260" height="140" viewBox="0 0 260 140" fill="none" aria-hidden="true">
            <rect x="66" y="8" width="48" height="68" rx="3" stroke="rgba(228,214,180,0.34)" stroke-dasharray="3 3"/>
            <rect x="146" y="8" width="48" height="68" rx="3" stroke="rgba(228,214,180,0.34)" stroke-dasharray="3 3"/>
            <rect x="106" y="48" width="48" height="68" rx="3" stroke="rgba(228,214,180,0.48)" stroke-dasharray="3 3"/>
            <line x1="90" y1="76" x2="130" y2="82" stroke="rgba(228,214,180,0.2)"/>
            <line x1="170" y1="76" x2="130" y2="82" stroke="rgba(228,214,180,0.2)"/>
          </svg>`
        : `<svg width="320" height="120" viewBox="0 0 320 120" fill="none" aria-hidden="true">
            <circle cx="160" cy="60" r="54" stroke="rgba(228,214,180,0.12)" stroke-dasharray="2 4"/>
            ${Array.from({ length: Math.min(5, cardCount) }, (_, i) => {
              const total = Math.min(5, cardCount);
              const x = 160 + (i - (total - 1) / 2) * 58 - 22;
              return `<rect x="${x}" y="26" width="44" height="68" rx="3" stroke="rgba(228,214,180,${i === Math.floor(total / 2) ? '0.48' : '0.28'})" stroke-dasharray="3 3"/>`;
            }).join('')}
          </svg>`;
      spreadMarkup = `
        <div class="sd-stage-empty">
          ${previewSvg}
          <div style="font-family:var(--font-heading); font-style:italic; font-size:1.18rem; color:#cbb994;">
            ${esc(spread.name)} · ${esc(ed.name)}
          </div>
          <div class="muted" style="max-width:48ch;">Set your question above and press <strong>Shuffle &amp; Lay Fate</strong> to draw from the fifty plates of the Five Elder Gods.</div>
        </div>
      `;
    }

    return `
      <div class="stack">
        <div class="card card-drorn stack" style="border-top:0 !important; padding-top:0.25rem !important;">
          <div class="row space-between" style="gap:0.85rem; align-items:flex-end; flex-wrap:wrap;">
            <div class="row" style="gap:1rem; flex:1; flex-wrap:wrap;">
              <label class="field" style="min-width:190px;">Deck Edition
                <select id="sd-edition">
                  ${data.editions.map((e) => `<option value="${e.id}" ${e.id === state.editionId ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}
                </select>
              </label>
              <label class="field" style="min-width:190px;">Spread Geometry
                <select id="sd-spread">
                  ${data.spreads.map((s) => `<option value="${s.id}" ${s.id === state.spreadId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}
                </select>
              </label>
            </div>
            <button class="primary" id="btn-draw-spread">Shuffle &amp; Lay Fate</button>
          </div>

          <div class="grid-asym" style="gap:1.2rem; align-items:end;">
            <label class="field">Question Asked of Fate
              <input id="sd-question" placeholder="e.g. Should we cross the Grey Marsh before the First?" value="${esc(state.question)}" />
            </label>
            <div class="row" style="align-items:flex-end; gap:0.75rem;">
              <label class="field" style="width:96px;">Fortune-Tell<input id="sd-ft" type="number" min="3" max="20" value="${state.ftSkill}" /></label>
              <label class="field" style="width:96px;">Psychology<input id="sd-psy" type="number" min="3" max="20" value="${state.psychSkill}" /></label>
              <button class="sm accent" id="btn-roll-ft">Roll Reading</button>
            </div>
          </div>

          ${state.ftRollBanner ? `<div class="alert">${state.ftRollBanner}</div>` : ''}

          <div class="row space-between">
            <span class="muted">${esc(ed.desc)} · <em>${esc(spread.desc)}</em></span>
            <div class="row">
              <label class="row" style="font-size:0.8rem; gap:0.35rem;"><input type="checkbox" id="sd-ivory" ${state.runsdarIvory ? 'checked' : ''} /> Runsdar Ivory Light Deck</label>
              ${state.drawn.length ? `<button class="sm" id="btn-copy-spread">Copy MD</button><button class="sm" id="btn-dl-spread">Export .md</button>` : ''}
            </div>
          </div>

          ${spreadMarkup}

          ${analysis.length ? `
            <div class="stack" style="gap:0.4rem;">
              <div class="eyebrow">Canonical Spread Analysis (TRPG 1.0.0 L14235–14251)</div>
              ${analysis.map((f) => `<div class="alert ${f.kind}">${esc(f.text)}</div>`).join('')}
            </div>
          ` : ''}
        </div>

        ${state.journal.length ? `
          <details class="codex-fold">
            <summary>Saved Readings Journal (${state.journal.length})</summary>
            <div class="codex-fold-body stack" style="gap:0.45rem;">
              <div class="row space-between">
                <span class="muted">Stored privately in your browser</span>
                <button class="sm" id="btn-clear-journal">Clear Journal</button>
              </div>
              ${state.journal.slice(0, 6).map((j) => `
                <div class="inline-panel" style="font-size:0.82rem;">
                  <div class="row space-between">
                    <strong>${esc(j.question)}</strong>
                    <span class="muted">${esc(j.spread)} · ${esc(j.edition)} · ${esc(j.time)}</span>
                  </div>
                  <div class="muted" style="margin-top:0.2rem;">${esc(j.cards.join(' · '))}</div>
                </div>
              `).join('')}
            </div>
          </details>
        ` : ''}
      </div>
    `;
  }

  function renderGodsRollsTab() {
    const gr = state.godsRoll;
    return `
      <div class="grid-2">
        <div class="card card-hakkak stack">
          <div class="card-header">
            <div>
              <h3>The Chalk Circle (6d6 Gods Rolls)</h3>
              <div class="muted">L14151–14207 · 5 Elder Gods + Questioner’s Wanderer</div>
            </div>
            <button class="primary" id="btn-gods-roll">Cast the 6 Dice</button>
          </div>

          <div class="row space-between" style="gap:0.6rem;">
            <label class="field" style="flex:1;">Named Wanderer (6th Die)
              <input id="gr-wanderer" value="${esc(state.wandererName)}" placeholder="Figure of hope or guidance…" />
            </label>
            <label class="row" style="font-size:0.8rem; gap:0.35rem; margin-top:1rem;">
              <input type="checkbox" id="gr-edge" ${state.allowEdgeMiss ? 'checked' : ''} /> Allow outside-circle casts
            </label>
          </div>

          <!-- Interactive SVG Casting Circle -->
          <div style="display:flex; justify-content:center; padding:0.5rem 0;">
            <svg viewBox="-122 -122 244 244" width="290" height="290" style="background:radial-gradient(circle, rgba(28,39,54,0.85) 0%, rgba(12,18,27,0.95) 75%, transparent 100%); border-radius:50%;">
              <circle cx="0" cy="0" r="96" fill="none" stroke="rgba(232,213,168,0.55)" stroke-width="2" stroke-dasharray="6 4"/>
              <circle cx="0" cy="0" r="90" fill="none" stroke="rgba(232,213,168,0.2)" stroke-width="1"/>
              ${gr ? gr.touching.map(([a, b]) => `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="#e8d5a8" stroke-width="2" stroke-dasharray="3 2"/>`).join('') : ''}
              ${gr ? gr.dice.map((d) => `
                <g transform="translate(${d.x.toFixed(1)},${d.y.toFixed(1)})">
                  <rect x="-13" y="-13" width="26" height="26" rx="5" fill="${d.outside ? '#4a1e18' : '#101824'}" stroke="${d.color}" stroke-width="${d.val <= 2 ? 2.6 : 1.5}"/>
                  <text x="0" y="5" text-anchor="middle" fill="${d.val <= 2 ? d.accent : '#f0e6d2'}" font-family="Cinzel, serif" font-size="14" font-weight="700">${d.val}</text>
                  <text x="0" y="23" text-anchor="middle" fill="${d.accent}" font-family="Georgia, serif" font-size="7.5">${esc(d.name.split(' ')[0])}</text>
                </g>
              `).join('') : '<text x="0" y="4" text-anchor="middle" fill="#93a0ad" font-family="Cormorant Garamond, serif" font-size="12" font-style="italic">Draw the circle &amp; cast the 6 dice</text>'}
            </svg>
          </div>

          ${gr ? `
            <div class="stat-grid">
              ${gr.dice.map((d) => `
                <div class="stat-box" style="border-top:2px solid ${d.color};">
                  <div class="lbl">${esc(d.name)}</div>
                  <div class="val" style="color:${d.val <= 2 ? d.accent : 'var(--text-bone)'};">${d.val}</div>
                  <div class="muted" style="font-size:0.68rem;">${d.outside ? 'OUTSIDE!' : (d.val <= 2 ? 'Active / Yes' : (d.val >= 5 ? 'Distant / No' : 'Middle'))} · ${d.val % 2 === 0 ? 'Easy' : 'Hard'}</div>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>

        <div class="card card-rakmond stack">
          <h3>Divination Reading &amp; The 10 God Relations</h3>
          ${gr ? `
            <div class="stack" style="gap:0.45rem;">
              ${gr.outCount > 0 ? `<div class="alert warn"><strong>${gr.outCount} Die Outside Circle:</strong> The Gods are still thinking — re-cast until all 6 land within the circle!</div>` : ''}
              ${gr.divineScale ? `<div class="alert danger"><strong>4+ Die Scale Detected:</strong> A direct <strong>Divine Act</strong> is involved in your fate!</div>` : ''}
              ${gr.dreamTriples.length ? `<div class="alert warn"><strong>Three Identical Evens (${gr.dreamTriples.join(', ')}):</strong> The omen will arrive in <strong>Dreams</strong>!</div>` : ''}
              ${gr.prayerTriples.length ? `<div class="alert warn"><strong>Three Identical Odds (${gr.prayerTriples.join(', ')}):</strong> You will find a clue in <strong>Prayer</strong>!</div>` : ''}
              ${gr.repeated.length ? `<div class="alert ok"><strong>Repeated Numbers (${gr.repeated.join(', ')}):</strong> Good luck — those Gods send clues to guide your fate.</div>` : ''}
              <div class="inline-panel" style="font-size:0.84rem;">
                <strong>Spatial Reading:</strong> ${gr.touching.length ? `<strong>${gr.touching.length} touching pair(s)</strong> (complete agreement: ${gr.touching.map(([a, b]) => `${a.name} & ${b.name}`).join(', ')}).` : (gr.near.length ? `${gr.near.length} nearby pair(s) in union.` : 'No dice close together — extreme resolution (major turmoil OR complete peace).')}<br/>
                <strong>Yes/No Balance:</strong> ${gr.yesCount} Yes (&lt;3) vs ${gr.noCount} No (&gt;3) · <strong>Ease:</strong> ${gr.evenCount} Even (Easy) / ${6 - gr.evenCount} Odd (Hard).
              </div>
              ${gr.matchedRelations.length ? gr.matchedRelations.map((m) => `
                <div class="alert ${m.tone === 'doom' || m.tone === 'danger' ? 'danger' : (m.tone === 'harmony' ? 'ok' : 'warn')}">
                  <strong>${esc(m.g1)} + ${esc(m.g2)}</strong> <span class="badge">${esc(m.trigger)}</span><br/>
                  ${esc(m.meaning)}
                </div>
              `).join('') : '<div class="muted">No dual active/touching God-pair relation triggered on this cast.</div>'}
            </div>
          ` : '<div class="muted">Cast the 6 dice to evaluate spatial clusters, Dream/Prayer triples, 4+ Divine Scales, and all 10 God relations.</div>'}

          <details class="codex-fold" style="margin-top:0.4rem;">
            <summary>All 10 Canonical Elder God Pair Relations</summary>
            <div class="codex-fold-body table-wrap">
              <table>
                <thead><tr><th>Elder God Pair</th><th>Divination Meaning</th></tr></thead>
                <tbody>
                  ${data.relations.map((r) => {
                    const g1 = data.gods.find((g) => g.id === r.pair[0])?.name;
                    const g2 = data.gods.find((g) => g.id === r.pair[1])?.name;
                    return `<tr><td><strong>${esc(g1)} × ${esc(g2)}</strong></td><td style="font-size:0.8rem;">${esc(r.meaning)}</td></tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      </div>
    `;
  }

  function renderGrimoireTab(ed) {
    const fullDeck = buildFullDeck(ed);
    const gallery = fullDeck.filter((c) => (state.filterGod === 'all' || c.god.id === state.filterGod) && (state.filterKind === 'all' || c.kind === state.filterKind));
    const sel = fullDeck.find((c) => c.id === state.selectedCardId) || null;
    const selTh = sel ? getGodTheme(sel.god.id, state.runsdarIvory) : null;

    return `
      <div class="stack">
        ${sel ? `
          <div class="card stack" style="border-top:3px solid ${selTh.border};">
            <div class="row space-between">
              <div class="row" style="gap:0.85rem;">
                <div style="background:${selTh.bg}; border:1px solid ${selTh.border}; padding:0.45rem; border-radius:3px;">
                  ${godSigilSvg(sel.god.id, selTh.accent, selTh.cut, 64)}
                </div>
                <div>
                  <div class="eyebrow">${esc(sel.god.name)} · ${esc(sel.kind)} · ${esc(ed.name)}</div>
                  <h3 style="margin:0.1rem 0;">${esc(sel.title)}</h3>
                  <div class="muted" style="font-style:italic;">${esc(sel.omen)}</div>
                </div>
              </div>
              <button class="sm" id="btn-close-insp">Close</button>
            </div>
            <div class="grid-3" style="font-size:0.83rem; gap:0.65rem;">
              <div class="inline-panel">
                <div class="eyebrow">God Participation &amp; Senses</div>
                <div>${esc(sel.god.traits)}</div>
                <div class="muted" style="margin-top:0.25rem; font-style:italic;">${esc(sel.god.senses)}</div>
              </div>
              <div class="inline-panel">
                <div class="eyebrow">Gaspar Sathre · Canon Tale</div>
                <div><strong>${esc(sel.story || (sel.kind === 'Minor' ? sel.headerTag : '—'))}</strong></div>
                <button class="sm" style="margin-top:0.4rem;" id="btn-jump-chron">Open Folio II · Chronicle →</button>
              </div>
              <div class="inline-panel">
                <div class="eyebrow">Dreamer &amp; Stargazer Links</div>
                <div>Dreamland: <strong>${esc(sel.dreamPlace || (sel.kind === 'Warden' ? '◆ Needs Location (Pol)' : '—'))}</strong></div>
                <div class="row" style="margin-top:0.4rem;">
                  ${sel.kind === 'Warden' ? `<button class="sm accent" id="btn-jump-sky">✦ Cel de Hildarar →</button>` : ''}
                  <button class="sm" id="btn-jump-atlas">Dream Atlas →</button>
                </div>
              </div>
            </div>
          </div>
        ` : ''}

        <div class="card stack">
          <div class="card-header">
            <h3>Full 50-Card Grimoire (${esc(ed.name)})</h3>
            <div class="row" style="gap:0.45rem;">
              <select id="sd-fgod-sel" aria-label="Filter by Elder God">
                <option value="all" ${state.filterGod === 'all' ? 'selected' : ''}>All Gods (50)</option>
                ${data.gods.map((g) => `<option value="${g.id}" ${state.filterGod === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}
              </select>
              <select id="sd-fkind-sel" aria-label="Filter by Card Type">
                ${['all', 'Minor', 'Warden', 'Elder God'].map((k) => `<option value="${k}" ${state.filterKind === k ? 'selected' : ''}>${k === 'all' ? 'All Card Types' : k}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="grid-3">
            ${gallery.map((c) => renderCardPlate(c, false)).join('')}
          </div>
        </div>
      </div>
    `;
  }

  function render() {
    const ed = data.editions.find((e) => e.id === state.editionId) || data.editions[0];
    const tabs = [
      ['fate', 'The Laying of Fate'],
      ['gods', 'Gods Rolls (6d6 Circle)'],
      ['grimoire', '50-Card Grimoire & Lore'],
    ];

    root.innerHTML = `
      <div class="stack">
        <div class="folio-header">
          <div>
            <div class="eyebrow">Folio IX · Fortune-Telling &amp; The Five Elder Gods (Oct 2026)</div>
            <h2>Sacred Decks &amp; Laying of Fate</h2>
          </div>
          <span class="badge">${esc(ed.name)} · 50 Plates</span>
        </div>

        <div class="tabs">
          ${tabs.map(([id, lbl]) => `<button class="tab ${state.tab === id ? 'active' : ''}" data-sdtab="${id}">${lbl}</button>`).join('')}
        </div>

        ${state.tab === 'fate' ? renderFateTab(ed) : ''}
        ${state.tab === 'gods' ? renderGodsRollsTab() : ''}
        ${state.tab === 'grimoire' ? renderGrimoireTab(ed) : ''}
      </div>
    `;

    bindEvents(ed);
  }

  function bindEvents(ed) {
    root.querySelectorAll('[data-sdtab]').forEach((b) => {
      b.addEventListener('click', () => { state.tab = b.dataset.sdtab; render(); });
    });
    root.querySelector('#sd-edition')?.addEventListener('change', (e) => { state.editionId = e.target.value; render(); });
    root.querySelector('#sd-spread')?.addEventListener('change', (e) => { state.spreadId = e.target.value; render(); });
    root.querySelector('#btn-draw-spread')?.addEventListener('click', () => { state.tab = 'fate'; drawSpread(); render(); });

    root.querySelector('#sd-question')?.addEventListener('input', (e) => { state.question = e.target.value; });
    root.querySelector('#sd-ft')?.addEventListener('change', (e) => { state.ftSkill = Number(e.target.value) || 10; });
    root.querySelector('#sd-psy')?.addEventListener('change', (e) => { state.psychSkill = Number(e.target.value) || 10; });
    root.querySelector('#sd-ivory')?.addEventListener('change', (e) => { state.runsdarIvory = e.target.checked; render(); });

    root.querySelector('#btn-roll-ft')?.addEventListener('click', () => {
      const psy = roll3d6();
      const psyMos = state.psychSkill - psy.total;
      let aidMod = 0;
      if (psyMos >= 8) aidMod = 4;
      else if (psyMos >= 4) aidMod = 2;
      else if (psyMos <= -8) aidMod = -6;
      else if (psyMos <= -4) aidMod = -4;
      else if (psyMos <= -2) aidMod = -2;
      const effFt = state.ftSkill + aidMod;
      const ft = roll3d6();
      const ok = ft.total <= effFt;
      state.ftRollBanner = `<strong>Psychology Aid (${state.psychSkill}):</strong> [${psy.total}] (MoS ${psyMos >= 0 ? '+' : ''}${psyMos} → <strong>${aidMod >= 0 ? '+' : ''}${aidMod}</strong>) · <strong>Fortune-Telling (${effFt}):</strong> [${ft.dice.join('+')}] = <strong>${ft.total}</strong> → ${ok ? `<strong>SUCCESS (MoS ${effFt - ft.total})</strong> — Questioner is deeply impressed!` : `<strong>FAILURE (MoF ${ft.total - effFt})</strong> — Weak delivery; questioner doubts or asks for coin back!`}`;
      host.pushRollLog({ label: `Fortune-Telling (${effFt})`, detail: `[${ft.total}] ${ok ? 'Impressed' : 'Doubted'}` });
      render();
    });

    const formatReadingMd = () => {
      const spread = data.spreads.find((s) => s.id === state.spreadId) || data.spreads[0];
      const analysis = analyzeSpread(state.drawn);
      return [
        `# The Laying of Fate — ${spread.name} (${ed.name})`,
        state.question ? `**Question:** ${state.question}` : '',
        '',
        ...state.drawn.map((s) => `- **${s.position}:** ${s.card.title} (${s.reversed ? 'Inverted' : 'Upright'})${s.card.headerTag ? ` [${s.card.headerTag}]` : ''} — ${s.card.omen}`),
        '',
        ...(analysis.length ? ['## Analysis', ...analysis.map((a) => `- ${a.text}`)] : []),
      ].filter(Boolean).join('\n');
    };

    root.querySelector('#btn-copy-spread')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(formatReadingMd()).catch(() => {});
      host.toast('Copied reading as Markdown.', 'ok');
    });
    root.querySelector('#btn-dl-spread')?.addEventListener('click', () => {
      host.exportText('hildarar-laying-of-fate.md', formatReadingMd());
    });
    root.querySelector('#btn-clear-journal')?.addEventListener('click', () => {
      state.journal = [];
      host.saveState(JOURNAL_KEY, []);
      render();
    });

    // Gods Rolls bindings
    root.querySelector('#gr-wanderer')?.addEventListener('input', (e) => { state.wandererName = e.target.value; });
    root.querySelector('#gr-edge')?.addEventListener('change', (e) => { state.allowEdgeMiss = e.target.checked; });
    root.querySelector('#btn-gods-roll')?.addEventListener('click', () => { castGodsDice(); render(); });

    // Card plate clicks → inspect in Grimoire
    root.querySelectorAll('[data-card-id]').forEach((el) => {
      el.addEventListener('click', () => {
        state.selectedCardId = el.dataset.cardId;
        state.tab = 'grimoire';
        render();
      });
    });

    root.querySelector('#btn-close-insp')?.addEventListener('click', () => { state.selectedCardId = null; render(); });
    root.querySelector('#sd-fgod-sel')?.addEventListener('change', (e) => { state.filterGod = e.target.value; render(); });
    root.querySelector('#sd-fkind-sel')?.addEventListener('change', (e) => { state.filterKind = e.target.value; render(); });

    const fullDeck = buildFullDeck(ed);
    const sel = fullDeck.find((c) => c.id === state.selectedCardId);
    root.querySelector('#btn-jump-sky')?.addEventListener('click', () => {
      if (sel?.wardenName) host.navigate('sky', { god: sel.god.name, warden: sel.wardenName });
    });
    root.querySelector('#btn-jump-chron')?.addEventListener('click', () => host.navigate('chronicle', {}));
    root.querySelector('#btn-jump-atlas')?.addEventListener('click', () => host.navigate('atlas', { realm: 'dreams' }));
  }

  render();
  return () => {};
}
