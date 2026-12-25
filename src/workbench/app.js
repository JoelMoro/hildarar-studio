// Hildarar Studio v0.31 (Pre-Release) — Smoked Vellum & Oxidized Bronze

import { createHildararHost } from '../ui/host.js?v=0.31';
import { initCommandPalette } from '../ui/command-palette.js?v=0.31';
import { roll3d6, evaluate3d6 } from '../core/dice.js?v=0.31';
import { mountStudioHome } from '../tools/studio-home.js?v=0.31';
import { mountSurvivorLedger } from '../tools/survivor-ledger.js?v=0.31';
import { mountGiftTTDesk } from '../tools/gift-tt-desk.js?v=0.31';
import { mountNavalCombat } from '../tools/naval-combat-v2.js?v=0.31';
import { mountEquipmentWorkshop } from '../tools/equipment-workshop.js?v=0.31';
import { mountCombatManeuvers } from '../tools/combat-maneuvers.js?v=0.31';
import { mountSacredDecks } from '../tools/sacred-decks.js?v=0.31';
import { mountNameForge } from '../tools/name-forge.js?v=0.31';
import { mountChronicleTimeline } from '../tools/chronicle-timeline.js?v=0.31';
import { mountWorldAtlas } from '../tools/world-atlas.js?v=0.31';
import { mountCelHildarar } from '../tools/cel-hildarar.js?v=0.31';

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to load ${path}`);
  return res.json();
}

const FOLIO_META = {
  home: {
    title: 'Home Desk',
    tips: [
      'Use <strong>Ctrl+K</strong> from anywhere to jump straight to a city, constellation, card, maneuver, or ship.',
      'Collapse the left sidebar (<code>«</code>) anytime for a wide full-screen canvas.',
      'Everything auto-saves privately in your browser’s <code>localStorage</code>.',
    ],
  },
  atlas: {
    title: 'Folio I · World & Dream Atlas',
    tips: [
      'Scroll to zoom — minor sites appear smoothly as you zoom closer.',
      'Switch between <strong>Waking World</strong> and <strong>Body of Dreams</strong>, or toggle <em>Restored Ink</em> vs <em>Illuminated Wash</em>.',
      'Right-click anywhere on the map to measure travel distance (Beers / Vinos) or drop a custom pin.',
    ],
  },
  sky: {
    title: '✦ Cel de Hildarar',
    tips: [
      'Drag the sky to pan; scroll or pinch to zoom. Drag any star to move its constellation (or switch to <strong>Estrella</strong> / <strong>Línies</strong>).',
      'Click any of the 25 constellations to inspect its Sacred Deck card & Dreamland link, or use the <strong>12-Month Clock</strong>.',
      'Press <code>Ctrl+Z</code> to undo, <code>Space</code> to rotate the sky, or export <strong>Vista PNG</strong> / <strong>Carta PNG</strong>.',
    ],
  },
  chronicle: {
    title: 'Folio II · Chronicle & Eras',
    tips: [
      'Scroll the timeline ribbon or toggle <strong>Campaign Focus (3320–3570)</strong> vs <strong>Full History (0–3900)</strong>.',
      'Switch to <strong>Session Tapestry</strong> to trace character & location threads across Canon Sessions I–IX.',
      'Use the <strong>12-Month Calendar Wheel</strong> to convert ATG ↔ ATF dates and track your table’s current date.',
    ],
  },
  names: {
    title: 'Folio III · Tongues & Name Forge',
    tips: [
      'Pick a Tongue & Accent on <strong>The Anvil</strong> and click <strong>Forge</strong> to generate canon-phonology names.',
      'Use the <strong>Phonology Lab</strong> to test any invented word through Old → Mountain → Low West/East & Silver stop rules.',
      'Save favorites to the <strong>Roster</strong> and send any name straight into the Survivor Creator.',
    ],
  },
  survivor: {
    title: 'Folio IV · Survivors & Dead Folk',
    tips: [
      'Start a character with the <strong>6-Step Guided Creator</strong> (all 17 Ways, 48 Specs, Dec 2026 CP math).',
      'Drag-and-drop any official <code>.xlsx</code> sheet to import it into the live Ledger.',
      'Use <strong>Export .hildarar.json</strong> to back up or share Survivors between computers.',
    ],
  },
  gift: {
    title: 'Folio V · The Gift & TT Desk',
    tips: [
      'Pick an <strong>Anchor Preset</strong> or adjust the 5-Question Equation (Matter × Composition × Volume × Force × Depth) to compute FP & Draw Limit.',
      'Use <strong>Other Bodies</strong> for Onirism 1–4, Orbit Ritual blood costs, Corruption, and Moon-Madness.',
      'Open reference panels below the calculator only when you need exact tables.',
    ],
  },
  naval: {
    title: 'Folio VI · Naval Combat V2',
    tips: [
      'Click any ship on the Midnight Torean hex chart to move, turn, or paint sea hazards (Reef, Sandbank, Cliff).',
      'Try the 1-click <strong>Palus Worked Example</strong> to see a full Galley vs Cog clash.',
      'Switch tabs for <strong>Ram/Spur/Volley</strong> and the <strong>Part VII 5-Turn Boarding Engine</strong>.',
    ],
  },
  equipment: {
    title: 'Folio VII · Armour, Bags & Mods',
    tips: [
      'Click any zone on the 8-zone anatomical figure (incl. Groin & 5 Helmet types) to assign outer + inner layers.',
      'Switch to <strong>Bag Crafter</strong> to build custom packs with Burden Slots (Tiny → Huge) and Ready times.',
      'Search all <strong>144 Equipment Codex</strong> items and click <code>+ Pack</code> to add them.',
    ],
  },
  combat: {
    title: 'Folio VIII · Combat & Wounds',
    tips: [
      'Click the target zone on the figure (or roll 3d6 Hit Location) and enter Basic Damage + DR to get exact Injury, Shock, Knockback & Bleeding.',
      'Use <strong>Defenses & Tactical Calcs</strong> for live Dodge/Parry/Block, Slam, Weapon Breakage & Explosions.',
      'Track HP, FP, Stun & Bleeding per turn in <strong>Turn Tracker & Field Medicine</strong>.',
    ],
  },
  decks: {
    title: 'Folio IX · Sacred Decks & Fate',
    tips: [
      'Choose a Deck Edition (e.g. <em>Gaspar Sathre</em> or <em>Stargazer</em>) and a Spread, then press <strong>Shuffle &amp; Lay Fate</strong>.',
      'Use <strong>Gods Rolls (6d6 Circle)</strong> to cast 6 colored dice physically inside the chalk circle.',
      'Click any Warden card in the <strong>Grimoire</strong> to jump directly to its constellation in <strong>✦ Cel de Hildarar</strong>.',
    ],
  },
  offline: {
    title: 'Offline Editions (.html)',
    tips: [
      'Each button downloads a single self-contained <code>.html</code> file that opens offline without internet or a server.',
    ],
  },
};

const STANDALONE_CARDS = [
  { roman: 'I', slug: 'world-atlas', title: 'World & Dream Atlas', tag: 'FLAGSHIP', desc: '2× Illuminated Wash & Restored Ink Leaflet maps, 61 canon-audited places, semantic zoom & travel calculator.' },
  { roman: '✦', slug: 'cel-hildarar', title: 'Cel de Hildarar', tag: 'WEBGL SKY', desc: 'WebGL planetarium & editable star atlas: 25 constellations, 12-Month Clock, Line/Star editor, Earth sky & PNG exports.' },
  { roman: 'II', slug: 'chronicle-timeline', title: 'Chronicle of Tales & Eras', tag: 'TAPESTRY', desc: 'Dual-scale ribbon (0–3821 ATG), Session Tapestry with SVG threads, 12-Month Calendar Wheel & Campaign Logger.' },
  { roman: 'III', slug: 'name-forge', title: 'Tongues & Name Forge', tag: '86 ROOTS', desc: 'Full phonological evolution engine across 8 tongues, Live Word Evolver, Silver checker & Roster.' },
  { roman: 'IV', slug: 'survivor-ledger', title: 'Survivors, Creator & Dead Folk', tag: 'LIFEPATH', desc: '6-step TRPG 1.0.0 Guided Character Creator (17 Ways/48 Specs, 132 skills), Survivor Ledger & .xlsx bridge.' },
  { roman: 'V', slug: 'gift-tt-desk', title: 'The Gift & TT Desk', tag: '4 BODIES', desc: 'Gift v3.1 Equation Slate (21 Anchors), Dreams Onirism 1–4, Orbit Rituals, Corruption/Rot & 3d6 TT Desk.' },
  { roman: 'VI', slug: 'naval-combat-v2', title: 'Naval Combat V2 Table', tag: 'NAVAL V2', desc: 'Hex chart, Hazard Painter, Oar-Raking, Spur/Ram, Fleet Volleys, Part VII Boarding Engine & Palus Example.' },
  { roman: 'VII', slug: 'equipment-workshop', title: 'Armour, Bags & Mods', tag: '144 ITEMS', desc: '31 TL0–TL4 armours, 8-zone SVG DR Anatomy, 5 Helmets + 6 Face Mods, 4-Step Bag Crafter & 144-item Codex.' },
  { roman: 'VIII', slug: 'combat-maneuvers', title: 'Combat & Wounds Desk', tag: 'TRPG 1.0.0', desc: 'Clickable hit-location SVG, 11 damage types, Crit Hit/Miss rollers, Active Defenses, 13 Maneuvers & Turn Tracker.' },
  { roman: 'IX', slug: 'sacred-decks', title: 'Sacred Decks & Fate', tag: '50 CARDS', desc: 'Pol’s Oct 2026 sigils across 5 Deck Editions, Circle/Shield/Twins spreads, 6d6 Chalk Circle & Grimoire.' },
];

function renderOfflineDownloads(root, meta) {
  root.innerHTML = `
    <div class="stack">
      <div class="folio-header">
        <div>
          <div class="eyebrow">Standalone Archival Editions</div>
          <h2>Offline Folios (.html)</h2>
        </div>
        <span class="badge warn">${meta.releaseStage} · Zero Internet Needed</span>
      </div>

      <div class="grid-3">
        ${STANDALONE_CARDS.map((c) => `
          <div class="card card-hakkak stack" style="justify-content:space-between; gap:0.7rem;">
            <div class="stack" style="gap:0.35rem;">
              <div class="row space-between">
                <span class="eyebrow">Folio ${c.roman}</span>
                <span class="badge warn">${c.tag}</span>
              </div>
              <h3 style="margin:0;">${c.title}</h3>
              <p class="muted" style="font-size:0.84rem; line-height:1.45; margin:0;">${c.desc}</p>
            </div>
            <a class="btn primary" href="./standalone/${c.slug}.html" download="hildarar-${c.slug}.html">Download .html</a>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

async function boot() {
  const [meta, shipsV2, giftRules, deadFolk, equipmentV1, combatV1, sacredDecks, tonguesV08, chronicleTimeline, atlasV1, creatorV1, celHildarar] = await Promise.all([
    loadJson('./data/meta.json?v=0.31'),
    loadJson('./data/ships_v2.json?v=0.31'),
    loadJson('./data/gift_rules.json?v=0.31'),
    loadJson('./data/dead_folk.json?v=0.31'),
    loadJson('./data/equipment_v1.json?v=0.31'),
    loadJson('./data/combat_v1.json?v=0.31'),
    loadJson('./data/sacred_decks.json?v=0.31'),
    loadJson('./data/tongues_v08.json?v=0.31'),
    loadJson('./data/chronicle_timeline.json?v=0.31'),
    loadJson('./data/atlas_v1.json?v=0.31'),
    loadJson('./data/creator_v1.json?v=0.31'),
    loadJson('./data/cel_hildarar.json?v=0.31'),
  ]);

  const verEl = document.getElementById('wb-version');
  if (verEl && meta?.releaseStage) verEl.innerHTML = meta.releaseStage.replace(/([\d.]+)/, '<strong>v$1</strong>');

  const host = createHildararHost({
    meta, shipsV2, giftRules, deadFolk, equipmentV1, combatV1, sacredDecks, tonguesV08, chronicleTimeline, atlasV1, creatorV1, celHildarar,
  });

  const layout = document.getElementById('codex-layout');
  const root = document.getElementById('app-root');
  const nav = document.getElementById('main-nav');
  const wbTitle = document.getElementById('wb-title');
  const guideDrawer = document.getElementById('wb-guide-drawer');
  const guideTitle = document.getElementById('wb-guide-title');
  const guideBody = document.getElementById('wb-guide-body');
  const dicePop = document.getElementById('wb-dice-pop');

  let unmount = () => {};
  let currentTab = 'home';

  const routes = {
    home: (r, h) => mountStudioHome(r, h),
    atlas: (r, h) => mountWorldAtlas(r, h),
    sky: (r, h) => mountCelHildarar(r, h),
    survivor: (r, h) => mountSurvivorLedger(r, h),
    gift: (r, h) => mountGiftTTDesk(r, h),
    naval: (r, h) => mountNavalCombat(r, h),
    equipment: (r, h) => mountEquipmentWorkshop(r, h),
    combat: (r, h) => mountCombatManeuvers(r, h),
    decks: (r, h) => mountSacredDecks(r, h),
    names: (r, h) => mountNameForge(r, h),
    chronicle: (r, h) => mountChronicleTimeline(r, h),
    offline: (r) => { renderOfflineDownloads(r, meta); return () => {}; },
  };

  function updateGuideContent(tab) {
    const fm = FOLIO_META[tab] || FOLIO_META.home;
    if (wbTitle) wbTitle.textContent = fm.title;
    if (guideTitle) guideTitle.textContent = fm.title;
    if (guideBody) {
      guideBody.innerHTML = `
        <ul class="wb-guide-list">
          ${fm.tips.map((t) => `<li>${t}</li>`).join('')}
        </ul>
        <div class="wb-guide-kbd">
          <div class="eyebrow" style="margin-bottom:0.4rem;">Global Shortcuts</div>
          <div><kbd>Ctrl K</kbd> Jump to any Folio, city, star, card, or rule</div>
          <div><kbd>«</kbd> Collapse sidebar into icon rail for wide canvas</div>
        </div>
      `;
    }
  }

  function switchTab(tab) {
    unmount();
    const target = routes[tab] ? tab : 'home';
    currentTab = target;
    if (target !== 'home' && target !== 'offline') {
      host.saveState('hildarar_last_folio_v1', target);
    }
    const isFullStage = target === 'atlas' || target === 'sky';
    document.body.classList.toggle('is-atlas-view', isFullStage);
    document.body.classList.toggle('is-home-view', target === 'home');
    nav.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === target));
    document.getElementById('codex-sidebar')?.classList.remove('open');
    updateGuideContent(target);
    unmount = routes[target](root, host);
    window.location.hash = target;
  }

  // Collapsible Sidebar Rail (persisted)
  const railBtn = document.getElementById('btn-rail-toggle');
  function setRailCollapsed(collapsed) {
    layout?.classList.toggle('is-rail-collapsed', collapsed);
    if (railBtn) railBtn.textContent = collapsed ? '»' : '«';
    host.saveState('hildarar_rail_collapsed_v1', collapsed);
    setTimeout(() => window.dispatchEvent(new Event('resize')), 180);
  }
  if (host.loadState('hildarar_rail_collapsed_v1', false)) {
    setRailCollapsed(true);
  }
  railBtn?.addEventListener('click', () => {
    setRailCollapsed(!layout?.classList.contains('is-rail-collapsed'));
  });

  // Topbar controls: Home, Search Palette, Guide Drawer, Quick 3d6 Roller
  const palette = initCommandPalette(host, switchTab);
  document.getElementById('wb-go-home')?.addEventListener('click', () => switchTab('home'));
  document.getElementById('brand-go-home')?.addEventListener('click', () => switchTab('home'));
  document.getElementById('wb-search-btn')?.addEventListener('click', () => palette.open());
  document.getElementById('btn-mobile-search')?.addEventListener('click', () => palette.open());

  document.getElementById('wb-guide-btn')?.addEventListener('click', () => {
    if (!guideDrawer) return;
    guideDrawer.hidden = !guideDrawer.hidden;
  });
  document.getElementById('wb-guide-close')?.addEventListener('click', () => {
    if (guideDrawer) guideDrawer.hidden = true;
  });

  function renderQuickLog() {
    const logEl = document.getElementById('wb-dice-log');
    if (!logEl) return;
    const items = host.getRollLog().slice(0, 6);
    logEl.innerHTML = items.length
      ? items.map((r) => `<div class="wb-roll-row"><span><strong>${r.label || r.check || '3d6'}</strong></span><span class="muted">${r.detail || r.outcome || r.total || ''}</span></div>`).join('')
      : '<div class="muted" style="font-size:0.78rem;">No rolls logged yet this session.</div>';
  }

  document.getElementById('wb-dice-btn')?.addEventListener('click', () => {
    if (!dicePop) return;
    dicePop.hidden = !dicePop.hidden;
    if (!dicePop.hidden) renderQuickLog();
  });
  document.getElementById('wb-dice-close')?.addEventListener('click', () => {
    if (dicePop) dicePop.hidden = true;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (dicePop && !dicePop.hidden) dicePop.hidden = true;
      if (guideDrawer && !guideDrawer.hidden) guideDrawer.hidden = true;
    }
  });
  document.getElementById('wb-dice-roll')?.addEventListener('click', () => {
    const tgt = Number(document.getElementById('wb-dice-target')?.value) || 12;
    const r = roll3d6();
    const ev = evaluate3d6(tgt, r.total);
    const out = document.getElementById('wb-dice-out');
    if (out) {
      out.innerHTML = `[${r.dice.join('+')}] = <strong>${r.total}</strong> vs ${tgt} → <strong style="color:${ev.success ? '#8ad3a2' : '#f09585'};">${ev.label}</strong>`;
    }
    host.pushRollLog({
      actor: 'Quick 3d6',
      check: `Target ${tgt}`,
      total: r.total,
      outcome: ev.label,
      label: `Quick 3d6 (${tgt})`,
      detail: `[${r.total}] ${ev.label}`,
    });
    renderQuickLog();
  });
  host.on((evt) => {
    if (evt === 'roll:added' && dicePop && !dicePop.hidden) renderQuickLog();
  });

  nav.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  if (typeof host.registerRouter === 'function') {
    host.registerRouter((tab) => switchTab(tab));
  }

  document.getElementById('btn-mobile-menu')?.addEventListener('click', () => {
    document.getElementById('codex-sidebar')?.classList.toggle('open');
  });

  const initial = window.location.hash.replace('#', '') || 'home';
  switchTab(initial);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

boot().catch((err) => {
  document.getElementById('app-root').innerHTML = `<div class="alert danger"><strong>Failed to start Hildarar Studio:</strong> ${err.message}</div>`;
});
