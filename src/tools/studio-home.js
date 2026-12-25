// Hildarar Studio v0.25 — Quiet, Handcrafted Frontispiece (Zero Emojis, Zero Duplicate Nav, Visual-First)

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const WORLD_TILES = [
  {
    tab: 'atlas',
    roman: 'I',
    title: 'World & Dream Atlas',
    short: '61 places · Dreamlands · travel',
    bg: './assets/hildarar_map_wash.webp',
  },
  {
    tab: 'sky',
    roman: '✦',
    title: 'Cel de Hildarar',
    short: 'Night sky · 25 constellations · Sea Star',
    bg: './assets/sky_hildarar.webp',
  },
  {
    tab: 'chronicle',
    roman: 'II',
    title: 'Chronicle & Eras',
    short: '3,821 years · 9 sessions · calendar',
    bg: '',
  },
  {
    tab: 'names',
    roman: 'III',
    title: 'Tongues & Name Forge',
    short: '8 tongues · 86 roots · phonology',
    bg: '',
  },
];

const TABLE_TILES = [
  { tab: 'survivor', roman: 'IV', title: 'Survivors & Dead Folk', short: 'Guided creator · sheets · .xlsx' },
  { tab: 'gift', roman: 'V', title: 'The Gift & TT Desk', short: 'Four Bodies · 3d6 · Fright & Basket' },
  { tab: 'naval', roman: 'VI', title: 'Naval Combat V2', short: 'Hex sea · ram · boarding' },
  { tab: 'equipment', roman: 'VII', title: 'Armour, Bags & Mods', short: '31 armours · bags · 144 items' },
  { tab: 'combat', roman: 'VIII', title: 'Combat & Wounds', short: 'Hit locations · crits · tracker' },
  { tab: 'decks', roman: 'IX', title: 'Sacred Decks & Fate', short: '50 cards · 5 decks · 6d6 circle' },
];

export function mountStudioHome(root, host) {
  const lastTab = host.loadState('hildarar_last_folio_v1', null);
  const lastMeta = [...WORLD_TILES, ...TABLE_TILES].find((t) => t.tab === lastTab);

  root.innerHTML = `
    <div class="home-wrap">
      <!-- Quiet Atmospheric Frontispiece -->
      <section class="home-hero">
        <div class="home-hero-bg" style="background-image:url('./assets/hildarar_map_wash.webp');"></div>
        <div class="home-hero-scrim"></div>
        <div class="home-hero-inner">
          <div class="eyebrow">Hildarar · ${esc(host.data.meta?.releaseStage || 'Pre-Release')}</div>
          <h1 class="home-title">The Cartographer’s Desk</h1>
          <p class="home-sub">Atlas, starlight, chronicle, and table instruments — kept quietly in your browser.</p>

          <div class="home-hero-bar">
            <button type="button" class="home-search-trigger" id="home-open-palette">
              <span>Jump to any city, constellation, card, or rule…</span>
              <kbd>Ctrl K</kbd>
            </button>
            ${lastMeta ? `<button type="button" class="primary" data-go="${lastMeta.tab}">Continue · ${esc(lastMeta.title)}</button>` : ''}
          </div>
        </div>
      </section>

      <!-- Wing I: The World -->
      <section class="home-section">
        <div class="home-sec-head">
          <h2>The World</h2>
          <span class="muted">Maps, sky, eras &amp; tongues</span>
        </div>
        <div class="home-world-grid">
          ${WORLD_TILES.map((t) => `
            <button type="button" class="home-tile home-tile-visual" data-go="${t.tab}">
              ${t.bg ? `<div class="home-tile-bg" style="background-image:url('${t.bg}');"></div>` : '<div class="home-tile-bg home-tile-bg-grad"></div>'}
              <div class="home-tile-scrim"></div>
              <div class="home-tile-body">
                <span class="home-tile-roman">${t.roman}</span>
                <div class="home-tile-title">${esc(t.title)}</div>
                <div class="home-tile-short">${esc(t.short)}</div>
              </div>
            </button>
          `).join('')}
        </div>
      </section>

      <!-- Wing II: At the Table -->
      <section class="home-section">
        <div class="home-sec-head">
          <h2>At the Table</h2>
          <span class="muted">TRPG 1.0.0 · Gift v3.1 · Naval V2</span>
        </div>
        <div class="home-table-grid">
          ${TABLE_TILES.map((t) => `
            <button type="button" class="home-tile home-tile-compact" data-go="${t.tab}">
              <span class="home-tile-roman">Folio ${t.roman}</span>
              <div class="home-tile-title">${esc(t.title)}</div>
              <div class="home-tile-short">${esc(t.short)}</div>
            </button>
          `).join('')}
        </div>
      </section>

      <!-- Quiet Colophon -->
      <footer class="home-footer">
        <span class="muted">100% Local-First · Private browser storage</span>
        <button type="button" class="wb-ghost" data-go="offline">Download offline .html editions →</button>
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
