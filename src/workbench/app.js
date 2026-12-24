// Hildarar Studio — Unified Workbench PWA Shell (All 8 Integrated Modules)

import { createHildararHost } from '../ui/host.js?v=0.8.1';
import { mountSurvivorLedger } from '../tools/survivor-ledger.js?v=0.8.1';
import { mountGiftTTDesk } from '../tools/gift-tt-desk.js?v=0.8.1';
import { mountNavalCombat } from '../tools/naval-combat-v2.js?v=0.8.1';
import { mountEquipmentWorkshop } from '../tools/equipment-workshop.js?v=0.8.1';
import { mountCombatManeuvers } from '../tools/combat-maneuvers.js?v=0.8.1';
import { mountSacredDecks } from '../tools/sacred-decks.js?v=0.8.1';
import { mountNameForge } from '../tools/name-forge.js?v=0.8.1';
import { mountChronicleTimeline } from '../tools/chronicle-timeline.js?v=0.8.1';
import { mountWorldAtlas } from '../tools/world-atlas.js?v=0.8.1';

async function loadJson(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to load ${path}`);
  return res.json();
}

const STANDALONE_CARDS = [
  { slug: 'world-atlas', title: 'Interactive World & Dream Atlas', tag: 'NEW FLAGSHIP', desc: 'Authentic hand-drawn Hildarar continent map + Body of Dreams chart, pan/zoom, Era slider, Beers/Vinos/Whiskeys route planner & custom pins.' },
  { slug: 'survivor-ledger', title: 'Survivor Ledger & Dead Folk', tag: 'NEW', desc: 'Live HP/FP, The Basket, 1 gp = 5 sp = 25 bp purse, 1-click 3d6 skill rolls, native .xlsx importer & Hall of the Dead Folk.' },
  { slug: 'gift-tt-desk', title: 'The Gift & TT Live Desk', tag: 'NEW / UPGRADED', desc: '5-question Body of the Gods FP formula, Draw Limit, Anchors, 3d6/Quick Contest, Inverted Reaction, Asymmetric Aiding & Fright Check.' },
  { slug: 'naval-combat-v2', title: 'Naval Combat V2 Table', tag: 'NEW', desc: 'Interactive 75-shield hex map, all 6 canonical ships, Wind Shift, Sky Rating 0–4, 8-step round tracker, Spur/Ram & Volley resolvers.' },
  { slug: 'equipment-workshop', title: 'Armour, Bag & Weapon Workshop', tag: 'UPGRADED v1.0.0', desc: 'Unifies Armour Builder (v0.7.3 → v1.0.0), Bag/Burden Slot Workshop & Playtest Weapon Upgrades linked to Survivor ST.' },
  { slug: 'combat-maneuvers', title: 'Combat Maneuvers & Wounding', tag: 'UPGRADED v1.0.0', desc: 'TRPG 1.0.0 Combat Maneuvers, live 3d6 Hit Location, DR, Blunt Trauma, Wounding Multipliers, Shock & Bleeding.' },
  { slug: 'sacred-decks', title: 'Sacred Decks & Fortune-Telling', tag: 'UPGRADED (5 ED)', desc: 'All 50 Elder Gods cards across 5 Deck Editions, Circle of Five / Shield Path / Twins spreads & Gods Rolls (6d6).' },
  { slug: 'name-forge', title: 'Tongues & Name Forge 2.0', tag: 'UPGRADED v0.8', desc: 'All 6 Hildarar Tongues, curated reservoirs, Silver Tongue zero-stop checker & canonical sound-change chain.' },
  { slug: 'chronicle-timeline', title: 'Chronicle of Tales & Sessions', tag: 'UNIFIED', desc: 'Merges Hildarar Timeline (0–3821 ATG), Calendar/ATG-ATF converter & all 9 Canon Table Sessions (3379–3422 ATG).' },
];

function renderOfflineDownloads(root, meta) {
  root.innerHTML = `
    <div class="card card-hakkak stack">
      <div class="card-header">
        <h2>Standalone Offline HTML Downloads (All ${STANDALONE_CARDS.length} Tools)</h2>
        <span class="badge">${meta.ruleset} · ${meta.navalRules}</span>
      </div>
      <p>Every tool in Hildarar Studio is compiled into a <strong>zero-dependency single-file <code>.html</code></strong>. Download any file below to double-click offline on any computer, send over WhatsApp, or archive in Google Drive:</p>
      <div class="grid-3">
        ${STANDALONE_CARDS.map((c) => `
          <div class="card" style="background:var(--bg-parchment);">
            <div class="row space-between">
              <h3 style="margin:0;">${c.title}</h3>
              <span class="badge ${c.tag.includes('NEW') ? 'ok' : 'warn'}">${c.tag}</span>
            </div>
            <p class="muted" style="margin:0.45rem 0 0.7rem;">${c.desc}</p>
            <a class="btn primary" href="./standalone/${c.slug}.html" download="hildarar-${c.slug}.html">Download HTML</a>
          </div>
        `).join('')}
      </div>
      <div class="alert">
        <strong>How Sharing Works:</strong> Your Survivors auto-save privately in your browser. Click <strong>Export .hildarar.json</strong> to save to your local machine, then drag-and-drop it into any other browser (or upload fallen Survivors to <code>data/dead_folk.json</code> on GitHub).
      </div>
    </div>
  `;
}

async function boot() {
  const [meta, shipsV2, giftRules, deadFolk, equipmentV1, combatV1, sacredDecks, tonguesV08, chronicleTimeline, atlasV1] = await Promise.all([
    loadJson('./data/meta.json'),
    loadJson('./data/ships_v2.json'),
    loadJson('./data/gift_rules.json'),
    loadJson('./data/dead_folk.json'),
    loadJson('./data/equipment_v1.json'),
    loadJson('./data/combat_v1.json'),
    loadJson('./data/sacred_decks.json'),
    loadJson('./data/tongues_v08.json'),
    loadJson('./data/chronicle_timeline.json?v=0.8'),
    loadJson('./data/atlas_v1.json?v=0.8'),
  ]);

  const host = createHildararHost({
    meta, shipsV2, giftRules, deadFolk, equipmentV1, combatV1, sacredDecks, tonguesV08, chronicleTimeline, atlasV1,
  });

  const root = document.getElementById('app-root');
  const nav = document.getElementById('main-nav');
  let unmount = () => {};

  const routes = {
    atlas: (r, h) => mountWorldAtlas(r, h),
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
    document.body.classList.toggle('is-atlas-view', target === 'atlas');
    nav.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.tab === target));
    document.getElementById('codex-sidebar')?.classList.remove('open');
    unmount = routes[target](root, host);
    window.location.hash = target;
  }

  nav.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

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
