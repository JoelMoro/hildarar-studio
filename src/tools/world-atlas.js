// Tool 9 (Pre-Release v0.14 — Wave 1 Atlas Overhaul):
// Leaflet CRS.Simple Interactive World & Dream Atlas
// Zero-Reset State · Runeterra Hover Flyouts · Live Beers/Vinos/Whiskeys Scale Bar
// Right-Click Context Menu · Full Custom Pin Manager + TT Spoiler Mode
// Canon Sessions Overlay (I-IX) · Tongues Territory Layer · Forge Local Name

import { forgeFromDataset } from '../core/tongues.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatCanon(str) {
  return esc(str)
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

function stripMd(str) {
  return String(str ?? '').replace(/[*`]/g, '');
}

// Hand-drawn woodcut-inspired SVG cartographic glyphs
function placeGlyphSvg(kind, isFallenRuin) {
  if (kind === 'dream') {
    return `<svg width="18" height="18" viewBox="0 0 20 20"><polygon points="10,1 12.4,7.6 19,10 12.4,12.4 10,19 7.6,12.4 1,10 7.6,7.6" fill="#d4af37" stroke="#18122b" stroke-width="1.2"/></svg>`;
  }
  if (kind === 'capital') {
    return `<svg width="20" height="20" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="8.5" fill="#f5eede" fill-opacity="0.88" stroke="#1c1814" stroke-width="1.3"/>
      <polygon points="12,3 14,9.2 20.5,12 14,14.8 12,21 10,14.8 3.5,12 10,9.2" fill="#8f2d1e" stroke="#1c1814" stroke-width="0.9"/>
      <circle cx="12" cy="12" r="2.2" fill="#f5dfad"/>
    </svg>`;
  }
  if (kind === 'ruin') {
    if (isFallenRuin) {
      return `<svg width="16" height="16" viewBox="0 0 20 20">
        <polygon points="10,2 17,10 10,18 3,10" fill="none" stroke="#7a2a20" stroke-width="1.4" stroke-dasharray="3,2"/>
        <line x1="7" y1="7" x2="13" y2="13" stroke="#7a2a20" stroke-width="1.1"/>
        <line x1="13" y1="7" x2="7" y2="13" stroke="#7a2a20" stroke-width="1.1"/>
      </svg>`;
    }
    return `<svg width="18" height="18" viewBox="0 0 22 22">
      <polygon points="11,2 19,11 11,20 3,11" fill="#8f2d1e" stroke="#1c1814" stroke-width="1.2"/>
      <circle cx="11" cy="11" r="2.6" fill="#f5dfad"/>
    </svg>`;
  }
  if (kind === 'port') {
    return `<svg width="16" height="16" viewBox="0 0 20 20">
      <circle cx="10" cy="10" r="6" fill="#f5eede" stroke="#2b4e6e" stroke-width="1.5"/>
      <circle cx="10" cy="10" r="2.3" fill="#2b4e6e"/>
    </svg>`;
  }
  if (kind === 'landmark') {
    return `<svg width="16" height="16" viewBox="0 0 20 20">
      <polygon points="10,2 15,16 10,13.5 5,16" fill="#5d4a8a" stroke="#1c1814" stroke-width="1.1"/>
    </svg>`;
  }
  return `<svg width="15" height="15" viewBox="0 0 18 18">
    <circle cx="9" cy="9" r="5.5" fill="#f5eede" stroke="#1c1814" stroke-width="1.4"/>
    <circle cx="9" cy="9" r="2.2" fill="#1c1814"/>
  </svg>`;
}

function customPinSvg(category, color) {
  const c = color || '#43a36d';
  if (category === 'party') {
    return `<svg width="24" height="24" viewBox="0 0 24 24">
      <line x1="6" y1="3" x2="6" y2="21" stroke="#f0e6d2" stroke-width="2" stroke-linecap="round"/>
      <polygon points="7,4 20,8 7,13" fill="${c}" stroke="#111b27" stroke-width="1.2"/>
      <circle cx="6" cy="21" r="2.4" fill="#e8d5a8" stroke="#111b27" stroke-width="1"/>
    </svg>`;
  }
  if (category === 'danger') {
    return `<svg width="22" height="22" viewBox="0 0 24 24">
      <polygon points="12,2 22,20 2,20" fill="${c}" stroke="#f0e6d2" stroke-width="1.4"/>
      <text x="12" y="17" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">!</text>
    </svg>`;
  }
  if (category === 'mystery') {
    return `<svg width="20" height="20" viewBox="0 0 22 22">
      <polygon points="11,2 20,11 11,20 2,11" fill="${c}" stroke="#f0e6d2" stroke-width="1.4"/>
      <circle cx="11" cy="11" r="2.8" fill="#f0e6d2"/>
    </svg>`;
  }
  return `<svg width="20" height="20" viewBox="0 0 22 22">
    <circle cx="11" cy="11" r="7.5" fill="${c}" stroke="#f0e6d2" stroke-width="1.5"/>
    <circle cx="11" cy="11" r="2.5" fill="#111b27"/>
  </svg>`;
}

const PIN_CATEGORIES = [
  { id: 'party', label: 'Party Position', color: '#43a36d' },
  { id: 'camp', label: 'Camp / Waypoint', color: '#c8aa6e' },
  { id: 'danger', label: 'Beast Lair / Danger', color: '#c94b36' },
  { id: 'mystery', label: 'Hidden Ruin / Mystery', color: '#9b7ee0' },
  { id: 'note', label: 'Road Note', color: '#1da6bd' },
];

// 3-Tier Semantic Zoom Importance
const TIER_2_IDS = new Set([
  'palus', 'crucis', 'floris', 'fines', 'anavis', 'panum', 'harha', 'vadrum', 'naaqus',
  'hugh_moldhur', 'hugh_darhur', 'iria', 'pharos', 'kuranos', 'five_dark_steps', 'ratre_castle',
]);
const MAJOR_REGIONS = new Set([
  'Godless Ocean', 'Grotos Ocean', 'Torean Sea', 'The Great Range', 'Blue Desert', 'The Cold Wastes', 'Free Plains',
]);

function getPlaceTier(p, eraYear) {
  if (p.kind === 'ruin' && p.ruined && eraYear < p.ruined) return 1;
  if (p.kind === 'capital') return 1;
  if (TIER_2_IDS.has(p.id)) return 2;
  return 3;
}

// Detect canonical Hildarar Tongue key for any Waking World place
function detectPlaceTongue(p) {
  const reg = (p.region || '').toLowerCase();
  const id = (p.id || '').toLowerCase();
  if (id === 'vallberg' || reg.includes('northwest') || id === 'escur') return 'northern';
  if (id === 'glacatro' || id === 'orbisfeld' || p.kind === 'ruin') return 'mountain';
  if (reg.includes('southeast') || reg.includes('blue desert') || reg.includes('middleeast')) return 'low_east';
  if (reg.includes('northeast') || id === 'high_oak') return 'coarse';
  return 'low_west';
}

const COMPASS_ROSE_SVG = `<svg width="68" height="68" viewBox="0 0 80 80">
  <circle cx="40" cy="40" r="34" fill="rgba(245,238,222,0.45)" stroke="#1c1814" stroke-width="0.9" stroke-dasharray="2,2"/>
  <circle cx="40" cy="40" r="26" fill="none" stroke="#1c1814" stroke-width="0.7"/>
  <polygon points="40,14 45,35 40,40 35,35" fill="#8f2d1e" stroke="#1c1814" stroke-width="0.8"/>
  <polygon points="40,66 45,45 40,40 35,45" fill="#1c1814"/>
  <polygon points="66,40 45,35 40,40 45,45" fill="#1c1814"/>
  <polygon points="14,40 35,35 40,40 35,45" fill="#f5eede" stroke="#1c1814" stroke-width="0.8"/>
  <circle cx="40" cy="40" r="3" fill="#f5dfad" stroke="#1c1814" stroke-width="0.9"/>
  <text x="40" y="12" text-anchor="middle" font-family="Cinzel, serif" font-size="9" font-weight="700" fill="#1c1814">N</text>
</svg>`;

const CUSTOM_PINS_KEY = 'hildarar_studio_atlas_pins_v04';
const COORD_OVERRIDES_KEY = 'hildarar_studio_atlas_overrides_v04';

export function mountWorldAtlas(root, host) {
  const rawAtlas = host.data.atlasV1 || {
    mapWidth: 1130, mapHeight: 1600, kmPerPixel: 2.7862,
    eras: [], places: [], regions: [], routes: [], dreamPlaces: [], dreamRoutes: [],
    canonSessions: [], tongueZones: [],
  };
  const washImgSrc = host.data.mapWashDataUrl || './assets/hildarar_map_wash.webp';
  const inkImgSrc = host.data.mapInkDataUrl || './assets/hildarar_map_ink.webp';

  const savedOverrides = host.loadState(COORD_OVERRIDES_KEY, {});
  const atlas = {
    ...rawAtlas,
    places: rawAtlas.places.map((p) => (savedOverrides[p.id] ? { ...p, x: savedOverrides[p.id].x, y: savedOverrides[p.id].y } : { ...p })),
  };

  const state = {
    realm: 'waking',
    mapStyle: 'wash',
    layers: {
      settlements: true,
      ruins: true,
      routes: true,
      regions: true,
      sessions: false,
      tongues: false,
      customPins: true,
    },
    ttMode: true, // true = TT Mode (shows secret pins), false = Player View (hides TT-only pins)
    cartographerMode: false,
    drawerOpen: true,
    showLayersMenu: false,
    toolMode: 'inspect', // 'inspect' | 'measure' | 'pin'
    kindFilter: 'all', // 'all' | 'capital' | 'city' | 'ruin' | 'landmark'
    eraIndex: 3, // 3422 ATG
    selectedType: 'place', // 'place' | 'session' | 'pin'
    selectedId: 'palus',
    search: '',
    forgedLocalNpc: null,
    routeWaypoints: [],
    travelMode: 'foot',
    terrainMult: 1.0,
    hikingBonus: false,
    customPins: host.loadState(CUSTOM_PINS_KEY, []),
    pendingPin: null,
    lastClickCoord: null,
  };

  let map = null;
  let baseOverlay = null;
  let layerGroups = {};
  let ctxMenuEl = null;

  function toLatLng(x, y, h = atlas.mapHeight) {
    return L.latLng(h - y, x);
  }
  function fromLatLng(ll, h = atlas.mapHeight) {
    return { x: Math.round(ll.lng), y: Math.round(h - ll.lat) };
  }

  function saveOverrides() {
    const out = {};
    for (const p of atlas.places) out[p.id] = { x: p.x, y: p.y };
    host.saveState(COORD_OVERRIDES_KEY, out);
  }
  function savePins() {
    host.saveState(CUSTOM_PINS_KEY, state.customPins);
  }

  function ensureDrawerOpen() {
    if (!state.drawerOpen) {
      state.drawerOpen = true;
      root.querySelector('#atlas-stage')?.classList.remove('drawer-closed');
      root.querySelector('#atlas-drawer')?.classList.remove('collapsed');
      const btn = root.querySelector('#btn-toggle-drawer');
      if (btn) btn.textContent = 'Hide Folio →';
      setTimeout(() => map?.invalidateSize(), 240);
    }
  }

  function closeContextMenu() {
    if (ctxMenuEl) {
      ctxMenuEl.remove();
      ctxMenuEl = null;
    }
  }

  function calcRouteMetrics() {
    let pxTotal = 0;
    for (let i = 1; i < state.routeWaypoints.length; i++) {
      const a = state.routeWaypoints[i - 1];
      const b = state.routeWaypoints[i];
      pxTotal += Math.hypot(b.x - a.x, b.y - a.y);
    }
    const beers = pxTotal * (atlas.kmPerPixel || 2.7862);
    const vinos = beers / 10;
    const whiskeys = beers / 100;

    let beersPerDay = 40;
    let modeNote = 'Basic Move 5, 8 hrs/day (TRPG 1.0.0).';
    if (state.travelMode === 'foot') {
      beersPerDay = 40 * state.terrainMult * (state.hikingBonus ? 1.2 : 1.0);
    } else if (state.travelMode === 'caravan') {
      beersPerDay = 34 * state.terrainMult * (state.hikingBonus ? 1.15 : 1.0);
      modeNote = 'Loaded mules & wagons (Keeping the Mules).';
    } else if (state.travelMode === 'riverboat') {
      beersPerDay = 50;
      modeNote = 'Great River current & oars (3 days endurance).';
    } else if (state.travelMode === 'galley') {
      beersPerDay = 85;
      modeNote = 'Coastal War Galley (4–5 days fresh water limit!).';
    } else if (state.travelMode === 'merchant') {
      beersPerDay = 110;
      modeNote = 'Round Merchant / Cog under sail (20–30 days endurance).';
    }
    const days = beersPerDay > 0 ? beers / beersPerDay : 0;
    const waterWarning = state.travelMode === 'galley' && days > 4 ? 'Exceeds War Galley 4-day fresh water endurance — must touch shore!' : '';
    return {
      beers: Math.round(beers),
      vinos: Number(vinos.toFixed(1)),
      whiskeys: Number(whiskeys.toFixed(2)),
      days: Number(days.toFixed(1)),
      modeNote,
      waterWarning,
    };
  }

  // Dynamic Live Beers / Vinos / Whiskeys Scale Bar
  function updateScaleBar() {
    const slot = root.querySelector('#at-scale-bar');
    if (!slot || !map || state.realm !== 'waking') {
      if (slot) slot.style.display = 'none';
      return;
    }
    slot.style.display = 'block';
    const z = map.getZoom();
    const screenPxPerMapPx = Math.pow(2, z);
    const beersPerScreenPx = (atlas.kmPerPixel || 2.7862) / screenPxPerMapPx;
    const targetMaxPx = 148;
    const rawBeers = beersPerScreenPx * targetMaxPx;
    const niceSteps = [10, 20, 25, 50, 100, 200, 300, 500, 750, 1000, 1500];
    let chosenBeers = niceSteps[0];
    for (const s of niceSteps) {
      if (s <= rawBeers) chosenBeers = s;
    }
    const barPx = Math.max(46, Math.round(chosenBeers / beersPerScreenPx));
    const vinos = Number((chosenBeers / 10).toFixed(1));
    const whiskeys = Number((chosenBeers / 100).toFixed(2));
    const unitExtra = chosenBeers >= 100 ? ` · ${whiskeys} Whiskeys` : ` · ${vinos} Vinos`;

    const routeVisible = state.toolMode === 'measure' || state.routeWaypoints.length > 0;
    slot.classList.toggle('route-open', routeVisible);
    slot.innerHTML = `
      <div class="atlas-scale-caption">${chosenBeers} Beers${unitExtra}</div>
      <div class="atlas-scale-ruler" style="width:${barPx}px;"><span></span><span></span><span></span><span></span></div>
    `;
  }

  // Update floating HUD drawers WITHOUT destroying Leaflet! (Fixes Pan/Zoom Reset Bug!)
  function syncHudSubmenus() {
    const isWaking = state.realm === 'waking';
    const layerSlot = root.querySelector('#at-layers-submenu');
    const cartoSlot = root.querySelector('#at-carto-banner');
    const layerBtn = root.querySelector('#btn-toggle-layers');
    const ttBtn = root.querySelector('#btn-toggle-tt');

    if (layerBtn) layerBtn.classList.toggle('primary', state.showLayersMenu);
    if (ttBtn) {
      ttBtn.classList.toggle('primary', !state.ttMode);
      ttBtn.classList.toggle('accent', state.ttMode);
      ttBtn.textContent = state.ttMode ? 'TT View' : 'Player View';
    }

    if (layerSlot) {
      if (isWaking && state.showLayersMenu) {
        layerSlot.style.display = 'flex';
        layerSlot.innerHTML = [
          ['settlements', 'Cities'],
          ['ruins', 'Pristine Ruins'],
          ['routes', 'Roads & Sea Lanes'],
          ['regions', 'Regions & Seas'],
          ['sessions', 'Canon Sessions (I–IX)'],
          ['tongues', 'Tongues & Cultures'],
          ['customPins', 'Custom Pins'],
        ].map(([k, lbl]) => `<label class="row" style="font-size:0.78rem; cursor:pointer;"><input type="checkbox" data-layer="${k}" ${state.layers[k] ? 'checked' : ''} /> ${lbl}</label>`).join('');
        layerSlot.querySelectorAll('[data-layer]').forEach((cb) => {
          cb.addEventListener('change', () => {
            state.layers[cb.dataset.layer] = cb.checked;
            rebuildMapLayers();
          });
        });
      } else {
        layerSlot.style.display = 'none';
        layerSlot.innerHTML = '';
      }
    }

    if (cartoSlot) {
      if (isWaking && state.cartographerMode) {
        cartoSlot.style.display = 'flex';
      } else {
        cartoSlot.style.display = 'none';
      }
    }
  }

  function renderShell() {
    closeContextMenu();
    const era = atlas.eras[state.eraIndex] || atlas.eras[3];
    const isWaking = state.realm === 'waking';

    root.innerHTML = `
      <div class="atlas-stage ${state.drawerOpen ? '' : 'drawer-closed'}" id="atlas-stage">
        <div id="hildarar-leaflet-map" class="atlas-map-wrap ${isWaking ? '' : 'dream-realm'}"></div>
        ${isWaking ? `<div class="atlas-compass-rose" aria-hidden="true">${COMPASS_ROSE_SVG}</div>` : ''}
        <div class="atlas-scale-bar" id="at-scale-bar" style="display:none;"></div>

        <!-- FLOATING TOP HUD -->
        <div class="atlas-hud-top">
          <div class="atlas-hud-group">
            <button class="sm ${isWaking ? 'primary' : ''}" data-realm="waking">Waking World</button>
            <button class="sm ${!isWaking ? 'primary' : ''}" data-realm="dreams">Body of Dreams</button>
          </div>

          ${isWaking ? `
            <div class="atlas-hud-group">
              <button class="sm ${state.mapStyle === 'wash' ? 'primary' : ''}" data-style="wash">Wash</button>
              <button class="sm ${state.mapStyle === 'ink' ? 'primary' : ''}" data-style="ink">Ink</button>
            </div>

            <div class="atlas-hud-group">
              <button class="sm ${state.toolMode === 'inspect' ? 'primary' : ''}" data-mode="inspect">Pan</button>
              <button class="sm ${state.toolMode === 'measure' ? 'accent' : ''}" data-mode="measure">Route (<span id="at-wp-count">${state.routeWaypoints.length}</span>)</button>
              <button class="sm ${state.toolMode === 'pin' ? 'accent' : ''}" data-mode="pin">+ Pin</button>
              <button class="sm" id="btn-toggle-layers">Layers ▾</button>
              <button class="sm ${state.ttMode ? 'accent' : 'primary'}" id="btn-toggle-tt" title="Toggle Tale Teller secret pins vs Player View">${state.ttMode ? 'TT View' : 'Player View'}</button>
              <label class="row" style="font-size:0.76rem; margin-left:0.2rem; cursor:pointer;"><input type="checkbox" id="at-carto" ${state.cartographerMode ? 'checked' : ''} /> Cartographer</label>
            </div>

            <div class="atlas-hud-group" id="at-layers-submenu" style="display:none; width:100%; max-width:650px;"></div>

            <div class="atlas-hud-group" id="at-carto-banner" style="display:none; border-left:3px solid var(--gold);">
              <span style="font-size:0.78rem;"><strong>Cartographer:</strong> Drag pins to recalibrate · Right-click anywhere for quick actions</span>
              <button class="sm primary" id="btn-export-atlas">Export JSON</button>
              <button class="sm" id="btn-reset-coords">Reset</button>
            </div>
          ` : ''}
        </div>

        <!-- FLOATING BOTTOM ERA & ROUTE DOCK -->
        <div class="atlas-hud-bottom">
          <div id="at-pending-pin-slot" style="display:none;"></div>
          ${isWaking ? `<div id="at-route-slot" style="display:none;"></div>` : ''}
          ${isWaking ? `
            <div class="row space-between">
              <div class="row">
                <span class="eyebrow">Era</span>
                <input type="range" id="at-era" min="0" max="${atlas.eras.length - 1}" value="${state.eraIndex}" style="width:145px; min-height:auto;" />
                <span class="mono" id="at-era-year" style="font-size:0.84rem;"><strong>${era.year} ATG</strong></span>
                <span class="muted" id="at-era-desc" style="font-size:0.78rem; max-width:320px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(era.desc)}</span>
              </div>
              <div class="row">
                <button class="sm" data-cam="sw">SouthWest</button>
                <button class="sm" data-cam="range">Great Range</button>
                <button class="sm" data-cam="east">East</button>
                <button class="sm" data-cam="north">North</button>
                <button class="sm" data-cam="full">Full Map</button>
                <span class="mono muted" id="at-coord-readout" style="font-size:0.74rem;"></span>
              </div>
            </div>
          ` : `<div class="row space-between"><span class="eyebrow">Body of Dreams — Onirism 1–4</span><span class="mono muted" id="at-coord-readout"></span></div>`}
        </div>

        <!-- RIGHT SLIDE-OVER FOLIO DRAWER -->
        <aside class="atlas-drawer ${state.drawerOpen ? '' : 'collapsed'}" id="atlas-drawer">
          <div id="at-dossier-slot"></div>
          <div style="border-top:1px solid var(--slate-border); padding-top:0.85rem;" class="stack">
            <div class="row space-between">
              <span class="eyebrow">Gazetteer</span>
              <input id="at-search" placeholder="Search (/ to focus)..." value="${esc(state.search)}" style="width:170px; min-height:28px; font-size:0.82rem;" />
            </div>
            ${isWaking ? `
              <div class="row" style="gap:0.25rem;" id="at-kind-filters">
                ${[['all', 'All'], ['capital', 'Capitals'], ['city', 'Cities'], ['ruin', 'Ruins'], ['landmark', 'Landmarks']].map(([k, lbl]) => `
                  <button class="sm ${state.kindFilter === k ? 'primary' : ''}" data-kind-filter="${k}" style="min-height:22px; padding:0.1rem 0.42rem; font-size:0.7rem;">${lbl}</button>
                `).join('')}
              </div>
            ` : ''}
            <div id="at-gazetteer-list" class="stack" style="gap:0.35rem;"></div>
            ${isWaking ? `
              <div style="border-top:1px solid var(--slate-border); padding-top:0.65rem;" class="row space-between">
                <span class="eyebrow">Custom Pins (${state.customPins.length})</span>
                <div class="row" style="gap:0.25rem;">
                  <label class="btn sm" style="cursor:pointer; min-height:22px; padding:0.1rem 0.45rem; font-size:0.7rem;">Import<input type="file" id="at-import-pins" accept=".json" style="display:none;" /></label>
                  ${state.customPins.length ? `<button class="sm" id="at-export-pins-gaz" style="min-height:22px; padding:0.1rem 0.45rem; font-size:0.7rem;">Export</button>` : ''}
                </div>
              </div>
            ` : ''}
          </div>
        </aside>
        <button class="sm atlas-drawer-toggle" id="btn-toggle-drawer">${state.drawerOpen ? 'Hide Folio →' : '← Open Folio'}</button>
      </div>
    `;

    bindToolbarEvents();
    syncHudSubmenus();
    initLeafletMap();
    refreshSidebar();
    refreshRoutePanel();
  }

  function updateZoomClasses() {
    if (!map) return;
    const el = map.getContainer();
    const z = map.getZoom();
    el.classList.remove('zoom-continental', 'zoom-regional', 'zoom-local');
    let tierLabel = 'Local';
    if (z < 0.0) {
      el.classList.add('zoom-continental');
      tierLabel = 'Continental';
    } else if (z < 0.6) {
      el.classList.add('zoom-regional');
      tierLabel = 'Regional';
    } else {
      el.classList.add('zoom-local');
      tierLabel = 'Local';
    }

    const readout = root.querySelector('#at-coord-readout');
    if (readout) {
      readout.textContent = `${tierLabel} · ${z.toFixed(2)}×${state.lastClickCoord ? ` · (${state.lastClickCoord.x}, ${state.lastClickCoord.y})` : ''}`;
    }
    updateScaleBar();
  }

  function openContextMenu(containerPt, mapPt) {
    closeContextMenu();
    const stage = root.querySelector('#atlas-stage');
    if (!stage) return;
    const menu = document.createElement('div');
    menu.className = 'atlas-ctx-menu';
    const x = Math.min(stage.clientWidth - 230, Math.max(8, containerPt.x));
    const y = Math.min(stage.clientHeight - 175, Math.max(8, containerPt.y));
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
    menu.innerHTML = `
      <div class="atlas-ctx-hdr">Map Point (${mapPt.x}, ${mapPt.y})</div>
      <button class="atlas-ctx-item" data-ctx="route">🧭 Add Route Waypoint Here</button>
      <button class="atlas-ctx-item" data-ctx="party">⚑ Move Party Position Here</button>
      <button class="atlas-ctx-item" data-ctx="pin">📌 Drop Custom Pin Here</button>
      <button class="atlas-ctx-item" data-ctx="coords">📋 Copy Coordinates</button>
    `;
    menu.querySelector('[data-ctx="route"]')?.addEventListener('click', () => {
      state.routeWaypoints.push({ name: `(${mapPt.x}, ${mapPt.y})`, x: mapPt.x, y: mapPt.y });
      renderMeasureLayer();
      refreshRoutePanel();
      updateScaleBar();
      host.toast(`Added waypoint (${mapPt.x}, ${mapPt.y}) to route.`, 'ok');
      closeContextMenu();
    });
    menu.querySelector('[data-ctx="party"]')?.addEventListener('click', () => {
      const existing = state.customPins.find((p) => p.category === 'party');
      if (existing) {
        existing.x = mapPt.x;
        existing.y = mapPt.y;
      } else {
        state.customPins.push({
          id: `pin-party-${Date.now()}`,
          name: 'Party Position',
          category: 'party',
          color: '#43a36d',
          note: 'Current party location on the road.',
          secret: false,
          x: mapPt.x,
          y: mapPt.y,
        });
      }
      state.layers.customPins = true;
      savePins();
      rebuildMapLayers();
      host.toast(`Moved <strong>Party Position</strong> to (${mapPt.x}, ${mapPt.y}).`, 'ok');
      closeContextMenu();
    });
    menu.querySelector('[data-ctx="pin"]')?.addEventListener('click', () => {
      state.pendingPin = { x: mapPt.x, y: mapPt.y, realm: 'waking' };
      renderPendingPinPanel();
      closeContextMenu();
    });
    menu.querySelector('[data-ctx="coords"]')?.addEventListener('click', () => {
      navigator.clipboard?.writeText(`x: ${mapPt.x}, y: ${mapPt.y}`).catch(() => {});
      host.toast(`Copied <code>x: ${mapPt.x}, y: ${mapPt.y}</code>`, 'ok');
      closeContextMenu();
    });
    stage.appendChild(menu);
    ctxMenuEl = menu;
  }

  function initLeafletMap() {
    if (map) {
      map.remove();
      map = null;
    }
    const container = root.querySelector('#hildarar-leaflet-map');
    if (!container || typeof L === 'undefined') return;

    const isWaking = state.realm === 'waking';
    const W = isWaking ? atlas.mapWidth : 1100;
    const H = isWaking ? atlas.mapHeight : 800;
    const bounds = [[0, 0], [H, W]];

    map = L.map(container, {
      crs: L.CRS.Simple,
      minZoom: -1.25,
      maxZoom: 3,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 90,
      attributionControl: false,
      maxBounds: [[-150, -150], [H + 150, W + 150]],
      maxBoundsViscosity: 0.85,
    });

    if (isWaking) {
      baseOverlay = L.imageOverlay(state.mapStyle === 'wash' ? washImgSrc : inkImgSrc, bounds).addTo(map);
      map.setView(toLatLng(360, 1050, H), 0.25);
    } else {
      baseOverlay = null;
      map.fitBounds(bounds);
    }

    layerGroups = {
      tongues: L.layerGroup().addTo(map),
      routes: L.layerGroup().addTo(map),
      regions: L.layerGroup().addTo(map),
      settlements: L.layerGroup().addTo(map),
      ruins: L.layerGroup().addTo(map),
      sessions: L.layerGroup().addTo(map),
      customPins: L.layerGroup().addTo(map),
      measure: L.layerGroup().addTo(map),
    };

    map.on('zoomend', () => { closeContextMenu(); updateZoomClasses(); });
    map.on('movestart', closeContextMenu);
    map.on('click', (e) => {
      closeContextMenu();
      const pt = fromLatLng(e.latlng, H);
      state.lastClickCoord = pt;
      updateZoomClasses();
      if (!isWaking) return;
      if (state.toolMode === 'measure') {
        state.routeWaypoints.push({ name: `(${pt.x}, ${pt.y})`, x: pt.x, y: pt.y });
        renderMeasureLayer();
        refreshRoutePanel();
        updateScaleBar();
      } else if (state.toolMode === 'pin') {
        state.pendingPin = { x: pt.x, y: pt.y, realm: 'waking' };
        renderPendingPinPanel();
      } else if (state.cartographerMode) {
        host.toast(`Map pixel: <code>x: ${pt.x}, y: ${pt.y}</code>`);
      }
    });

    if (isWaking) {
      map.on('contextmenu', (e) => {
        L.DomEvent.preventDefault(e.originalEvent);
        const pt = fromLatLng(e.latlng, H);
        openContextMenu(e.containerPoint, pt);
      });
    }

    rebuildMapLayers();
    updateZoomClasses();
  }

  function makeFlyoutHtml(title, sub, body) {
    const snippet = body ? (body.length > 135 ? `${body.slice(0, 132)}…` : body) : '';
    return `<div class="hl-flyout-title">${esc(title)}</div>${sub ? `<div class="hl-flyout-sub">${esc(sub)}</div>` : ''}${snippet ? `<div class="hl-flyout-body">${esc(snippet)}</div>` : ''}`;
  }

  function rebuildMapLayers() {
    if (!map) return;
    Object.values(layerGroups).forEach((g) => g.clearLayers());
    const era = atlas.eras[state.eraIndex] || atlas.eras[3];

    if (state.realm === 'dreams') {
      const dMap = Object.fromEntries(atlas.dreamPlaces.map((p) => [p.id, p]));
      for (const pathIds of atlas.dreamRoutes) {
        const lls = pathIds.map((id) => dMap[id]).filter(Boolean).map((p) => toLatLng(p.x, p.y, 800));
        L.polyline(lls, { color: '#8a6cc8', weight: 2, dashArray: '6,6', opacity: 0.65 }).addTo(layerGroups.routes);
      }
      for (const p of atlas.dreamPlaces) {
        const isSel = state.selectedType === 'place' && state.selectedId === p.id;
        const icon = L.divIcon({
          className: 'hl-marker',
          html: `<div class="hl-pin-wrap ${isSel ? 'is-selected' : ''}"><div class="hl-glyph">${placeGlyphSvg('dream', false)}</div><div class="hl-ink-label dream">${esc(p.name)}</div></div>`,
          iconSize: [0, 0],
        });
        const m = L.marker(toLatLng(p.x, p.y, 800), { icon }).addTo(layerGroups.settlements);
        m.bindTooltip(makeFlyoutHtml(p.name, p.zone || 'Body of Dreams', stripMd(p.explicit?.[0] || p.landing || '')), {
          className: 'hl-flyout', direction: 'top', offset: [0, -12],
        });
        m.on('click', () => {
          state.selectedType = 'place';
          state.selectedId = p.id;
          ensureDrawerOpen();
          rebuildMapLayers();
          refreshSidebar();
        });
      }
      return;
    }

    const placeMap = Object.fromEntries(atlas.places.map((p) => [p.id, p]));

    // Tongues & Cultural Zones Layer (Tongues v0.8)
    if (state.layers.tongues && (atlas.tongueZones || []).length) {
      for (const tz of atlas.tongueZones) {
        const lls = tz.poly.map(([x, y]) => toLatLng(x, y));
        L.polygon(lls, {
          color: tz.color,
          weight: 1.5,
          dashArray: '5,4',
          fillColor: tz.color,
          fillOpacity: 0.16,
        })
          .bindTooltip(makeFlyoutHtml(tz.name, 'Tongues v0.8 Territory', tz.note), { className: 'hl-flyout', sticky: true })
          .addTo(layerGroups.tongues);

        const lblIcon = L.divIcon({
          className: 'hl-marker',
          html: `<div class="hl-pin-wrap"><span class="hl-tongue-lbl" style="color:${tz.color};">${esc(tz.name.split(' (')[0])}</span></div>`,
          iconSize: [0, 0],
        });
        L.marker(toLatLng(tz.labelX, tz.labelY), { icon: lblIcon, interactive: false }).addTo(layerGroups.tongues);
      }
    }

    // Roads, Passes & Sea Lanes
    if (state.layers.routes) {
      for (const rt of atlas.routes) {
        const pts = rt.points.map((id) => placeMap[id]).filter(Boolean);
        if (pts.length < 2) continue;
        const activeInEra = pts.some((p) => era.year >= (p.founded || 0) && (!p.ruined || era.year < p.ruined));
        const lls = pts.map((p) => toLatLng(p.x, p.y));
        const color = rt.kind === 'sea' ? '#365a7a' : rt.kind === 'pass' ? '#8c6236' : '#6b3a24';
        const dashArray = rt.kind === 'sea' ? '5,6' : rt.kind === 'pass' ? '3,4' : 'none';
        L.polyline(lls, { color, weight: rt.kind === 'road' ? 1.6 : 1.35, dashArray, opacity: activeInEra ? 0.54 : 0.1 })
          .bindTooltip(makeFlyoutHtml(rt.name, rt.kind === 'sea' ? 'Sea Lane' : rt.kind === 'pass' ? 'Mountain Pass / Track' : 'Royal / Trade Road', ''), { className: 'hl-flyout', sticky: true })
          .addTo(layerGroups.routes);
      }
    }

    // Regions, Seas & Mountains
    if (state.layers.regions) {
      for (const reg of atlas.regions) {
        const isMajor = MAJOR_REGIONS.has(reg.name);
        const icon = L.divIcon({
          className: 'hl-marker',
          html: `<div class="hl-pin-wrap ${isMajor ? '' : 'hl-reg-minor'}"><span class="hl-region-lbl ${reg.kind}">${esc(reg.name)}</span></div>`,
          iconSize: [0, 0],
        });
        L.marker(toLatLng(reg.x, reg.y), { icon, interactive: false }).addTo(layerGroups.regions);
      }
    }

    // Settlements & Ancient Pristine Ruins (with Runeterra Hover Flyout Cards!)
    for (const p of atlas.places) {
      const isRuin = p.kind === 'ruin';
      if (isRuin && !state.layers.ruins) continue;
      if (!isRuin && !state.layers.settlements) continue;
      if (state.kindFilter !== 'all' && p.kind !== state.kindFilter) continue;

      const existsYet = era.year >= (p.founded || 0);
      const isFallenRuin = Boolean(p.ruined && era.year >= p.ruined);
      const isSel = state.selectedType === 'place' && state.selectedId === p.id;
      const tier = getPlaceTier(p, era.year);
      const glyphKind = isRuin ? (isFallenRuin ? 'ruin' : 'capital') : p.kind;
      const lblClass = isRuin ? (isFallenRuin ? 'ruin ruin-fallen' : 'capital') : p.kind;
      const wrapClass = `hl-tier-${tier} ${isFallenRuin ? 'is-fallen' : ''} ${isSel ? 'is-selected' : ''}`;
      const wrapOpacity = !existsYet ? 'opacity:0.15;' : '';
      const displayName = isFallenRuin ? `† ${p.name}` : p.name;

      const icon = L.divIcon({
        className: 'hl-marker',
        html: `<div class="hl-pin-wrap ${wrapClass}" style="${wrapOpacity}">
          <div class="hl-glyph">${placeGlyphSvg(glyphKind, isFallenRuin)}</div>
          <div class="hl-ink-label ${lblClass}">${esc(displayName)}</div>
        </div>`,
        iconSize: [0, 0],
      });

      const marker = L.marker(toLatLng(p.x, p.y), {
        icon,
        draggable: state.cartographerMode,
      }).addTo(isRuin ? layerGroups.ruins : layerGroups.settlements);

      marker.bindTooltip(
        makeFlyoutHtml(
          displayName,
          `${p.region || 'Hildarar'} · ${p.kind}${isFallenRuin ? ` (Ruined ${p.ruined} ATG)` : ''}`,
          stripMd(p.explicit?.[0] || p.implicit?.[0] || 'Click to open archival folio.')
        ),
        { className: 'hl-flyout', direction: 'top', offset: [0, -14] }
      );

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        closeContextMenu();
        if (state.toolMode === 'measure') {
          state.routeWaypoints.push({ name: p.name, x: p.x, y: p.y });
          host.toast(`Added <strong>${esc(p.name)}</strong> to route.`, 'ok');
          renderMeasureLayer();
          refreshRoutePanel();
          updateScaleBar();
        } else {
          state.selectedType = 'place';
          state.selectedId = p.id;
          state.forgedLocalNpc = null;
          ensureDrawerOpen();
          rebuildMapLayers();
          refreshSidebar();
        }
      });

      if (state.cartographerMode) {
        marker.on('dragend', () => {
          const pt = fromLatLng(marker.getLatLng());
          p.x = pt.x;
          p.y = pt.y;
          saveOverrides();
          rebuildMapLayers();
          host.toast(`Moved <strong>${esc(p.name)}</strong> → (${pt.x}, ${pt.y})`, 'ok');
        });
      }
    }

    // Canon Table Sessions Overlay (I-IX, 3379-3422 ATG)
    if (state.layers.sessions && (atlas.canonSessions || []).length) {
      for (const sess of atlas.canonSessions) {
        const isSel = state.selectedType === 'session' && state.selectedId === sess.id;
        const icon = L.divIcon({
          className: 'hl-marker',
          html: `<div class="hl-pin-wrap ${isSel ? 'is-selected' : ''}"><div class="hl-session-badge">${esc(sess.roman)}</div></div>`,
          iconSize: [0, 0],
        });
        const m = L.marker(toLatLng(sess.x, sess.y), { icon }).addTo(layerGroups.sessions);
        m.bindTooltip(
          makeFlyoutHtml(`Session ${sess.roman} — ${sess.title}`, `${sess.year} ATG · Body of ${sess.body} · ${sess.place}`, `Walking Souls: ${sess.souls.join(', ')}`),
          { className: 'hl-flyout', direction: 'top', offset: [0, -14] }
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          state.selectedType = 'session';
          state.selectedId = sess.id;
          ensureDrawerOpen();
          rebuildMapLayers();
          refreshSidebar();
        });
      }
    }

    // Custom Pins (Fixed SVG Woodcut Markers + TT Secret Filtering + Click-to-Manage!)
    if (state.layers.customPins) {
      for (const pin of state.customPins) {
        if (pin.secret && !state.ttMode) continue;
        const isSel = state.selectedType === 'pin' && state.selectedId === pin.id;
        const icon = L.divIcon({
          className: 'hl-marker',
          html: `<div class="hl-pin-wrap ${isSel ? 'is-selected' : ''}">
            <div class="hl-glyph">${customPinSvg(pin.category || 'camp', pin.color)}</div>
            <div class="hl-custom-lbl">${pin.secret ? '🔒 ' : ''}${esc(pin.name)}</div>
          </div>`,
          iconSize: [0, 0],
        });
        const m = L.marker(toLatLng(pin.x, pin.y), { icon, draggable: state.cartographerMode }).addTo(layerGroups.customPins);
        m.bindTooltip(
          makeFlyoutHtml(pin.name, `${pin.secret ? 'TT Secret Pin' : 'Custom Pin'} · (${pin.x}, ${pin.y})`, pin.note || 'Click to edit or delete pin.'),
          { className: 'hl-flyout', direction: 'top', offset: [0, -14] }
        );
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          state.selectedType = 'pin';
          state.selectedId = pin.id;
          ensureDrawerOpen();
          rebuildMapLayers();
          refreshSidebar();
        });
        if (state.cartographerMode) {
          m.on('dragend', () => {
            const pt = fromLatLng(m.getLatLng());
            pin.x = pt.x;
            pin.y = pt.y;
            savePins();
            rebuildMapLayers();
            refreshSidebar();
          });
        }
      }
    }

    renderMeasureLayer();
  }

  function renderMeasureLayer() {
    if (!layerGroups.measure) return;
    layerGroups.measure.clearLayers();
    const wpBadge = root.querySelector('#at-wp-count');
    if (wpBadge) wpBadge.textContent = String(state.routeWaypoints.length);
    if (!state.routeWaypoints.length) return;

    const lls = state.routeWaypoints.map((w) => toLatLng(w.x, w.y));
    if (lls.length > 1) {
      L.polyline(lls, { color: '#1c1814', weight: 3.2, dashArray: '7,5' }).addTo(layerGroups.measure);
      for (let i = 1; i < state.routeWaypoints.length; i++) {
        const a = state.routeWaypoints[i - 1];
        const b = state.routeWaypoints[i];
        const segBeers = Math.round(Math.hypot(b.x - a.x, b.y - a.y) * atlas.kmPerPixel);
        const mid = toLatLng((a.x + b.x) / 2, (a.y + b.y) / 2);
        L.marker(mid, {
          interactive: false,
          icon: L.divIcon({ className: 'hl-marker', html: `<div class="hl-pin-wrap"><span class="badge warn">${segBeers} Beers</span></div>`, iconSize: [0, 0] }),
        }).addTo(layerGroups.measure);
      }
    }
    state.routeWaypoints.forEach((w, idx) => {
      L.marker(toLatLng(w.x, w.y), {
        interactive: false,
        icon: L.divIcon({ className: 'hl-marker', html: `<div class="hl-pin-wrap"><span class="badge ok">${idx + 1}</span></div>`, iconSize: [0, 0] }),
      }).addTo(layerGroups.measure);
    });
  }

  function renderPendingPinPanel() {
    const slot = root.querySelector('#at-pending-pin-slot');
    if (!slot) return;
    if (!state.pendingPin) { slot.innerHTML = ''; slot.style.display = 'none'; return; }
    slot.style.display = 'block';
    slot.innerHTML = `
      <div class="stack" style="gap:0.45rem;">
        <div class="row">
          <input id="inp-pin-name" placeholder="Pin title (e.g. Party Camp, Beast Lair)..." style="flex:1;" />
          <select id="inp-pin-cat">
            ${PIN_CATEGORIES.map((c) => `<option value="${c.id}">${esc(c.label)}</option>`).join('')}
          </select>
          <label class="row" style="font-size:0.76rem;"><input type="checkbox" id="inp-pin-secret" /> TT Secret</label>
        </div>
        <div class="row">
          <input id="inp-pin-note" placeholder="Optional note or rumor..." style="flex:1;" />
          <button class="sm primary" id="btn-save-pin">Save Pin</button>
          <button class="sm" id="btn-cancel-pin">Cancel</button>
        </div>
      </div>
    `;
    slot.querySelector('#btn-save-pin')?.addEventListener('click', () => {
      const name = slot.querySelector('#inp-pin-name')?.value.trim();
      const catId = slot.querySelector('#inp-pin-cat')?.value || 'camp';
      const cat = PIN_CATEGORIES.find((c) => c.id === catId) || PIN_CATEGORIES[1];
      const note = slot.querySelector('#inp-pin-note')?.value.trim() || '';
      const secret = Boolean(slot.querySelector('#inp-pin-secret')?.checked);
      if (!name) return;
      const newPin = { id: `pin-${Date.now()}`, ...state.pendingPin, name, category: cat.id, color: cat.color, note, secret };
      state.customPins.push(newPin);
      state.layers.customPins = true;
      savePins();
      state.pendingPin = null;
      state.toolMode = 'inspect';
      state.selectedType = 'pin';
      state.selectedId = newPin.id;
      renderPendingPinPanel();
      syncHudSubmenus();
      rebuildMapLayers();
      refreshSidebar();
      host.toast(`Saved pin "${esc(name)}"`, 'ok');
    });
    slot.querySelector('#btn-cancel-pin')?.addEventListener('click', () => { state.pendingPin = null; renderPendingPinPanel(); });
  }

  function refreshRoutePanel() {
    const slot = root.querySelector('#at-route-slot');
    if (!slot) return;
    if (state.toolMode !== 'measure' && state.routeWaypoints.length === 0) {
      slot.style.display = 'none';
      slot.innerHTML = '';
      updateScaleBar();
      return;
    }
    slot.style.display = 'block';
    const metrics = calcRouteMetrics();
    slot.innerHTML = `
      <div class="stack" style="gap:0.5rem;">
        <div class="row space-between">
          <strong>Beers / Vinos / Whiskeys Route &amp; Travel Calculator</strong>
          <div class="row">
            ${state.routeWaypoints.length ? `<button class="sm" id="btn-undo-wp">Undo</button><button class="sm" id="btn-clear-route">Clear Route</button>` : ''}
          </div>
        </div>
        <div class="row">
          <label class="field">Mode
            <select id="rt-mode">
              <option value="foot" ${state.travelMode === 'foot' ? 'selected' : ''}>On Foot (TRPG 1.0.0)</option>
              <option value="caravan" ${state.travelMode === 'caravan' ? 'selected' : ''}>Mule Caravan</option>
              <option value="riverboat" ${state.travelMode === 'riverboat' ? 'selected' : ''}>Riverboat</option>
              <option value="galley" ${state.travelMode === 'galley' ? 'selected' : ''}>War Galley (Coastal)</option>
              <option value="merchant" ${state.travelMode === 'merchant' ? 'selected' : ''}>Round Merchant / Cog</option>
            </select>
          </label>
          <label class="field">Terrain
            <select id="rt-terrain">
              <option value="1" ${state.terrainMult === 1 ? 'selected' : ''}>Plains / Road (×1.0)</option>
              <option value="0.8" ${state.terrainMult === 0.8 ? 'selected' : ''}>Light Woods (×0.8)</option>
              <option value="0.5" ${state.terrainMult === 0.5 ? 'selected' : ''}>Rough / Mountains (×0.5)</option>
              <option value="0.2" ${state.terrainMult === 0.2 ? 'selected' : ''}>Swamp / Snow (×0.2)</option>
            </select>
          </label>
          <label class="row" style="font-size:0.8rem; margin-top:0.85rem;">
            <input type="checkbox" id="rt-hiking" ${state.hikingBonus ? 'checked' : ''} /> Hiking (+20%)
          </label>
        </div>
        ${state.routeWaypoints.length >= 2 ? `
          <div class="stat-grid">
            <div class="stat-box"><div class="lbl">Beers (km)</div><div class="val">${metrics.beers}</div></div>
            <div class="stat-box"><div class="lbl">Vinos</div><div class="val">${metrics.vinos}</div></div>
            <div class="stat-box"><div class="lbl">Whiskeys</div><div class="val">${metrics.whiskeys}</div></div>
            <div class="stat-box"><div class="lbl">Travel Days</div><div class="val" style="color:var(--cinnabar-bright);">${metrics.days} d</div></div>
          </div>
          <div class="muted">${state.routeWaypoints.map((w) => esc(w.name)).join(' → ')} · ${esc(metrics.modeNote)}</div>
          ${metrics.waterWarning ? `<div class="alert danger"><strong>${esc(metrics.waterWarning)}</strong></div>` : ''}
        ` : '<div class="muted">Right-click anywhere or click cities in Route mode to measure Beers, Vinos, Whiskeys &amp; travel days.</div>'}
      </div>
    `;
    slot.querySelector('#btn-undo-wp')?.addEventListener('click', () => { state.routeWaypoints.pop(); renderMeasureLayer(); refreshRoutePanel(); });
    slot.querySelector('#btn-clear-route')?.addEventListener('click', () => { state.routeWaypoints = []; renderMeasureLayer(); refreshRoutePanel(); });
    slot.querySelector('#rt-mode')?.addEventListener('change', (e) => { state.travelMode = e.target.value; refreshRoutePanel(); });
    slot.querySelector('#rt-terrain')?.addEventListener('change', (e) => { state.terrainMult = Number(e.target.value) || 1; refreshRoutePanel(); });
    slot.querySelector('#rt-hiking')?.addEventListener('change', (e) => { state.hikingBonus = e.target.checked; refreshRoutePanel(); });
    updateScaleBar();
  }

  function openLightbox(place) {
    if (!place?.image) return;
    const isOfficial = place.imageType === 'official';
    const overlay = document.createElement('div');
    overlay.className = 'atlas-lightbox';
    overlay.innerHTML = `
      <img src="${esc(place.image)}" alt="${esc(place.name)}" />
      <div class="atlas-lightbox-caption">
        <span class="plate-stamp ${isOfficial ? 'official' : 'placeholder'}">${isOfficial ? 'Official Art' : 'Placeholder · AI Inferred'}</span>
        <h3>${esc(place.name)}</h3>
        <div class="muted">${esc(place.imageCaption || '')} · Click anywhere or press Esc to close</div>
      </div>
    `;
    const close = () => {
      document.removeEventListener('keydown', onKey);
      overlay.remove();
    };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    overlay.addEventListener('click', (e) => { if (e.target === overlay || e.target.closest('.atlas-lightbox-caption')) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
  }

  function renderDossierPlate(p, isWaking) {
    if (p.image) {
      const isOfficial = p.imageType === 'official';
      return `
        <div class="dossier-plate-card">
          <div class="dossier-plate-mat" id="btn-open-lightbox" title="Click to inspect full uncropped artwork">
            <img src="${esc(p.image)}" alt="${esc(p.name)}" loading="lazy" />
          </div>
          <div class="plate-meta-bar">
            <div class="plate-meta-top">
              <span class="plate-stamp ${isOfficial ? 'official' : 'placeholder'}">${isOfficial ? 'Official Art' : 'Placeholder · AI Inferred'}</span>
              <button class="sm" id="btn-expand-plate" style="min-height:22px; padding:0.1rem 0.45rem; font-size:0.7rem;">⤢ Full View</button>
            </div>
            ${p.imageCaption ? `<div class="plate-caption">${esc(p.imageCaption)}</div>` : ''}
          </div>
        </div>
      `;
    }
    const bg = !isWaking ? '#20173b' : p.kind === 'ruin' ? '#2c1e24' : '#18283a';
    const stroke = !isWaking ? '#d4af37' : p.kind === 'ruin' ? '#d96a54' : '#c8aa6e';
    const motif = !isWaking
      ? `<circle cx="160" cy="82" r="22" fill="none" stroke="${stroke}" stroke-width="1.2" stroke-dasharray="3,3"/><circle cx="160" cy="82" r="6" fill="${stroke}"/>`
      : p.kind === 'ruin'
        ? `<polygon points="160,56 184,82 160,108 136,82" fill="none" stroke="${stroke}" stroke-width="1.3" stroke-dasharray="4,3"/><line x1="115" y1="108" x2="205" y2="108" stroke="${stroke}" stroke-width="1"/>`
        : `<path d="M90,108 Q125,80 160,92 T230,108" fill="none" stroke="${stroke}" stroke-width="1.3"/><circle cx="160" cy="68" r="9" fill="none" stroke="${stroke}" stroke-width="1.2"/>`;
    return `
      <div class="dossier-plate-card">
        <div class="dossier-plate-fallback" style="background:${bg};">
          <svg viewBox="0 0 320 200" style="width:100%; height:100%; display:block;">
            <rect x="10" y="10" width="300" height="180" fill="none" stroke="${stroke}" stroke-opacity="0.35" stroke-width="1"/>
            <rect x="15" y="15" width="290" height="170" fill="none" stroke="${stroke}" stroke-opacity="0.2" stroke-width="0.8"/>
            ${motif}
            <text x="160" y="138" text-anchor="middle" font-family="Cinzel, Georgia, serif" font-size="13" fill="#f4efe2" letter-spacing="2">${esc(p.name.toUpperCase())}</text>
            <text x="160" y="156" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-style="italic" font-size="11" fill="${stroke}">${esc(p.region || p.zone || 'Hildarar')}</text>
          </svg>
        </div>
        <div class="plate-meta-bar">
          <div class="plate-meta-top">
            <span class="plate-stamp placeholder">Placeholder · No Art Yet</span>
            <span class="muted" style="font-size:0.72rem;">Awaiting canon art</span>
          </div>
        </div>
      </div>
    `;
  }

  function forgeLocalNpcForPlace(place) {
    const tData = host.data.tonguesV08;
    if (!tData) return null;
    const id = (place.id || '').toLowerCase();
    const key = detectPlaceTongue(place);
    let accent = 'loww';
    if (id === 'anavis' || id === 'torea') accent = 'lowwt';
    else if (key === 'low_east') accent = 'lowe';
    else if (key === 'mountain') accent = 'mountain';
    else if (key === 'northern') accent = 'north';
    else if (key === 'coarse') accent = 'coarse';
    else if (key === 'silver') accent = 'silver';
    const forged = forgeFromDataset(tData, { tongue: accent, kind: 'person', gender: 'any' });
    return {
      full: forged.primary,
      occ: forged.details?.[0] || forged.note || 'Local Soul',
      tongue: forged.tongueLabel,
    };
  }

  function refreshSidebar() {
    const isWaking = state.realm === 'waking';
    const activeList = isWaking ? atlas.places : atlas.dreamPlaces;
    const dossierSlot = root.querySelector('#at-dossier-slot');

    if (dossierSlot) {
      if (state.selectedType === 'session') {
        const sess = (atlas.canonSessions || []).find((s) => s.id === state.selectedId);
        if (sess) {
          dossierSlot.innerHTML = `
            <div class="stack" style="gap:0.75rem;">
              <div style="border-bottom:1px solid var(--hairline-strong); padding-bottom:0.65rem;">
                <div class="row space-between">
                  <span class="eyebrow">Canon Table Session ${esc(sess.roman)}</span>
                  <span class="badge ok">${sess.year} ATG · ${esc(sess.body)}</span>
                </div>
                <h2 style="margin:0.25rem 0 0.35rem; font-size:1.55rem;">${esc(sess.title)}</h2>
                <div class="muted">${esc(sess.place)}</div>
              </div>
              <p style="margin:0;">${esc(sess.summary)}</p>
              <div>
                <div class="eyebrow" style="margin-bottom:0.3rem;">Walking Souls</div>
                <div class="row" style="gap:0.3rem;">${sess.souls.map((s) => `<span class="badge warn">${esc(s)}</span>`).join('')}</div>
              </div>
              <div class="row">
                <button class="sm primary" id="btn-jump-chronicle">Open Full Chronicle →</button>
                <button class="sm accent" id="btn-sess-to-route">+ Add to Route</button>
              </div>
            </div>
          `;
          dossierSlot.querySelector('#btn-jump-chronicle')?.addEventListener('click', () => {
            document.querySelector('[data-tab="chronicle"]')?.click();
          });
          dossierSlot.querySelector('#btn-sess-to-route')?.addEventListener('click', () => {
            state.routeWaypoints.push({ name: `Session ${sess.roman} (${sess.place})`, x: sess.x, y: sess.y });
            renderMeasureLayer();
            refreshRoutePanel();
          });
        }
      } else if (state.selectedType === 'pin') {
        const pin = state.customPins.find((p) => p.id === state.selectedId);
        if (pin) {
          dossierSlot.innerHTML = `
            <div class="stack" style="gap:0.7rem;">
              <div style="border-bottom:1px solid var(--hairline-strong); padding-bottom:0.6rem;">
                <div class="row space-between">
                  <span class="eyebrow">Custom Campaign Pin</span>
                  <span class="badge ${pin.secret ? 'danger' : 'ok'}">${pin.secret ? '🔒 TT Secret' : 'Visible to Players'}</span>
                </div>
                <h2 style="margin:0.25rem 0 0.2rem; font-size:1.5rem;">${esc(pin.name)}</h2>
                <div class="mono muted" style="font-size:0.75rem;">Coords (${pin.x}, ${pin.y})</div>
              </div>
              <label class="field">Pin Name<input id="ed-pin-name" value="${esc(pin.name)}" /></label>
              <label class="field">Notes / Rumors<textarea id="ed-pin-note" rows="3">${esc(pin.note || '')}</textarea></label>
              <label class="row" style="font-size:0.82rem;"><input type="checkbox" id="ed-pin-secret" ${pin.secret ? 'checked' : ''} /> Hide in Player View (TT Secret)</label>
              <div class="row space-between">
                <button class="sm accent" id="btn-pin-route">+ Add to Route</button>
                <button class="sm danger" id="btn-pin-delete">Delete Pin</button>
              </div>
            </div>
          `;
          dossierSlot.querySelector('#ed-pin-name')?.addEventListener('change', (e) => { pin.name = e.target.value.trim() || pin.name; savePins(); rebuildMapLayers(); });
          dossierSlot.querySelector('#ed-pin-note')?.addEventListener('change', (e) => { pin.note = e.target.value; savePins(); rebuildMapLayers(); });
          dossierSlot.querySelector('#ed-pin-secret')?.addEventListener('change', (e) => { pin.secret = e.target.checked; savePins(); rebuildMapLayers(); refreshSidebar(); });
          dossierSlot.querySelector('#btn-pin-route')?.addEventListener('click', () => {
            state.routeWaypoints.push({ name: pin.name, x: pin.x, y: pin.y });
            renderMeasureLayer();
            refreshRoutePanel();
          });
          dossierSlot.querySelector('#btn-pin-delete')?.addEventListener('click', () => {
            state.customPins = state.customPins.filter((x) => x.id !== pin.id);
            savePins();
            state.selectedType = 'place';
            state.selectedId = 'palus';
            rebuildMapLayers();
            refreshSidebar();
            host.toast(`Deleted custom pin "${esc(pin.name)}".`, 'danger');
          });
        }
      } else {
        const selected = activeList.find((p) => p.id === state.selectedId) || activeList[0];
        if (selected) {
          const statusBadgeClass = selected.canonStatus === 'Rich Literary Canon' ? 'ok' : selected.canonStatus === 'Map & Primer Only' ? '' : 'warn';
          dossierSlot.innerHTML = `
            <div class="stack" style="gap:0.75rem;">
              ${renderDossierPlate(selected, isWaking)}
              <div style="border-bottom:1px solid var(--hairline-strong); padding-bottom:0.65rem;">
                <div class="row space-between">
                  <span class="eyebrow">${esc(selected.region || selected.zone)} ${selected.kind ? `· ${esc(selected.kind)}` : ''}</span>
                  <span class="badge ${statusBadgeClass}">${esc(selected.canonStatus || 'Canon')}</span>
                </div>
                <h2 style="margin:0.2rem 0 0.35rem; font-size:1.65rem;">${esc(selected.name)}</h2>
                <div class="row space-between">
                  <span class="mono muted" style="font-size:0.75rem;">Coords (${selected.x}, ${selected.y}) ${selected.ruined ? `· Ruined ${selected.ruined} ATG` : ''}</span>
                  ${isWaking ? `
                    <div class="row" style="gap:0.3rem;">
                      <button class="sm" id="btn-forge-local-npc" title="Forge a canon-accurate local NPC using this city's Tongue">⚄ Local NPC</button>
                      <button class="sm accent" id="btn-add-to-route">+ Route</button>
                    </div>
                  ` : ''}
                </div>
              </div>

              ${state.forgedLocalNpc ? `
                <div class="alert ok" style="padding:0.5rem 0.7rem;">
                  <div class="eyebrow">${esc(state.forgedLocalNpc.tongue)}</div>
                  <div><strong>${esc(state.forgedLocalNpc.full)}</strong> — <span class="muted">${esc(state.forgedLocalNpc.occ)}</span></div>
                </div>
              ` : ''}

              ${selected.landing ? `<div class="alert"><strong>Onirism Landing:</strong> ${esc(selected.landing)}</div>` : ''}

              ${selected.explicit?.length ? `
                <div>
                  <div class="eyebrow" style="color:var(--cinnabar-bright); margin-bottom:0.35rem;">Explicit in the Tales</div>
                  <ul style="margin:0; padding-left:1.1rem; font-family:var(--font-body); font-size:0.98rem; line-height:1.5; display:flex; flex-direction:column; gap:0.35rem;">
                    ${selected.explicit.map((line) => `<li>${formatCanon(line)}</li>`).join('')}
                  </ul>
                </div>
              ` : ''}

              ${selected.implicit?.length ? `
                <div class="inline-panel" style="border-left:2px solid var(--gold);">
                  <div class="eyebrow" style="margin-bottom:0.3rem;">Implicit in the Literature</div>
                  <ul style="margin:0; padding-left:1.1rem; font-family:var(--font-body); font-style:italic; font-size:0.95rem; color:var(--text-soft); line-height:1.48; display:flex; flex-direction:column; gap:0.28rem;">
                    ${selected.implicit.map((line) => `<li>${formatCanon(line)}</li>`).join('')}
                  </ul>
                </div>
              ` : ''}

              ${selected.figures?.length ? `
                <div>
                  <div class="eyebrow" style="margin-bottom:0.28rem;">Attested Figures</div>
                  <div class="row" style="gap:0.3rem;">
                    ${selected.figures.map((f) => `<span class="badge">${esc(f)}</span>`).join('')}
                  </div>
                </div>
              ` : ''}

              ${selected.tales?.length ? `
                <div>
                  <div class="eyebrow" style="margin-bottom:0.28rem;">Sources &amp; Tales</div>
                  <ul style="margin:0; padding-left:1.1rem; font-size:0.82rem; color:var(--text-muted); line-height:1.45;">
                    ${selected.tales.map((t) => `<li>${esc(t)}</li>`).join('')}
                  </ul>
                </div>
              ` : ''}
            </div>
          `;
          dossierSlot.querySelector('#btn-open-lightbox')?.addEventListener('click', () => openLightbox(selected));
          dossierSlot.querySelector('#btn-expand-plate')?.addEventListener('click', () => openLightbox(selected));
          dossierSlot.querySelector('#btn-forge-local-npc')?.addEventListener('click', () => {
            state.forgedLocalNpc = forgeLocalNpcForPlace(selected);
            refreshSidebar();
          });
          dossierSlot.querySelector('#btn-add-to-route')?.addEventListener('click', () => {
            state.routeWaypoints.push({ name: selected.name, x: selected.x, y: selected.y });
            host.toast(`Added <strong>${esc(selected.name)}</strong> to route.`, 'ok');
            renderMeasureLayer();
            refreshRoutePanel();
          });
        }
      }
    }

    const gazEl = root.querySelector('#at-gazetteer-list');
    if (gazEl) {
      let filtered = activeList;
      if (isWaking && state.kindFilter !== 'all') {
        filtered = filtered.filter((p) => p.kind === state.kindFilter);
      }
      if (state.search) {
        const q = state.search.toLowerCase();
        filtered = filtered.filter((p) => `${p.name} ${p.region || p.zone} ${(p.explicit || []).join(' ')} ${(p.implicit || []).join(' ')} ${(p.figures || []).join(' ')}`.toLowerCase().includes(q));
      }
      gazEl.innerHTML = filtered.map((p) => {
        const isSel = state.selectedType === 'place' && state.selectedId === p.id;
        return `
          <div class="row space-between" style="padding:0.42rem 0.58rem; border:1px solid ${isSel ? 'var(--gold)' : 'var(--slate-border)'}; background:${isSel ? 'rgba(200,170,110,0.16)' : 'rgba(21,33,47,0.65)'}; border-radius:2px; cursor:pointer; font-size:0.84rem;" data-gaz-id="${p.id}">
            <span><strong style="color:${isSel ? 'var(--gold-bright)' : 'var(--text-bone)'};">${esc(p.name)}</strong> <span class="muted" style="font-size:0.74rem;">${esc(p.region || p.zone)}</span></span>
            <span class="badge">${esc(p.kind || 'Dream')}</span>
          </div>
        `;
      }).join('') || '<div class="muted">No matching places.</div>';

      gazEl.querySelectorAll('[data-gaz-id]').forEach((el) => {
        el.addEventListener('click', () => {
          const p = activeList.find((x) => x.id === el.dataset.gazId);
          if (!p) return;
          state.selectedType = 'place';
          state.selectedId = p.id;
          state.forgedLocalNpc = null;
          const H = isWaking ? atlas.mapHeight : 800;
          if (map) map.flyTo(toLatLng(p.x, p.y, H), isWaking ? 1.25 : 0.5, { duration: 0.65 });
          rebuildMapLayers();
          refreshSidebar();
        });
      });
    }
  }

  function bindToolbarEvents() {
    root.querySelectorAll('[data-realm]').forEach((b) => {
      b.addEventListener('click', () => {
        state.realm = b.dataset.realm;
        state.selectedType = 'place';
        state.selectedId = state.realm === 'waking' ? 'palus' : atlas.dreamPlaces[0]?.id;
        state.toolMode = 'inspect';
        renderShell();
      });
    });

    root.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        state.toolMode = b.dataset.mode;
        state.pendingPin = null;
        root.querySelectorAll('[data-mode]').forEach((x) => {
          x.classList.remove('primary', 'accent');
          if (x.dataset.mode === state.toolMode) x.classList.add(state.toolMode === 'inspect' ? 'primary' : 'accent');
        });
        renderPendingPinPanel();
        refreshRoutePanel();
      });
    });

    // ZERO-RESET Toggles (preserves pan/zoom!)
    root.querySelector('#btn-toggle-layers')?.addEventListener('click', () => {
      state.showLayersMenu = !state.showLayersMenu;
      syncHudSubmenus();
    });

    root.querySelector('#btn-toggle-tt')?.addEventListener('click', () => {
      state.ttMode = !state.ttMode;
      syncHudSubmenus();
      rebuildMapLayers();
      host.toast(state.ttMode ? 'Switched to <strong>TT View</strong> (secret pins visible).' : 'Switched to <strong>Player View</strong> (TT secret pins hidden).', 'ok');
    });

    root.querySelector('#at-carto')?.addEventListener('change', (e) => {
      state.cartographerMode = e.target.checked;
      syncHudSubmenus();
      rebuildMapLayers();
      host.toast(state.cartographerMode ? 'Cartographer Mode enabled — drag pins to recalibrate.' : 'Cartographer Mode disabled.');
    });

    root.querySelector('#btn-toggle-drawer')?.addEventListener('click', () => {
      state.drawerOpen = !state.drawerOpen;
      root.querySelector('#atlas-stage')?.classList.toggle('drawer-closed', !state.drawerOpen);
      root.querySelector('#atlas-drawer')?.classList.toggle('collapsed', !state.drawerOpen);
      const btn = root.querySelector('#btn-toggle-drawer');
      if (btn) btn.textContent = state.drawerOpen ? 'Hide Folio →' : '← Open Folio';
      setTimeout(() => map?.invalidateSize(), 240);
    });

    root.querySelector('#btn-export-atlas')?.addEventListener('click', () => {
      host.exportJson('atlas_v1.json', atlas);
      host.toast('Exported calibrated atlas_v1.json!', 'ok');
    });
    root.querySelector('#btn-reset-coords')?.addEventListener('click', () => {
      localStorage.removeItem(COORD_OVERRIDES_KEY);
      atlas.places = rawAtlas.places.map((p) => ({ ...p }));
      rebuildMapLayers();
      refreshSidebar();
      host.toast('Reset coordinates to calibrated PPTX defaults.');
    });

    root.querySelector('#at-era')?.addEventListener('input', (e) => {
      state.eraIndex = Number(e.target.value);
      const era = atlas.eras[state.eraIndex];
      const yEl = root.querySelector('#at-era-year');
      const dEl = root.querySelector('#at-era-desc');
      if (yEl) yEl.innerHTML = `<strong>${era.year} ATG</strong>`;
      if (dEl) dEl.textContent = era.desc;
      rebuildMapLayers();
    });

    root.querySelector('#at-search')?.addEventListener('input', (e) => { state.search = e.target.value; refreshSidebar(); });

    root.querySelectorAll('[data-kind-filter]').forEach((b) => {
      b.addEventListener('click', () => {
        state.kindFilter = b.dataset.kindFilter;
        root.querySelectorAll('[data-kind-filter]').forEach((x) => x.classList.toggle('primary', x.dataset.kindFilter === state.kindFilter));
        rebuildMapLayers();
        refreshSidebar();
      });
    });

    root.querySelector('#at-export-pins-gaz')?.addEventListener('click', () => {
      host.exportJson('hildarar_atlas_pins.json', state.customPins);
      host.toast(`Exported ${state.customPins.length} custom pins.`, 'ok');
    });

    root.querySelector('#at-import-pins')?.addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        if (Array.isArray(parsed)) {
          state.customPins = [...state.customPins, ...parsed];
          savePins();
          rebuildMapLayers();
          refreshSidebar();
          host.toast(`Imported ${parsed.length} custom pins.`, 'ok');
        }
      } catch (err) {
        host.toast(`Pin import failed: ${esc(err.message)}`, 'danger');
      }
    });

    root.querySelectorAll('[data-style]').forEach((b) => {
      b.addEventListener('click', () => {
        state.mapStyle = b.dataset.style;
        root.querySelectorAll('[data-style]').forEach((x) => x.classList.toggle('primary', x.dataset.style === state.mapStyle));
        if (baseOverlay) baseOverlay.setUrl(state.mapStyle === 'wash' ? washImgSrc : inkImgSrc);
      });
    });

    const cams = {
      sw: [275, 1080, 0.75],
      range: [500, 960, 0.75],
      east: [710, 1020, 0.25],
      north: [560, 500, 0.0],
      full: [565, 800, -1.25],
    };
    root.querySelectorAll('[data-cam]').forEach((b) => {
      b.addEventListener('click', () => {
        const c = cams[b.dataset.cam];
        if (c && map) map.flyTo(toLatLng(c[0], c[1]), c[2], { duration: 0.7 });
      });
    });
  }

  // Keyboard shortcuts ('/' search, 'Esc' close context menu)
  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      closeContextMenu();
    } else if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      ensureDrawerOpen();
      root.querySelector('#at-search')?.focus();
    }
  };
  document.addEventListener('keydown', onKeyDown);

  const navTarget = typeof host.consumeNav === 'function' ? host.consumeNav() : null;
  if (navTarget) {
    if (navTarget.realm === 'dreams') {
      state.realm = 'dreams';
    } else if (navTarget.placeId || navTarget.sessionNum) {
      state.realm = 'waking';
    }
    if (navTarget.sessionNum) {
      state.layers.sessions = true;
      const s = (atlas.canonSessions || []).find((x, idx) => x.num === navTarget.sessionNum || idx + 1 === navTarget.sessionNum);
      if (s) {
        state.selectedType = 'session';
        state.selectedId = s.id;
      }
    } else if (navTarget.placeId) {
      state.selectedType = 'place';
      state.selectedId = navTarget.placeId;
    }
    state.drawerOpen = true;
  }

  renderShell();

  if (navTarget && map) {
    setTimeout(() => {
      if (!map) return;
      if (navTarget.sessionNum) {
        const s = (atlas.canonSessions || []).find((x, idx) => x.num === navTarget.sessionNum || idx + 1 === navTarget.sessionNum);
        if (s) map.flyTo(toLatLng(s.x, s.y), 0.95, { duration: 0.75 });
      } else if (navTarget.placeId) {
        const isDream = state.realm === 'dreams';
        const list = isDream ? atlas.dreamPlaces : atlas.places;
        const p = list.find((x) => x.id === navTarget.placeId);
        if (p) {
          const H = isDream ? 800 : atlas.mapHeight;
          map.flyTo(toLatLng(p.x, p.y, H), isDream ? 0.55 : 1.2, { duration: 0.75 });
        }
      }
    }, 120);
  }
  return () => {
    document.removeEventListener('keydown', onKeyDown);
    closeContextMenu();
    if (map) {
      map.remove();
      map = null;
    }
  };
}
