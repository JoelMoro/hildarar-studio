// Tool 9: Interactive World & Dream Atlas of Hildarar
// Authentic hand-drawn Hildarar base map + calibrated PPTX coordinates + Dream Map + Beers/Vinos/Whiskeys Route Planner

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const CUSTOM_PINS_KEY = 'hildarar_studio_atlas_pins_v1';

export function mountWorldAtlas(root, host) {
  const atlas = host.data.atlasV1 || { mapWidth: 1130, mapHeight: 1600, kmPerPixel: 2.5288, eras: [], places: [], regions: [], routes: [], dreamPlaces: [], dreamRoutes: [] };
  const mapImgSrc = host.data.mapImageDataUrl || './assets/hildarar_map.jpg';

  const state = {
    realm: 'waking', // 'waking' | 'dreams'
    // Default camera focused nicely on the active SouthWest + Great Range + East theater!
    vbX: 0,
    vbY: 960,
    vbW: 760,
    vbH: 640,
    layers: {
      settlements: true,
      ruins: true,
      routes: true,
      regions: true,
      tales: true,
      customPins: true,
    },
    ttMode: false,
    toolMode: 'inspect', // 'inspect' | 'measure' | 'pin'
    eraIndex: 3, // 3422 ATG High Campaign Era
    selectedId: 'palus',
    search: '',
    routeWaypoints: [], // [{ name, x, y }]
    travelMode: 'foot', // 'foot' | 'caravan' | 'riverboat' | 'galley' | 'merchant'
    terrainMult: 1.0,
    hikingBonus: false,
    encumbranceMult: 1.0,
    customPins: host.loadState(CUSTOM_PINS_KEY, []),
    pendingPin: null,
  };

  function savePins() {
    host.saveState(CUSTOM_PINS_KEY, state.customPins);
  }

  function setCamera(x, y, w, h) {
    state.vbX = x;
    state.vbY = y;
    state.vbW = w;
    state.vbH = h;
  }

  function zoomBy(factor) {
    const maxW = state.realm === 'waking' ? atlas.mapWidth : 1100;
    const minW = 220;
    const newW = Math.max(minW, Math.min(maxW, state.vbW * factor));
    const aspect = state.vbH / state.vbW;
    const newH = newW * aspect;
    const cx = state.vbX + state.vbW / 2;
    const cy = state.vbY + state.vbH / 2;
    state.vbW = newW;
    state.vbH = newH;
    state.vbX = cx - newW / 2;
    state.vbY = cy - newH / 2;
  }

  function focusPlace(p) {
    state.selectedId = p.id;
    const w = state.realm === 'waking' ? 420 : 620;
    const h = w * 0.78;
    setCamera(p.x - w / 2, p.y - h / 2, w, h);
  }

  function calcRouteMetrics() {
    let pxTotal = 0;
    for (let i = 1; i < state.routeWaypoints.length; i++) {
      const a = state.routeWaypoints[i - 1];
      const b = state.routeWaypoints[i];
      pxTotal += Math.hypot(b.x - a.x, b.y - a.y);
    }
    const beers = pxTotal * (atlas.kmPerPixel || 2.5288);
    const vinos = beers / 10;
    const whiskeys = beers / 100;

    // Speed in Beers/day (8 hrs/day travel)
    let beersPerDay = 40;
    let modeNote = '';
    if (state.travelMode === 'foot') {
      beersPerDay = 5 * 8 * state.encumbranceMult * state.terrainMult * (state.hikingBonus ? 1.2 : 1.0);
      modeNote = 'Basic Move 5, 8 hrs/day (TRPG 1.0.0).';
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
    const bells = (days * 8) * 4; // 4 bells = 1 hour
    const waterWarning = state.travelMode === 'galley' && days > 4 ? 'Exceeds War Galley 4-day fresh water endurance — must touch shore!' : '';
    return {
      beers: Math.round(beers),
      vinos: Number(vinos.toFixed(1)),
      whiskeys: Number(whiskeys.toFixed(2)),
      days: Number(days.toFixed(1)),
      bells: Math.round(bells),
      modeNote,
      waterWarning,
    };
  }

  function renderWakingSvg(era) {
    const placeMap = Object.fromEntries(atlas.places.map((p) => [p.id, p]));
    const parts = [];

    // Authentic hand-drawn map with warm parchment blend
    parts.push(`<rect x="0" y="0" width="${atlas.mapWidth}" height="${atlas.mapHeight}" fill="#f3ede0" />`);
    parts.push(`<image href="${mapImgSrc}" x="0" y="0" width="${atlas.mapWidth}" height="${atlas.mapHeight}" style="mix-blend-mode:multiply; opacity:0.94;" preserveAspectRatio="none" />`);

    // Layer: Roads, Passes & Sea Lanes
    if (state.layers.routes) {
      for (const rt of atlas.routes) {
        const coords = rt.points.map((id) => placeMap[id]).filter(Boolean);
        if (coords.length < 2) continue;
        const d = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
        const stroke = rt.kind === 'sea' ? '#4a78b0' : rt.kind === 'pass' ? '#b08458' : '#7a3f24';
        const dash = rt.kind === 'sea' ? '6,5' : rt.kind === 'pass' ? '4,3' : 'none';
        parts.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${rt.kind === 'road' ? 2.4 : 2}" stroke-dasharray="${dash}" stroke-opacity="0.72" stroke-linecap="round" stroke-linejoin="round" />`);
      }
    }

    // Layer: Regions, Seas & Mountains
    if (state.layers.regions) {
      for (const reg of atlas.regions) {
        const fill = reg.kind === 'water' ? '#2c537a' : reg.kind === 'mountain' ? '#4c3e32' : '#5e4c36';
        parts.push(`<text x="${reg.x}" y="${reg.y}" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="11.5" font-weight="700" fill="${fill}" opacity="0.82" pointer-events="none">${esc(reg.name)}</text>`);
      }
    }

    // Layer: Settlements & Ancient Pristine Ruins
    for (const p of atlas.places) {
      const isRuin = p.kind === 'ruin';
      const isLandmark = p.kind === 'landmark';
      if (isRuin && !state.layers.ruins) continue;
      if (!isRuin && !state.layers.settlements) continue;

      const existsYet = era.year >= (p.founded || 0);
      const isCurrentlyRuined = isRuin && p.ruined && era.year >= p.ruined;
      const opacity = existsYet ? 1 : 0.28;
      const isSel = state.selectedId === p.id;

      let marker = '';
      if (isRuin) {
        const col = isCurrentlyRuined ? '#b83d28' : '#b08458';
        marker = `<polygon points="${p.x},${p.y - 7} ${p.x + 7},${p.y} ${p.x},${p.y + 7} ${p.x - 7},${p.y}" fill="${col}" stroke="${isSel ? '#1f1b17' : '#fff'}" stroke-width="${isSel ? 2.6 : 1.3}" />`;
      } else if (p.kind === 'capital') {
        marker = `<circle cx="${p.x}" cy="${p.y}" r="6.8" fill="#b83d28" stroke="${isSel ? '#1f1b17' : '#fcf9f2'}" stroke-width="${isSel ? 2.8 : 1.5}" /><circle cx="${p.x}" cy="${p.y}" r="2.5" fill="#f7e3b5" />`;
      } else if (isLandmark) {
        marker = `<polygon points="${p.x},${p.y - 6} ${p.x + 6},${p.y + 5} ${p.x - 6},${p.y + 5}" fill="#7458b0" stroke="${isSel ? '#1f1b17' : '#fff'}" stroke-width="${isSel ? 2.4 : 1.2}" />`;
      } else {
        marker = `<circle cx="${p.x}" cy="${p.y}" r="4.8" fill="#1f1b17" stroke="${isSel ? '#b08458' : '#fcf9f2'}" stroke-width="${isSel ? 2.6 : 1.3}" />`;
      }

      const talePip = state.layers.tales && p.tales?.length ? `<circle cx="${p.x + 7}" cy="${p.y - 6}" r="2.8" fill="#d9a13b" stroke="#1f1b17" stroke-width="0.7" />` : '';

      parts.push(`
        <g data-place-id="${p.id}" style="cursor:pointer;" opacity="${opacity}">
          ${isSel ? `<circle cx="${p.x}" cy="${p.y}" r="12" fill="none" stroke="#b83d28" stroke-width="1.8" stroke-dasharray="3,2" />` : ''}
          ${marker}
          ${talePip}
          <text x="${p.x}" y="${p.y - 10}" text-anchor="middle" font-family="Georgia, serif" font-size="${p.kind === 'capital' || isRuin ? '10.5' : '9.2'}" font-weight="700" fill="${isRuin ? '#8c2313' : '#1c1814'}" stroke="#f7f2e6" stroke-width="2.6" paint-order="stroke">${esc(p.name)}</text>
        </g>
      `);
    }

    // Custom User / TT Pins
    if (state.layers.customPins) {
      for (const pin of state.customPins) {
        if (pin.realm !== 'waking') continue;
        parts.push(`
          <g data-pin-id="${pin.id}" style="cursor:pointer;">
            <circle cx="${pin.x}" cy="${pin.y}" r="6" fill="${pin.color || '#367a46'}" stroke="#fff" stroke-width="1.5" />
            <text x="${pin.x}" y="${pin.y + 15}" text-anchor="middle" font-size="9" font-weight="700" fill="#1c1814" stroke="#fff" stroke-width="2.4" paint-order="stroke">${esc(pin.name)}</text>
          </g>
        `);
      }
    }

    // Active Measure Route Line
    if (state.routeWaypoints.length) {
      if (state.routeWaypoints.length > 1) {
        const d = state.routeWaypoints.map((w, i) => `${i === 0 ? 'M' : 'L'} ${w.x} ${w.y}`).join(' ');
        parts.push(`<path d="${d}" fill="none" stroke="#1c1814" stroke-width="3" stroke-dasharray="6,4" />`);
      }
      state.routeWaypoints.forEach((w, idx) => {
        parts.push(`<circle cx="${w.x}" cy="${w.y}" r="5.5" fill="#d9a13b" stroke="#1c1814" stroke-width="1.8" /><text x="${w.x}" y="${w.y + 3}" text-anchor="middle" font-size="7.5" font-weight="700" fill="#1c1814">${idx + 1}</text>`);
      });
    }

    return parts.join('');
  }

  function renderDreamSvg() {
    const dMap = Object.fromEntries(atlas.dreamPlaces.map((p) => [p.id, p]));
    const parts = [];
    parts.push(`<defs><radialGradient id="dreamBg" cx="50%" cy="45%" r="65%"><stop offset="0%" stop-color="#221b38"/><stop offset="100%" stop-color="#0f0c1a"/></radialGradient></defs>`);
    parts.push(`<rect x="0" y="0" width="1100" height="800" fill="url(#dreamBg)" />`);

    // Subtle dream rings & stars
    parts.push(`<circle cx="550" cy="400" r="320" fill="none" stroke="#8a6cc8" stroke-opacity="0.18" stroke-dasharray="6,6" />`);
    parts.push(`<circle cx="550" cy="400" r="190" fill="none" stroke="#d4af37" stroke-opacity="0.14" stroke-dasharray="3,5" />`);

    for (const pathIds of atlas.dreamRoutes) {
      const pts = pathIds.map((id) => dMap[id]).filter(Boolean);
      const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
      parts.push(`<path d="${d}" fill="none" stroke="#8a6cc8" stroke-width="2" stroke-dasharray="5,5" stroke-opacity="0.55" />`);
    }

    for (const p of atlas.dreamPlaces) {
      const isSel = state.selectedId === p.id;
      parts.push(`
        <g data-dream-id="${p.id}" style="cursor:pointer;">
          ${isSel ? `<circle cx="${p.x}" cy="${p.y}" r="14" fill="none" stroke="#f0d58c" stroke-width="1.8" stroke-dasharray="3,2" />` : ''}
          <circle cx="${p.x}" cy="${p.y}" r="6.5" fill="#d4af37" stroke="${isSel ? '#fff' : '#221b38'}" stroke-width="2" />
          <text x="${p.x}" y="${p.y - 12}" text-anchor="middle" font-family="Georgia, serif" font-size="11.5" font-weight="700" fill="#f4efe2">${esc(p.name)}</text>
          <text x="${p.x}" y="${p.y + 18}" text-anchor="middle" font-size="8.5" fill="#b7a6db">${esc(p.zone)}</text>
        </g>
      `);
    }
    return parts.join('');
  }

  function render() {
    const era = atlas.eras[state.eraIndex] || atlas.eras[3];
    const isWaking = state.realm === 'waking';
    const activeList = isWaking ? atlas.places : atlas.dreamPlaces;
    const selected = activeList.find((p) => p.id === state.selectedId) || activeList[0];
    const metrics = calcRouteMetrics();
    const filteredList = state.search
      ? activeList.filter((p) => `${p.name} ${p.region || p.zone} ${p.goods || ''} ${p.summary}`.toLowerCase().includes(state.search.toLowerCase()))
      : activeList;

    const zoomLabel = isWaking ? `${(atlas.mapWidth / state.vbW).toFixed(1)}×` : `${(1100 / state.vbW).toFixed(1)}×`;

    root.innerHTML = `
      <div class="stack">
        <!-- ATLAS CONTROL BAR -->
        <div class="card card-hakkak stack">
          <div class="row space-between">
            <div class="row">
              <button class="${isWaking ? 'primary' : ''}" data-realm="waking">Waking World (Hildarar)</button>
              <button class="${!isWaking ? 'primary' : ''}" data-realm="dreams">Body of Dreams (Dream Map)</button>
              <span class="badge">${isWaking ? era.label : 'Onirism 1–4 · Dreamlands'}</span>
            </div>
            <div class="row">
              <button class="sm ${state.toolMode === 'inspect' ? 'primary' : ''}" data-mode="inspect">Inspect / Pan</button>
              ${isWaking ? `<button class="sm ${state.toolMode === 'measure' ? 'accent' : ''}" data-mode="measure">Measure Route (${state.routeWaypoints.length})</button>` : ''}
              ${isWaking ? `<button class="sm ${state.toolMode === 'pin' ? 'accent' : ''}" data-mode="pin">+ Drop Pin</button>` : ''}
              <label class="row" style="font-size:0.8rem; margin-left:0.35rem;">
                <input type="checkbox" id="at-tt-mode" ${state.ttMode ? 'checked' : ''} /> TT Secrets
              </label>
            </div>
          </div>

          ${isWaking ? `
            <div class="row space-between" style="border-top:1px solid var(--border); padding-top:0.55rem;">
              <div class="row">
                <strong style="font-size:0.78rem;">Layers:</strong>
                ${[
                  ['settlements', 'Cities'],
                  ['ruins', 'Pristine Ruins'],
                  ['routes', 'Roads & Sea Lanes'],
                  ['regions', 'Regions & Seas'],
                  ['tales', 'Canon Tales'],
                  ['customPins', 'Custom Pins'],
                ].map(([k, lbl]) => `<label class="row" style="font-size:0.78rem;"><input type="checkbox" data-layer="${k}" ${state.layers[k] ? 'checked' : ''} /> ${lbl}</label>`).join('')}
              </div>
              <div class="row">
                <button class="sm" data-cam="sw">SouthWest</button>
                <button class="sm" data-cam="range">Great Range</button>
                <button class="sm" data-cam="east">East</button>
                <button class="sm" data-cam="north">North</button>
                <button class="sm" data-cam="full">Full Map</button>
                <button class="sm" id="btn-zoom-in">+</button>
                <span class="badge">${zoomLabel}</span>
                <button class="sm" id="btn-zoom-out">−</button>
              </div>
            </div>

            <div class="row space-between" style="background:var(--bg-inset); padding:0.45rem 0.65rem; border-radius:4px;">
              <label class="row" style="font-size:0.82rem; flex:1;">
                <strong>Era Slider:</strong>
                <input type="range" id="at-era" min="0" max="${atlas.eras.length - 1}" value="${state.eraIndex}" style="width:180px; min-height:auto;" />
                <span class="mono"><strong>${era.year} ATG</strong></span>
              </label>
              <span class="muted" style="font-size:0.8rem;">${esc(era.desc)}</span>
            </div>
          ` : ''}
        </div>

        <!-- MAIN MAP + GAZETTEER SIDEBAR -->
        <div style="display:grid; grid-template-columns: minmax(0, 1.55fr) minmax(300px, 0.85fr); gap:1rem; align-items:start;">
          <!-- MAP VIEWPORT -->
          <div class="card stack" style="padding:0.65rem;">
            <svg id="atlas-svg" viewBox="${state.vbX} ${state.vbY} ${state.vbW} ${state.vbH}" style="width:100%; height:580px; border:1px solid var(--border-strong); border-radius:4px; background:${isWaking ? '#f3ede0' : '#0f0c1a'}; cursor:${state.toolMode === 'inspect' ? 'grab' : 'crosshair'}; user-select:none;">
              ${isWaking ? renderWakingSvg(era) : renderDreamSvg()}
            </svg>
            <div class="row space-between" style="font-size:0.78rem;">
              <span class="muted">${isWaking ? 'Drag to pan · Scroll to zoom · Scale: 1 cm = 150 km (1.5 Whiskeys)' : 'Body of Dreams — Onirism 1–4 navigation chart (DREAM MAP.pptx)'}</span>
              <span class="muted">Mode: <strong>${state.toolMode.toUpperCase()}</strong></span>
            </div>

            ${state.pendingPin ? `
              <div class="inline-panel row">
                <input id="inp-pin-name" placeholder="Pin label (e.g. Party Camp, Beast Lair)..." style="flex:1;" />
                <select id="inp-pin-color">
                  <option value="#367a46">Green (Party)</option>
                  <option value="#b83d28">Crimson (Danger)</option>
                  <option value="#7458b0">Violet (Mystery)</option>
                  <option value="#b08458">Ochre (Camp/Note)</option>
                </select>
                <button class="sm primary" id="btn-save-pin">Save Pin</button>
                <button class="sm" id="btn-cancel-pin">Cancel</button>
              </div>
            ` : ''}

            <!-- ROUTE & TRAVEL PLANNER -->
            ${isWaking ? `
              <div class="inline-panel stack">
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
                ` : '<div class="muted">Switch to <strong>Measure Route</strong> (or click <em>+ Add to Route</em> on any city) to calculate Beers, Vinos, Whiskeys &amp; travel days.</div>'}
              </div>
            ` : ''}
          </div>

          <!-- RIGHT SIDEBAR: SELECTED DOSSIER + GAZETTEER SEARCH -->
          <div class="stack">
            ${selected ? `
              <div class="card ${isWaking ? 'card-itrax' : 'card-drorn'} stack">
                <div class="card-header">
                  <div>
                    <h2>${esc(selected.name)}</h2>
                    <div class="muted">${esc(selected.region || selected.zone)} ${selected.kind ? `· ${esc(selected.kind.toUpperCase())}` : ''}</div>
                  </div>
                  ${isWaking ? `<button class="sm accent" id="btn-add-to-route">+ Add to Route</button>` : ''}
                </div>
                <p style="margin:0; font-size:0.9rem;">${esc(selected.summary)}</p>
                ${selected.goods ? `<div style="font-size:0.84rem;"><strong>Trade Goods:</strong> <span class="muted">${esc(selected.goods)}</span></div>` : ''}
                ${selected.landing ? `<div class="alert"><strong>Onirism Landing:</strong> ${esc(selected.landing)}</div>` : ''}
                ${selected.tales?.length ? `
                  <div>
                    <strong style="font-size:0.8rem; text-transform:uppercase; color:var(--ink-muted);">Canonical Tales &amp; Sessions</strong>
                    <ul style="margin:0.3rem 0 0 1.1rem; padding:0; font-size:0.84rem;">
                      ${selected.tales.map((t) => `<li>${esc(t)}</li>`).join('')}
                    </ul>
                  </div>
                ` : ''}
                ${state.ttMode && selected.ttSecret ? `<div class="alert danger"><strong>TT Secret:</strong> ${esc(selected.ttSecret)}</div>` : ''}
              </div>
            ` : ''}

            <div class="card card-rakmond stack">
              <div class="card-header">
                <h3>Gazetteer (${filteredList.length})</h3>
                <input id="at-search" placeholder="Search city, ruin, good..." value="${esc(state.search)}" style="width:170px; min-height:28px;" />
              </div>
              <div style="max-height:310px; overflow-y:auto;" class="stack">
                ${filteredList.map((p) => `
                  <div class="row space-between" style="padding:0.38rem 0.5rem; border:1px solid ${selected?.id === p.id ? 'var(--itrax)' : 'var(--border)'}; background:${selected?.id === p.id ? 'var(--bg-inset)' : 'transparent'}; border-radius:4px; cursor:pointer; font-size:0.84rem;" data-gaz-id="${p.id}">
                    <span><strong>${esc(p.name)}</strong> <span class="muted" style="font-size:0.75rem;">${esc(p.region || p.zone)}</span></span>
                    <span class="badge">${esc(p.kind || 'Dream')}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    bindEvents(activeList, selected);
  }

  function bindEvents(activeList, selected) {
    root.querySelectorAll('[data-realm]').forEach((b) => {
      b.addEventListener('click', () => {
        state.realm = b.dataset.realm;
        if (state.realm === 'dreams') {
          setCamera(0, 0, 1100, 800);
          state.selectedId = atlas.dreamPlaces[0]?.id;
          state.toolMode = 'inspect';
        } else {
          setCamera(0, 960, 760, 640);
          state.selectedId = 'palus';
        }
        render();
      });
    });

    root.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => { state.toolMode = b.dataset.mode; state.pendingPin = null; render(); });
    });

    root.querySelector('#at-tt-mode')?.addEventListener('change', (e) => { state.ttMode = e.target.checked; render(); });
    root.querySelectorAll('[data-layer]').forEach((cb) => {
      cb.addEventListener('change', () => { state.layers[cb.dataset.layer] = cb.checked; render(); });
    });

    root.querySelector('#at-era')?.addEventListener('input', (e) => { state.eraIndex = Number(e.target.value); render(); });
    root.querySelector('#at-search')?.addEventListener('input', (e) => { state.search = e.target.value; render(); });

    const cams = {
      sw: [0, 1120, 480, 480],
      range: [330, 1020, 420, 420],
      east: [500, 1040, 630, 560],
      north: [200, 260, 720, 650],
      full: [0, 0, 1130, 1600],
    };
    root.querySelectorAll('[data-cam]').forEach((b) => {
      b.addEventListener('click', () => { const c = cams[b.dataset.cam]; if (c) setCamera(...c); render(); });
    });
    root.querySelector('#btn-zoom-in')?.addEventListener('click', () => { zoomBy(0.75); render(); });
    root.querySelector('#btn-zoom-out')?.addEventListener('click', () => { zoomBy(1.33); render(); });

    root.querySelectorAll('[data-place-id],[data-dream-id]').forEach((g) => {
      g.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = g.dataset.placeId || g.dataset.dreamId;
        const p = activeList.find((x) => x.id === id);
        if (!p) return;
        if (state.toolMode === 'measure' && state.realm === 'waking') {
          state.routeWaypoints.push({ name: p.name, x: p.x, y: p.y });
          host.toast(`Added ${esc(p.name)} to route.`, 'ok');
        } else {
          state.selectedId = p.id;
        }
        render();
      });
    });

    root.querySelectorAll('[data-gaz-id]').forEach((el) => {
      el.addEventListener('click', () => {
        const p = activeList.find((x) => x.id === el.dataset.gazId);
        if (p) { focusPlace(p); render(); }
      });
    });

    root.querySelector('#btn-add-to-route')?.addEventListener('click', () => {
      if (!selected) return;
      state.routeWaypoints.push({ name: selected.name, x: selected.x, y: selected.y });
      host.toast(`Added ${esc(selected.name)} to route.`, 'ok');
      render();
    });
    root.querySelector('#btn-clear-route')?.addEventListener('click', () => { state.routeWaypoints = []; render(); });
    root.querySelector('#btn-export-pins')?.addEventListener('click', () => {
      host.exportJson('hildarar_atlas_pins.json', state.customPins);
      host.toast('Exported custom Atlas pins.', 'ok');
    });

    root.querySelector('#rt-mode')?.addEventListener('change', (e) => { state.travelMode = e.target.value; render(); });
    root.querySelector('#rt-terrain')?.addEventListener('change', (e) => { state.terrainMult = Number(e.target.value) || 1; render(); });
    root.querySelector('#rt-hiking')?.addEventListener('change', (e) => { state.hikingBonus = e.target.checked; render(); });

    // SVG Pan, Wheel Zoom & Click-to-Measure/Pin
    const svg = root.querySelector('#atlas-svg');
    if (svg) {
      let dragging = false;
      let startClient = null;
      let startVb = null;

      function clientToSvg(clientX, clientY) {
        const rect = svg.getBoundingClientRect();
        return {
          x: state.vbX + ((clientX - rect.left) / rect.width) * state.vbW,
          y: state.vbY + ((clientY - rect.top) / rect.height) * state.vbH,
        };
      }

      svg.addEventListener('wheel', (e) => {
        e.preventDefault();
        zoomBy(e.deltaY > 0 ? 1.18 : 0.85);
        render();
      }, { passive: false });

      svg.addEventListener('mousedown', (e) => {
        if (state.toolMode !== 'inspect') return;
        dragging = true;
        startClient = { x: e.clientX, y: e.clientY };
        startVb = { x: state.vbX, y: state.vbY };
        svg.style.cursor = 'grabbing';
      });

      window.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        const rect = svg.getBoundingClientRect();
        const dx = ((e.clientX - startClient.x) / rect.width) * state.vbW;
        const dy = ((e.clientY - startClient.y) / rect.height) * state.vbH;
        state.vbX = startVb.x - dx;
        state.vbY = startVb.y - dy;
        svg.setAttribute('viewBox', `${state.vbX} ${state.vbY} ${state.vbW} ${state.vbH}`);
      });

      window.addEventListener('mouseup', () => {
        if (dragging) {
          dragging = false;
          svg.style.cursor = 'grab';
        }
      });

      svg.addEventListener('click', (e) => {
        if (state.realm !== 'waking') return;
        const pt = clientToSvg(e.clientX, e.clientY);
        if (state.toolMode === 'measure') {
          state.routeWaypoints.push({ name: `Point (${Math.round(pt.x)},${Math.round(pt.y)})`, x: Math.round(pt.x), y: Math.round(pt.y) });
          render();
        } else if (state.toolMode === 'pin') {
          state.pendingPin = { x: Math.round(pt.x), y: Math.round(pt.y), realm: 'waking' };
          render();
        }
      });
    }

    root.querySelector('#btn-save-pin')?.addEventListener('click', () => {
      const name = root.querySelector('#inp-pin-name')?.value.trim();
      const color = root.querySelector('#inp-pin-color')?.value || '#367a46';
      if (!name || !state.pendingPin) return;
      state.customPins.push({ id: `pin-${Date.now()}`, ...state.pendingPin, name, color });
      savePins();
      state.pendingPin = null;
      state.toolMode = 'inspect';
      host.toast(`Saved pin "${esc(name)}" on map.`, 'ok');
      render();
    });
    root.querySelector('#btn-cancel-pin')?.addEventListener('click', () => { state.pendingPin = null; render(); });
  }

  render();
  return () => {};
}
