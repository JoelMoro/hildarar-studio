// Hildarar Studio v0.25 — Quiet Global Command Palette (Ctrl+K / ⌘K, Zero Emojis)

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function initCommandPalette(host, switchTab) {
  const index = [];

  const folios = [
    ['home', '◈', 'Home — The Cartographer’s Desk', 'Frontispiece and overview'],
    ['atlas', 'I', 'World & Dream Atlas', 'Map, 61 places, Dreamlands, travel'],
    ['sky', '✦', 'Cel de Hildarar', 'Night sky, 25 constellations, Sea Star, galaxies'],
    ['chronicle', 'II', 'Chronicle & Eras', 'Timeline, ATG/ATF, 12 months, sessions, tales'],
    ['names', 'III', 'Tongues & Name Forge', '8 tongues, 86 roots, phonology lab'],
    ['survivor', 'IV', 'Survivors & Dead Folk', 'Guided creator, sheets, .xlsx, dead folk'],
    ['gift', 'V', 'The Gift & TT Desk', 'Four Bodies, Dreams, Orbit, Corruption, 3d6, Fright'],
    ['naval', 'VI', 'Naval Combat V2', 'Ships, hex sea, ram, spur, volley, boarding'],
    ['equipment', 'VII', 'Armour, Bags & Mods', 'Armour DR, helmets, bag crafter, 144 items'],
    ['combat', 'VIII', 'Combat & Wounds', 'Hit locations, crits, defenses, maneuvers, tracker'],
    ['decks', 'IX', 'Sacred Decks & Fate', '50 cards, 5 editions, 6d6 circle, Circle of Five'],
    ['offline', '↓', 'Offline Editions (.html)', 'Standalone zero-dependency HTML downloads'],
  ];
  folios.forEach(([tab, icon, title, sub]) => {
    index.push({ kind: 'Folio', icon, title, sub, tab, payload: null, search: `${title} ${sub}`.toLowerCase() });
  });

  (host.data.atlasV1?.places || []).forEach((p) => {
    index.push({
      kind: 'Place',
      icon: '·',
      title: p.name,
      sub: `${p.region || 'Hildarar'} · ${p.type || 'Location'}`,
      tab: 'atlas',
      payload: { placeId: p.id, realm: 'world' },
      search: `${p.name} ${p.region || ''} ${p.type || ''}`.toLowerCase(),
    });
  });
  (host.data.atlasV1?.dreamPlaces || []).forEach((p) => {
    index.push({
      kind: 'Dreamland',
      icon: '☽',
      title: p.name,
      sub: 'Body of Dreams · Atlas',
      tab: 'atlas',
      payload: { placeId: p.id, realm: 'dreams' },
      search: `${p.name} dream`.toLowerCase(),
    });
  });
  (host.data.celHildarar?.defaultSky?.constellations || []).forEach((c) => {
    index.push({
      kind: 'Star',
      icon: '✦',
      title: c.name,
      sub: `House of ${c.god} · Cel de Hildarar`,
      tab: 'sky',
      payload: { god: c.god, warden: c.name },
      search: `${c.name} ${c.god} star constellation`.toLowerCase(),
    });
  });
  (host.data.sacredDecks?.gods || []).forEach((g) => {
    index.push({
      kind: 'God',
      icon: 'X',
      title: g.name,
      sub: `${g.season} · ${g.domain}`,
      tab: 'decks',
      payload: { god: g.name },
      search: `${g.name} ${g.domain} ${g.season} ${g.motto}`.toLowerCase(),
    });
    (g.wardens || []).forEach((w) => {
      index.push({
        kind: 'Card',
        icon: '♦',
        title: `${w.name} (${g.name})`,
        sub: `${w.story || ''} · ${w.dreamPlace || ''}`.replace(/^ · | · $/g, '') || `Warden of ${g.name}`,
        tab: 'decks',
        payload: { god: g.name, warden: w.name },
        search: `${w.name} ${g.name} ${w.story || ''} ${w.dreamPlace || ''}`.toLowerCase(),
      });
    });
  });
  (host.data.combatV1?.maneuvers || []).forEach((m) => {
    index.push({
      kind: 'Maneuver',
      icon: '›',
      title: m.name,
      sub: `${m.category} · Move: ${m.move}`,
      tab: 'combat',
      payload: null,
      search: `${m.name} ${m.category} ${m.effect}`.toLowerCase(),
    });
  });
  (host.data.giftRules?.anchors || []).forEach((a) => {
    index.push({
      kind: 'Gift',
      icon: '›',
      title: a.name,
      sub: `${a.knowledge} · ${a.fp} FP`,
      tab: 'gift',
      payload: null,
      search: `${a.name} ${a.knowledge} gift`.toLowerCase(),
    });
  });
  (host.data.shipsV2?.ships || []).forEach((s) => {
    index.push({
      kind: 'Ship',
      icon: '›',
      title: s.name,
      sub: `${s.drive} · Hull ${s.hull} · Speed ${s.speed}`,
      tab: 'naval',
      payload: null,
      search: `${s.name} ${s.drive} ship naval`.toLowerCase(),
    });
  });

  const overlay = document.createElement('div');
  overlay.className = 'cmd-backdrop';
  overlay.hidden = true;
  overlay.innerHTML = `
    <div class="cmd-modal" role="dialog" aria-modal="true" aria-label="Quick Search">
      <div class="cmd-input-row">
        <input type="text" id="cmd-input" placeholder="Type a city, constellation, card, maneuver, or Folio…" autocomplete="off" />
        <kbd>ESC</kbd>
      </div>
      <div class="cmd-results" id="cmd-results"></div>
      <div class="cmd-foot">
        <span><kbd>↑</kbd> <kbd>↓</kbd> move</span>
        <span><kbd>Enter</kbd> open</span>
        <span><kbd>Ctrl K</kbd> search</span>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  const input = overlay.querySelector('#cmd-input');
  const resultsEl = overlay.querySelector('#cmd-results');
  let filtered = [];
  let activeIdx = 0;

  function renderResults() {
    const q = input.value.trim().toLowerCase();
    if (!q) {
      filtered = index.filter((item) => item.kind === 'Folio');
    } else {
      const tokens = q.split(/\s+/);
      filtered = index.filter((item) => tokens.every((t) => item.search.includes(t))).slice(0, 12);
    }
    if (activeIdx >= filtered.length) activeIdx = 0;

    if (!filtered.length) {
      resultsEl.innerHTML = `<div class="cmd-empty">No matches for “${esc(input.value)}”.</div>`;
      return;
    }

    resultsEl.innerHTML = filtered.map((item, idx) => `
      <button type="button" class="cmd-row ${idx === activeIdx ? 'is-active' : ''}" data-cmd-idx="${idx}">
        <span class="cmd-row-ico">${item.icon}</span>
        <span class="cmd-row-main">
          <span class="cmd-row-title">${esc(item.title)}</span>
          <span class="cmd-row-sub">${esc(item.sub)}</span>
        </span>
        <span class="cmd-row-kind">${esc(item.kind)}</span>
      </button>
    `).join('');

    resultsEl.querySelectorAll('[data-cmd-idx]').forEach((b) => {
      b.addEventListener('click', () => choose(Number(b.dataset.cmdIdx)));
      b.addEventListener('mouseenter', () => { activeIdx = Number(b.dataset.cmdIdx); });
    });
  }

  function choose(idx) {
    const item = filtered[idx];
    if (!item) return;
    close();
    if (item.payload) host.navigate(item.tab, item.payload);
    else switchTab(item.tab);
  }

  function open() {
    overlay.hidden = false;
    input.value = '';
    activeIdx = 0;
    renderResults();
    setTimeout(() => input.focus(), 10);
  }

  function close() {
    overlay.hidden = true;
  }

  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  input.addEventListener('input', () => { activeIdx = 0; renderResults(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); activeIdx = Math.min(filtered.length - 1, activeIdx + 1); renderResults(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); activeIdx = Math.max(0, activeIdx - 1); renderResults(); }
    else if (e.key === 'Enter') { e.preventDefault(); choose(activeIdx); }
  });
  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (overlay.hidden) open();
      else close();
    }
  });
  window.addEventListener('hildarar:open-palette', open);
  return { open, close };
}
