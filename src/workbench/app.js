// Hildarar Studio v0.23 (Pre-Release) — Unified Nocturnal Codex Workbench Shell (All 10 Integrated Modules)

import { createHildararHost } from '../ui/host.js?v=0.23';
import { mountSurvivorLedger } from '../tools/survivor-ledger.js?v=0.23';
import { mountGiftTTDesk } from '../tools/gift-tt-desk.js?v=0.23';
import { mountNavalCombat } from '../tools/naval-combat-v2.js?v=0.23';
import { mountEquipmentWorkshop } from '../tools/equipment-workshop.js?v=0.23';
import { mountCombatManeuvers } from '../tools/combat-maneuvers.js?v=0.23';
import { mountSacredDecks } from '../tools/sacred-decks.js?v=0.23';
import { mountNameForge } from '../tools/name-forge.js?v=0.23';
import { mountChronicleTimeline } from '../tools/chronicle-timeline.js?v=0.23';
import { mountWorldAtlas } from '../tools/world-atlas.js?v=0.23';
import { mountCelHildarar } from '../tools/cel-hildarar.js?v=0.23';

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to load ${path}`);
  return res.json();
}

const STANDALONE_CARDS = [
  { roman: 'I', slug: 'world-atlas', title: 'World & Dream Atlas', tag: 'FLAGSHIP', desc: '2× Illuminated Wash & Restored Ink Leaflet maps, 61 canon-audited places, 3-tier semantic zoom, Era slider, Cartographer drag mode & travel calculator.' },
  { roman: '✦', slug: 'cel-hildarar', title: 'Cel de Hildarar', tag: 'OBSERVATORY v0.21', desc: 'WebGL planetarium & editable star atlas: 25 Elder God constellations linked to Sacred Decks & 12-Month Sky Clock, Line/Star/B-V editor with Undo/Redo, Sea Star ephemeris, Night-Vision, Earth 5,044-star sky & Vista/Carta PNG export.' },
  { roman: 'II', slug: 'chronicle-timeline', title: 'Chronicle of Tales & Eras', tag: 'TAPESTRY + WHEEL', desc: 'Zero-reset dual-scale ribbon (0–3821 ATG), Pol’s restored Session Tapestry with SVG Person & Place threads, 12-Month God-Season Wheel, Campaign Date Tracker & Atlas links.' },
  { roman: 'III', slug: 'name-forge', title: 'Tongues & Name Forge', tag: '86 ROOTS + LAB', desc: 'Pol’s full phonological evolution engine (Old → Mountain → Low West/East & Coarse), Person & Place forge across 7 sub-accents, Live Word Evolver, Silver stop & reversal checker, 86-root compound builder & Roster.' },
  { roman: 'IV', slug: 'survivor-ledger', title: 'Survivors, Creator & Dead Folk', tag: 'LIFEPATH CREATOR', desc: 'Full 6-step TRPG 1.0.0 Guided Character Creator (all 17 Ways/48 Specs, 132 skills, Dec 2026 PLANTILLA CP math) + live Survivor Ledger, .xlsx bridge & Dead Folk.' },
  { roman: 'V', slug: 'gift-tt-desk', title: 'The Gift & TT Desk', tag: '4 BODIES + TT', desc: 'Complete Four-Bodies workbench: Gift v3.1 Equation Slate (21 Anchors, Obscurement/Footing/Walls, Cross the Mark, The Purger), Body of Dreams Onirism 1–4, Orbit Rituals HP Blood Payment, Corruption/Rot, 3d6/Fright/Basket & Live Roll Feed.' },
  { roman: 'VI', slug: 'naval-combat-v2', title: 'Naval Combat V2 Table', tag: 'COMPLETE V2', desc: 'Bounded Midnight Torean Sea hex chart with Hazard Painter, Dead Calm & Night/Gray Sails, Oar-Raking, Spur/Ram + Auto-Apply, Fleet Volleys, Sea Weapons, Part VII 5-Turn Boarding Engine, Damage Control, Morale & Palus Example.' },
  { roman: 'VII', slug: 'equipment-workshop', title: 'Armour, Bags & Mods', tag: '31 ARMOUR + 144', desc: 'Pol’s full Armour Builder (31 TL0–TL4 armours, 8-zone SVG DR Anatomy incl. Groin, 5 Helmets + 6 Face Mods, split-DR), 4-step Custom Bag Crafter, 144-item Equipment Codex & Weapon Quality/Mods ♦.' },
  { roman: 'VIII', slug: 'combat-maneuvers', title: 'Combat & Wounds Desk', tag: 'TRPG 1.0.0 COMPLETE', desc: 'Clickable hit-location SVG (L/R), all 11 damage types & fractional DR divisors, Knockback/Severance/Vitals, 3d6 Crit Hit & Miss rollers, live Active Defenses/Slam/Breakage/Explosion calcs, Pol’s 13 Maneuvers & Turn/Trauma Tracker.' },
  { roman: 'IX', slug: 'sacred-decks', title: 'Sacred Decks & Fate', tag: '50 CARDS + CIRCLE', desc: 'Pol’s exact Oct 2026 vector sigils across 5 Deck Editions (30 Gaspar Sathre Tales, 40 verbatim quotes, Runsdar Ivory Light Deck), Circle/Shield 3·6·9/Twins T-shape spreads with live analyzer, 6d6 Chalk Casting Circle & Cel de Hildarar links.' },
];

function renderOfflineDownloads(root, meta) {
  root.innerHTML = `
    <div class="stack">
      <div class="folio-header">
        <div>
          <div class="eyebrow">Folio X · Archival Standalone Editions</div>
          <h2>Offline Folios (Single-File .html)</h2>
        </div>
        <span class="badge warn">${meta.releaseStage} · ${meta.ruleset}</span>
      </div>

      <div class="alert">
        Every tool in Hildarar Studio is compiled into a <strong>zero-dependency single-file <code>.html</code></strong>. Download any edition below to open offline without internet, share over WhatsApp, or archive locally.
      </div>

      <div class="grid-3">
        ${STANDALONE_CARDS.map((c) => `
          <div class="card card-hakkak stack" style="justify-content:space-between; gap:0.7rem;">
            <div class="stack" style="gap:0.4rem;">
              <div class="row space-between">
                <span class="eyebrow">Folio ${c.roman}</span>
                <span class="badge warn">${c.tag}</span>
              </div>
              <h3 style="margin:0;">${c.title}</h3>
              <p class="muted" style="font-size:0.86rem; line-height:1.48; margin:0;">${c.desc}</p>
            </div>
            <a class="btn primary" href="./standalone/${c.slug}.html" download="hildarar-${c.slug}.html">Download Offline .html</a>
          </div>
        `).join('')}
      </div>

      <div class="card stack" style="gap:0.45rem;">
        <div class="eyebrow">Local-First Sharing Protocol</div>
        <p style="margin:0; font-size:0.95rem;">Your Survivors, custom Atlas pins, saved names, and Naval battles auto-save privately in your browser’s <code>localStorage</code>. Click <strong>Export .hildarar.json</strong> inside the Survivor Ledger to move sheets between computers, or commit fallen Survivors to <code>data/dead_folk.json</code> on GitHub.</p>
      </div>
    </div>
  `;
}

async function boot() {
  const [meta, shipsV2, giftRules, deadFolk, equipmentV1, combatV1, sacredDecks, tonguesV08, chronicleTimeline, atlasV1, creatorV1, celHildarar] = await Promise.all([
    loadJson('./data/meta.json?v=0.23'),
    loadJson('./data/ships_v2.json?v=0.23'),
    loadJson('./data/gift_rules.json?v=0.23'),
    loadJson('./data/dead_folk.json?v=0.23'),
    loadJson('./data/equipment_v1.json?v=0.23'),
    loadJson('./data/combat_v1.json?v=0.23'),
    loadJson('./data/sacred_decks.json?v=0.23'),
    loadJson('./data/tongues_v08.json?v=0.23'),
    loadJson('./data/chronicle_timeline.json?v=0.23'),
    loadJson('./data/atlas_v1.json?v=0.23'),
    loadJson('./data/creator_v1.json?v=0.23'),
    loadJson('./data/cel_hildarar.json?v=0.23'),
  ]);

  const host = createHildararHost({
    meta, shipsV2, giftRules, deadFolk, equipmentV1, combatV1, sacredDecks, tonguesV08, chronicleTimeline, atlasV1, creatorV1, celHildarar,
  });

  const root = document.getElementById('app-root');
  const nav = document.getElementById('main-nav');
  let unmount = () => {};

  const routes = {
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

  function switchTab(tab) {
    unmount();
    const target = routes[tab] ? tab : 'atlas';
    document.body.classList.toggle('is-atlas-view', target === 'atlas' || target === 'sky');
    nav.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === target));
    document.getElementById('codex-sidebar')?.classList.remove('open');
    unmount = routes[target](root, host);
    window.location.hash = target;
  }

  nav.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  if (typeof host.registerRouter === 'function') {
    host.registerRouter((tab) => switchTab(tab));
  }

  document.getElementById('btn-mobile-menu')?.addEventListener('click', () => {
    document.getElementById('codex-sidebar')?.classList.toggle('open');
  });

  const initial = window.location.hash.replace('#', '') || 'atlas';
  switchTab(initial);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

boot().catch((err) => {
  document.getElementById('app-root').innerHTML = `<div class="alert danger"><strong>Failed to start Hildarar Studio:</strong> ${err.message}</div>`;
});
