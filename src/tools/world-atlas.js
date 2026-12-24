// Tool 9 (Pre-Release v0.4): Leaflet CRS.Simple Interactive World & Dream Atlas
// Exact srcRect-calibrated coordinates + Zoom-Dependent Labels + Cartographer Drag Mode + Beers/Vinos/Whiskeys Route Planner

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Render *italic* canonical book/tale titles safely after HTML-escaping
function formatCanon(str) {
  return esc(str)
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

// Hand-drawn woodcut-inspired SVG cartographic glyphs (replaces generic web circles)
function placeGlyphSvg(kind, isFallenRuin) {
  if (kind === 'dream') {
    return `<svg width="18" height="18" viewBox="0 0 20 20"><polygon points="10,1 12.4,7.6 19,10 12.4,12.4 10,19 7.6,12.4 1,10 7.6,7.6" fill="#d4af37" stroke="#18122b" stroke-width="1.2"/></svg>`;
  }
  if (kind === 'capital') {
    // Engraved eight-point cartographic capital star with crimson heart
    return `<svg width="20" height="20" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="8.5" fill="#f5eede" fill-opacity="0.88" stroke="#1c1814" stroke-width="1.3"/>
      <polygon points="12,3 14,9.2 20.5,12 14,14.8 12,21 10,14.8 3.5,12 10,9.2" fill="#8f2d1e" stroke="#1c1814" stroke-width="0.9"/>
      <circle cx="12" cy="12" r="2.2" fill="#f5dfad"/>
    </svg>`;
  }
  if (kind === 'ruin') {
    if (isFallenRuin) {
      // Ghostly broken diamond spire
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
    // Engraved anchor/harbor ring
    return `<svg width="16" height="16" viewBox="0 0 20 20">
      <circle cx="10" cy="10" r="6" fill="#f5eede" stroke="#2b4e6e" stroke-width="1.5"/>
      <circle cx="10" cy="10" r="2.3" fill="#2b4e6e"/>
    </svg>`;
  }
  if (kind === 'landmark') {
    // Engraved obelisk / monolith diamond
    return `<svg width="16" height="16" viewBox="0 0 20 20">
      <polygon points="10,2 15,16 10,13.5 5,16" fill="#5d4a8a" stroke="#1c1814" stroke-width="1.1"/>
    </svg>`;
  }
  // Standard walled city: double-ring antique town seal
  return `<svg width="15" height="15" viewBox="0 0 18 18">
    <circle cx="9" cy="9" r="5.5" fill="#f5eede" stroke="#1c1814" stroke-width="1.4"/>
    <circle cx="9" cy="9" r="2.2" fill="#1c1814"/>
  </svg>`;
}

// 3-Tier Semantic Zoom Importance:
// Tier 1 (Continental): Major Capitals (visible even fully zoomed out)
// Tier 2 (Regional): Key Cities, Major Ruins & Iconic Landmarks (appear at mid zoom)
// Tier 3 (Local): Towns, Ports & Frontier Places (appear as you zoom in closer)
const TIER_2_IDS = new Set([
  'palus', 'crucis', 'floris', 'fines', 'anavis', 'panum', 'harha', 'vadrum', 'naaqus',
  'hugh_moldhur', 'hugh_darhur', 'iria', 'pharos', 'kuranos', 'five_dark_steps', 'ratre_castle'
]);
const MAJOR_REGIONS = new Set([
  'Godless Ocean', 'Grotos Ocean', 'Torean Sea', 'The Great Range', 'Blue Desert', 'The Cold Wastes', 'Free Plains'
]);

function getPlaceTier(p, eraYear) {
  // Living Pristine capitals in 500 ATG elevate to Tier 1!
  if (p.kind === 'ruin' && p.ruined && eraYear < p.ruined) return 1;
  if (p.kind === 'capital') return 1;
  if (TIER_2_IDS.has(p.id)) return 2;
  return 3;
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
  const rawAtlas = host.data.atlasV1 || { mapWidth: 1130, mapHeight: 1600, kmPerPixel: 2.7862, eras: [], places: [], regions: [], routes: [], dreamPlaces: [], dreamRoutes: [] };
  const washImgSrc = host.data.mapWashDataUrl || './assets/hildarar_map_wash.webp';
  const inkImgSrc = host.data.mapInkDataUrl || './assets/hildarar_map_ink.webp';

  // Apply any Cartographer Mode coordinate overrides saved locally
  const savedOverrides = host.loadState(COORD_OVERRIDES_KEY, {});
  const atlas = {
    ...rawAtlas,
    places: rawAtlas.places.map((p) => (savedOverrides[p.id] ? { ...p, x: savedOverrides[p.id].x, y: savedOverrides[p.id].y } : { ...p })),
  };

  const state = {
    realm: 'waking', // 'waking' | 'dreams'
    mapStyle: 'wash', // 'wash' | 'ink'
    layers: {
      settlements: true,
      ruins: true,
      routes: true,
      regions: true,
      customPins: true,
    },
    ttMode: false,
    cartographerMode: false,
    drawerOpen: true,
    showLayersMenu: false,
    toolMode: 'inspect', // 'inspect' | 'measure' | 'pin'
    eraIndex: 3, // 3422 ATG
    selectedId: 'palus',
    search: '',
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

  function renderShell() {
    const era = atlas.eras[state.eraIndex] || atlas.eras[3];
    const isWaking = state.realm === 'waking';

    root.innerHTML = `
      <div class="atlas-stage ${state.drawerOpen ? '' : 'drawer-closed'}" id="atlas-stage">
        <!-- FULL-VIEWPORT LEAFLET CANVAS -->
        <div id="hildarar-leaflet-map" class="atlas-map-wrap ${isWaking ? '' : 'dream-realm'}"></div>
        ${isWaking ? `<div class="atlas-compass-rose" aria-hidden="true">${COMPASS_ROSE_SVG}</div>` : ''}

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
              <button class="sm ${state.showLayersMenu ? 'primary' : ''}" id="btn-toggle-layers">Layers ▾</button>
              <label class="row" style="font-size:0.76rem; margin-left:0.2rem;"><input type="checkbox" id="at-carto" ${state.cartographerMode ? 'checked' : ''} /> Cartographer</label>
            </div>
          ` : ''}

          ${isWaking && state.showLayersMenu ? `
            <div class="atlas-hud-group" style="width:100%; max-width:560px;">
              ${[
                ['settlements', 'Cities'],
                ['ruins', 'Pristine Ruins'],
                ['routes', 'Roads & Sea Lanes'],
                ['regions', 'Regions & Seas'],
                ['customPins', 'Custom Pins'],
              ].map(([k, lbl]) => `<label class="row" style="font-size:0.78rem;"><input type="checkbox" data-layer="${k}" ${state.layers[k] ? 'checked' : ''} /> ${lbl}</label>`).join('')}
            </div>
          ` : ''}

          ${isWaking && state.cartographerMode ? `
            <div class="atlas-hud-group" style="border-left:3px solid var(--ochre);">
              <span style="font-size:0.78rem;"><strong>Cartographer:</strong> Drag pins to adjust · Click map for (x,y)</span>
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
                <input type="range" id="at-era" min="0" max="${atlas.eras.length - 1}" value="${state.eraIndex}" style="width:150px; min-height:auto;" />
                <span class="mono" id="at-era-year" style="font-size:0.84rem;"><strong>${era.year} ATG</strong></span>
                <span class="muted" id="at-era-desc" style="font-size:0.78rem; max-width:340px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(era.desc)}</span>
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
          <div style="border-top:1px solid var(--hairline); padding-top:0.85rem;" class="stack">
            <div class="row space-between">
              <span class="eyebrow">Gazetteer</span>
              <input id="at-search" placeholder="Search places..." value="${esc(state.search)}" style="width:165px; min-height:28px; font-size:0.82rem;" />
            </div>
            <div id="at-gazetteer-list" class="stack" style="gap:0.35rem;"></div>
          </div>
        </aside>
        <button class="sm atlas-drawer-toggle" id="btn-toggle-drawer">${state.drawerOpen ? 'Hide Folio →' : '← Open Folio'}</button>
      </div>
    `;

    bindToolbarEvents();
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
      tierLabel = 'Continental (Capitals)';
    } else if (z < 0.6) {
      el.classList.add('zoom-regional');
      tierLabel = 'Regional';
    } else {
      el.classList.add('zoom-local');
      tierLabel = 'Local (All Places)';
    }

    const readout = root.querySelector('#at-coord-readout');
    if (readout) {
      readout.textContent = `${tierLabel} · ${z.toFixed(2)}× ${state.lastClickCoord ? `· (${state.lastClickCoord.x}, ${state.lastClickCoord.y})` : ''}`;
    }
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
      // Focus cleanly on the active SouthWest + Great Range theater initially
      map.setView(toLatLng(360, 1050, H), 0.25);
    } else {
      baseOverlay = null;
      map.fitBounds(bounds);
    }

    layerGroups = {
      routes: L.layerGroup().addTo(map),
      regions: L.layerGroup().addTo(map),
      settlements: L.layerGroup().addTo(map),
      ruins: L.layerGroup().addTo(map),
      customPins: L.layerGroup().addTo(map),
      measure: L.layerGroup().addTo(map),
    };

    map.on('zoomend', updateZoomClasses);
    map.on('click', (e) => {
      const pt = fromLatLng(e.latlng, H);
      state.lastClickCoord = pt;
      updateZoomClasses();
      if (!isWaking) return;
      if (state.toolMode === 'measure') {
        state.routeWaypoints.push({ name: `(${pt.x}, ${pt.y})`, x: pt.x, y: pt.y });
        renderMeasureLayer();
        refreshRoutePanel();
      } else if (state.toolMode === 'pin') {
        state.pendingPin = { x: pt.x, y: pt.y, realm: 'waking' };
        renderPendingPinPanel();
      } else if (state.cartographerMode) {
        host.toast(`Map pixel: <code>x: ${pt.x}, y: ${pt.y}</code>`);
      }
    });

    rebuildMapLayers();
    updateZoomClasses();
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
        const isSel = state.selectedId === p.id;
        const icon = L.divIcon({
          className: 'hl-marker',
          html: `<div class="hl-pin-wrap ${isSel ? 'is-selected' : ''}"><div class="hl-glyph">${placeGlyphSvg('dream', false)}</div><div class="hl-ink-label dream">${esc(p.name)}</div></div>`,
          iconSize: [0, 0],
        });
        const m = L.marker(toLatLng(p.x, p.y, 800), { icon }).addTo(layerGroups.settlements);
        m.on('click', () => { state.selectedId = p.id; rebuildMapLayers(); refreshSidebar(); });
      }
      return;
    }

    const placeMap = Object.fromEntries(atlas.places.map((p) => [p.id, p]));

    // Roads, Passes & Sea Lanes (soft antique engraved hairlines)
    if (state.layers.routes) {
      for (const rt of atlas.routes) {
        const pts = rt.points.map((id) => placeMap[id]).filter(Boolean);
        if (pts.length < 2) continue;
        const activeInEra = pts.some((p) => era.year >= (p.founded || 0) && (!p.ruined || era.year < p.ruined));
        const lls = pts.map((p) => toLatLng(p.x, p.y));
        const color = rt.kind === 'sea' ? '#365a7a' : rt.kind === 'pass' ? '#8c6236' : '#6b3a24';
        const dashArray = rt.kind === 'sea' ? '5,6' : rt.kind === 'pass' ? '3,4' : 'none';
        L.polyline(lls, { color, weight: rt.kind === 'road' ? 1.6 : 1.35, dashArray, opacity: activeInEra ? 0.52 : 0.1 })
          .bindTooltip(rt.name, { sticky: true })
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

    // Settlements & Ancient Pristine Ruins (3-Tier Semantic Zoom + Woodcut SVG Glyphs)
    for (const p of atlas.places) {
      const isRuin = p.kind === 'ruin';
      if (isRuin && !state.layers.ruins) continue;
      if (!isRuin && !state.layers.settlements) continue;

      const existsYet = era.year >= (p.founded || 0);
      const isFallenRuin = Boolean(p.ruined && era.year >= p.ruined);
      const isSel = state.selectedId === p.id;
      const tier = getPlaceTier(p, era.year);
      const glyphKind = isRuin ? (isFallenRuin ? 'ruin' : 'capital') : p.kind;
      const lblClass = isRuin ? (isFallenRuin ? 'ruin ruin-fallen' : 'capital') : p.kind;
      const wrapClass = `hl-tier-${tier} ${isFallenRuin ? 'is-fallen' : ''} ${isSel ? 'is-selected' : ''}`;
      const wrapOpacity = !existsYet ? 'opacity:0.15;' : isFallenRuin ? '' : '';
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

      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        if (state.toolMode === 'measure') {
          state.routeWaypoints.push({ name: p.name, x: p.x, y: p.y });
          host.toast(`Added <strong>${esc(p.name)}</strong> to route.`, 'ok');
          renderMeasureLayer();
          refreshRoutePanel();
        } else {
          state.selectedId = p.id;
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

    // Custom Pins
    if (state.layers.customPins) {
      for (const pin of state.customPins) {
        const icon = L.divIcon({
          className: 'hl-marker',
          html: `<div class="hl-pin-wrap"><div class="hl-dot" style="background:${pin.color || '#367a46'};"></div><div class="hl-label">${esc(pin.name)}</div></div>`,
          iconSize: [0, 0],
        });
        L.marker(toLatLng(pin.x, pin.y), { icon }).addTo(layerGroups.customPins);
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
      <div class="row">
        <input id="inp-pin-name" placeholder="Pin label (e.g. Party Camp, Beast Lair)..." style="flex:1;" />
        <select id="inp-pin-color">
          <option value="#336642">Green (Party)</option>
          <option value="#8f2d1e">Crimson (Danger)</option>
          <option value="#5d4a8a">Violet (Mystery)</option>
          <option value="#9a7448">Ochre (Camp/Note)</option>
        </select>
        <button class="sm primary" id="btn-save-pin">Save Pin</button>
        <button class="sm" id="btn-cancel-pin">Cancel</button>
      </div>
    `;
    slot.querySelector('#btn-save-pin')?.addEventListener('click', () => {
      const name = slot.querySelector('#inp-pin-name')?.value.trim();
      const color = slot.querySelector('#inp-pin-color')?.value || '#367a46';
      if (!name) return;
      state.customPins.push({ id: `pin-${Date.now()}`, ...state.pendingPin, name, color });
      host.saveState(CUSTOM_PINS_KEY, state.customPins);
      state.pendingPin = null;
      state.toolMode = 'inspect';
      renderPendingPinPanel();
      rebuildMapLayers();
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
      return;
    }
    slot.style.display = 'block';
    const metrics = calcRouteMetrics();
    slot.innerHTML = `
      <div class="stack" style="gap:0.5rem;">
        <div class="row space-between">
          <strong>Beers / Vinos / Whiskeys Route &amp; Travel Calculator</strong>
          <div class="row">
            ${state.routeWaypoints.length ? `<button class="sm" id="btn-clear-route">Clear Route</button>` : ''}
            ${state.customPins.length ? `<button class="sm" id="btn-export-pins">Export Pins</button>` : ''}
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
            <div class="stat-box"><div class="lbl">Travel Days</div><div class="val" style="color:var(--itrax);">${metrics.days} d</div></div>
          </div>
          <div class="muted">${state.routeWaypoints.map((w) => esc(w.name)).join(' → ')} · ${esc(metrics.modeNote)}</div>
          ${metrics.waterWarning ? `<div class="alert danger"><strong>${esc(metrics.waterWarning)}</strong></div>` : ''}
        ` : '<div class="muted">Switch to <strong>Measure Route</strong> (or click <em>+ Add to Route</em>) to measure Beers, Vinos, Whiskeys &amp; travel days.</div>'}
      </div>
    `;
    slot.querySelector('#btn-clear-route')?.addEventListener('click', () => { state.routeWaypoints = []; renderMeasureLayer(); refreshRoutePanel(); });
    slot.querySelector('#btn-export-pins')?.addEventListener('click', () => { host.exportJson('hildarar_atlas_pins.json', state.customPins); host.toast('Exported custom pins.', 'ok'); });
    slot.querySelector('#rt-mode')?.addEventListener('change', (e) => { state.travelMode = e.target.value; refreshRoutePanel(); });
    slot.querySelector('#rt-terrain')?.addEventListener('change', (e) => { state.terrainMult = Number(e.target.value) || 1; refreshRoutePanel(); });
    slot.querySelector('#rt-hiking')?.addEventListener('change', (e) => { state.hikingBonus = e.target.checked; refreshRoutePanel(); });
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
        <div class="muted" style="color:#c9baa0;">${esc(place.imageCaption || '')} · Click anywhere or press Esc to close</div>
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

  function refreshSidebar() {
    const isWaking = state.realm === 'waking';
    const activeList = isWaking ? atlas.places : atlas.dreamPlaces;
    const selected = activeList.find((p) => p.id === state.selectedId) || activeList[0];

    const dossierSlot = root.querySelector('#at-dossier-slot');
    if (dossierSlot && selected) {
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
              ${isWaking ? `<button class="sm accent" id="btn-add-to-route">+ Add to Route</button>` : ''}
            </div>
          </div>

          ${selected.landing ? `<div class="alert"><strong>Onirism Landing:</strong> ${esc(selected.landing)}</div>` : ''}

          ${selected.explicit?.length ? `
            <div>
              <div class="eyebrow" style="color:var(--cinnabar); margin-bottom:0.35rem;">Explicit in the Tales</div>
              <ul style="margin:0; padding-left:1.1rem; font-family:var(--font-body); font-size:0.98rem; line-height:1.5; display:flex; flex-direction:column; gap:0.35rem;">
                ${selected.explicit.map((line) => `<li>${formatCanon(line)}</li>`).join('')}
              </ul>
            </div>
          ` : ''}

          ${selected.implicit?.length ? `
            <div class="inline-panel" style="border-left:2px solid var(--ochre);">
              <div class="eyebrow" style="margin-bottom:0.3rem;">Implicit in the Literature</div>
              <ul style="margin:0; padding-left:1.1rem; font-family:var(--font-body); font-style:italic; font-size:0.95rem; color:var(--ink-soft); line-height:1.48; display:flex; flex-direction:column; gap:0.28rem;">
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
              <ul style="margin:0; padding-left:1.1rem; font-size:0.82rem; color:var(--ink-muted); line-height:1.45;">
                ${selected.tales.map((t) => `<li>${esc(t)}</li>`).join('')}
              </ul>
            </div>
          ` : ''}
        </div>
      `;
      dossierSlot.querySelector('#btn-open-lightbox')?.addEventListener('click', () => openLightbox(selected));
      dossierSlot.querySelector('#btn-expand-plate')?.addEventListener('click', () => openLightbox(selected));
      dossierSlot.querySelector('#btn-add-to-route')?.addEventListener('click', () => {
        state.routeWaypoints.push({ name: selected.name, x: selected.x, y: selected.y });
        host.toast(`Added <strong>${esc(selected.name)}</strong> to route.`, 'ok');
        renderMeasureLayer();
        refreshRoutePanel();
      });
    }

    const gazEl = root.querySelector('#at-gazetteer-list');
    if (gazEl) {
      const filtered = state.search
        ? activeList.filter((p) => `${p.name} ${p.region || p.zone} ${(p.explicit || []).join(' ')} ${(p.implicit || []).join(' ')} ${(p.figures || []).join(' ')}`.toLowerCase().includes(state.search.toLowerCase()))
        : activeList;
      gazEl.innerHTML = filtered.map((p) => `
        <div class="row space-between" style="padding:0.42rem 0.58rem; border:1px solid ${selected?.id === p.id ? 'var(--gold)' : 'var(--slate-border)'}; background:${selected?.id === p.id ? 'rgba(200,170,110,0.16)' : 'rgba(21,33,47,0.65)'}; border-radius:2px; cursor:pointer; font-size:0.84rem;" data-gaz-id="${p.id}">
          <span><strong style="color:${selected?.id === p.id ? 'var(--gold-bright)' : 'var(--text-bone)'};">${esc(p.name)}</strong> <span class="muted" style="font-size:0.74rem;">${esc(p.region || p.zone)}</span></span>
          <span class="badge">${esc(p.kind || 'Dream')}</span>
        </div>
      `).join('');

      gazEl.querySelectorAll('[data-gaz-id]').forEach((el) => {
        el.addEventListener('click', () => {
          const p = activeList.find((x) => x.id === el.dataset.gazId);
          if (!p) return;
          state.selectedId = p.id;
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

    root.querySelector('#btn-toggle-layers')?.addEventListener('click', () => {
      state.showLayersMenu = !state.showLayersMenu;
      renderShell();
    });

    root.querySelector('#btn-toggle-drawer')?.addEventListener('click', () => {
      state.drawerOpen = !state.drawerOpen;
      root.querySelector('#atlas-stage')?.classList.toggle('drawer-closed', !state.drawerOpen);
      root.querySelector('#atlas-drawer')?.classList.toggle('collapsed', !state.drawerOpen);
      const btn = root.querySelector('#btn-toggle-drawer');
      if (btn) btn.textContent = state.drawerOpen ? 'Hide Folio →' : '← Open Folio';
      setTimeout(() => map?.invalidateSize(), 240);
    });

    root.querySelector('#at-tt-mode')?.addEventListener('change', (e) => { state.ttMode = e.target.checked; refreshSidebar(); });
    root.querySelector('#at-carto')?.addEventListener('change', (e) => {
      state.cartographerMode = e.target.checked;
      renderShell();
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

    root.querySelectorAll('[data-layer]').forEach((cb) => {
      cb.addEventListener('change', () => { state.layers[cb.dataset.layer] = cb.checked; rebuildMapLayers(); });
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

  renderShell();
  return () => {
    if (map) {
      map.remove();
      map = null;
    }
  };
}
