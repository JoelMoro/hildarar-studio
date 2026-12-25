// Hildarar Studio v0.24 — Illustrated Visual Frontispiece ("The Desk")
// Solves "wall-of-text" onboarding: clean visual artwork cards, 5-word subtitles, instant Ctrl+K search & guided quick-starts.

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const WORLD_TILES = [
  {
    tab: 'atlas',
    icon: '🗺',
    roman: 'I',
    title: 'World & Dream Atlas',
    short: '61 canon places · Dreamlands · Travel',
    bg: './assets/hildarar_map_wash.webp',
    accent: '#c8aa6e',
  },
  {
    tab: 'sky',
    icon: '✦',
    roman: '✦',
    title: 'Cel de Hildarar',
    short: 'WebGL sky · 25 constellations · Sea Star',
    bg: './assets/sky_hildarar.webp',
    accent: '#8ecae6',
  },
  {
    tab: 'chronicle',
    icon: '⏳',
    roman: 'II',
    title: 'Chronicle & Eras',
    short: '0–3821 ATG · 9 sessions · 12-month wheel',
    bg: '',
    accent: '#d4ac63',
  },
  {
    tab: 'names',
    icon: '⚒',
    roman: 'III',
    title: 'Tongues & Name Forge',
    short: '8 tongues · 86 roots · Phonology lab',
    bg: '',
    accent: '#4fd1e3',
  },
];

const TABLE_TILES = [
  { tab: 'survivor', icon: '👤', roman: 'IV', title: 'Survivors & Dead Folk', short: '6-step creator · .xlsx · Fallen ledger', color: '#43a36d' },
  { tab: 'gift', icon: '🔥', roman: 'V', title: 'The Gift & TT Desk', short: 'Four Bodies · 3d6 · Fright & Basket', color: '#39a0c4' },
  { tab: 'naval', icon: '⛵', roman: 'VI', title: 'Naval Combat V2', short: '75-sd hex sea · Ram · Boarding', color: '#5E8EC8' },
  { tab: 'equipment', icon: '🛡', roman: 'VII', title: 'Armour, Bags & Mods', short: '31 armours · Bag crafter · 144 items', color: '#c8aa6e' },
  { tab: 'combat', icon: '⚔', roman: 'VIII', title: 'Combat & Wounds', short: 'Hit SVG · Crits · Turn tracker', color: '#c94b36' },
  { tab: 'decks', icon: '🃏', roman: 'IX', title: 'Sacred Decks & Fate', short: '50 cards · 5 editions · 6d6 circle', color: '#9b7ee0' },
];

export function mountStudioHome(root, host) {
  const survivors = typeof host.loadSurvivors === 'function' ? host.loadSurvivors() : [];
  const lastTab = host.loadState('hildarar_last_folio_v1', null);
  const lastMeta = [...WORLD_TILES, ...TABLE_TILES].find((t) => t.tab === lastTab);

  root.innerHTML = `
    <div class="home-wrap">
      <!-- Illustrated Hero Frontispiece -->
      <section class="home-hero">
        <div class="home-hero-bg" style="background-image:url('./assets/hildarar_map_wash.webp');"></div>
        <div class="home-hero-scrim"></div>
        <div class="home-hero-inner">
          <div class="eyebrow">Hildarar Studio · ${esc(host.data.meta?.releaseStage || 'Pre-Release')}</div>
          <h1 class="home-title">The Cartographer’s Desk</h1>
          <p class="home-sub">Explore the World · Gaze at the Stars · Run the Table</p>

          <div class="home-search-bar">
            <button type="button" class="home-search-trigger" id="home-open-palette">
              <span class="home-search-ico">⌕</span>
              <span>Search places, constellations, maneuvers, gear, cards…</span>
              <kbd>Ctrl K</kbd>
            </button>
          </div>

          <div class="home-quick-row">
            ${lastMeta ? `<button type="button" class="primary" data-go="${lastMeta.tab}">Continue: ${lastMeta.icon} ${esc(lastMeta.title)}</button>` : ''}
            <button type="button" class="accent" data-go="atlas">🗺 Open World Atlas</button>
            <button type="button" data-go="sky">✦ Open Cel de Hildarar</button>
            <button type="button" data-go="survivor">👤 Build a Survivor (${survivors.length})</button>
          </div>
        </div>
      </section>

      <!-- Wing 1: The World -->
      <section class="home-section">
        <div class="home-sec-head">
          <div>
            <div class="eyebrow">Wing I</div>
            <h2>Explore the World</h2>
          </div>
          <span class="muted">Maps, sky, history &amp; living languages</span>
        </div>
        <div class="home-world-grid">
          ${WORLD_TILES.map((t) => `
            <button type="button" class="home-tile home-tile-visual" data-go="${t.tab}" style="--tile-acc:${t.accent};">
              ${t.bg ? `<div class="home-tile-bg" style="background-image:url('${t.bg}');"></div>` : '<div class="home-tile-bg home-tile-bg-grad"></div>'}
              <div class="home-tile-scrim"></div>
              <div class="home-tile-body">
                <div class="home-tile-top">
                  <span class="home-tile-icon">${t.icon}</span>
                  <span class="home-tile-roman">${t.roman}</span>
                </div>
                <div class="home-tile-title">${esc(t.title)}</div>
                <div class="home-tile-short">${esc(t.short)}</div>
              </div>
            </button>
          `).join('')}
        </div>
      </section>

      <!-- Wing 2: At the Table -->
      <section class="home-section">
        <div class="home-sec-head">
          <div>
            <div class="eyebrow">Wing II</div>
            <h2>At the Table</h2>
          </div>
          <span class="muted">TRPG 1.0.0 · Gift v3.1 · Naval V2 · Sacred Decks</span>
        </div>
        <div class="home-table-grid">
          ${TABLE_TILES.map((t) => `
            <button type="button" class="home-tile home-tile-compact" data-go="${t.tab}" style="--tile-acc:${t.color};">
              <div class="home-tile-top">
                <span class="home-tile-icon">${t.icon}</span>
                <span class="home-tile-roman">Folio ${t.roman}</span>
              </div>
              <div class="home-tile-title">${esc(t.title)}</div>
              <div class="home-tile-short">${esc(t.short)}</div>
            </button>
          `).join('')}
        </div>
      </section>

      <!-- Quiet Utility Footer -->
      <footer class="home-footer">
        <span class="muted">100% Local-First · Zero Backend · All edits stay private in your browser</span>
        <button type="button" class="sm" data-go="offline">⬇ Offline Editions (.html)</button>
      </footer>
    </div>
  `;

  root.querySelectorAll('[data-go]').forEach((b) => {
    b.addEventListener('click', () => host.navigate(b.dataset.go));
  });
  root.querySelector('#home-open-palette')?.addEventListener('click', () => {
    window.dispatchEvent(new CustomEvent('hildarar:open-palette'));
  });

  return () => {};
}
