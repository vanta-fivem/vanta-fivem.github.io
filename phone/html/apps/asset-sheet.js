// The detail sheet of Garage and Maison: a big title with a round close
// button, a tinted band, tiles for what can be done (Actions), then the
// details as a list. It slides up over the
// whole app, header included, and leaves with the app (onAppTeardown).
//
// openAssetSheet({ tint, title, chips, glyph, actions, infos })
//   tint     '#rrggbb', the colour of the band and of the tiles' icons
//   chips    html under the title, escaped by the caller (plate, status)
//   actions  [{ icon, label, sub, disabled, run(setSub) }]
//   infos    [[label, value]]           empty values left out
// Returns setSub(index, text), to fill an action's second line later, with
// setSub.sheet the sheet itself.

function assetIcon(id) {
  return `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-${id}"></use></svg>`;
}

function assetRgba(hex, alpha) {
  const n = parseInt(String(hex || '#0a84ff').slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

// navigator.clipboard is not always there in the game's browser: the old
// hidden-textarea way when it is missing or refuses.
function assetCopy(text) {
  const legacy = () => {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(el);
    el.select();
    try { document.execCommand('copy'); } catch (err) { /* ignore */ }
    el.remove();
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(legacy);
  else legacy();
}

function closeAssetSheet() {
  document.querySelectorAll('.asset-sheet').forEach(sheet => {
    sheet.classList.add('is-leaving');
    setTimeout(() => sheet.remove(), 180);
  });
}

function openAssetSheet(spec) {
  document.querySelectorAll('.asset-sheet').forEach(el => el.remove());
  const actions = spec.actions || [];
  const infos = (spec.infos || []).filter(([, value]) => value !== undefined && value !== null && value !== '');
  const sheet = document.createElement('section');
  sheet.className = 'asset-sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', spec.title);
  sheet.style.setProperty('--asset-tint', spec.tint);
  sheet.style.setProperty('--asset-glow', assetRgba(spec.tint, .34));
  sheet.style.setProperty('--asset-soft', assetRgba(spec.tint, .18));
  sheet.innerHTML = `
    <div class="asset-sheet__scroll">
      <header class="asset-sheet__head">
        <div class="asset-sheet__name">
          <h2>${escapeHtml(spec.title)}</h2>
          <div class="asset-sheet__chips">${spec.chips || ''}</div>
        </div>
        <button class="asset-sheet__close" aria-label="${t('common.close')}">${assetIcon('close')}</button>
      </header>
      <div class="asset-sheet__hero">${assetIcon(spec.glyph)}</div>
      ${actions.length ? `
        <h3 class="asset-sheet__title">${t('asset.actions')}</h3>
        <div class="asset-tiles">${actions.map((action, index) => `
          <button class="asset-tile" data-action="${index}"${action.disabled ? ' disabled' : ''}>
            <span class="asset-tile__icon">${assetIcon(action.icon)}</span>
            <strong>${escapeHtml(action.label)}</strong>
            <small data-sub>${escapeHtml(action.sub || '')}</small>
          </button>`).join('')}
        </div>` : ''}
      ${infos.length ? `
        <h3 class="asset-sheet__title">${t('asset.details')}</h3>
        <div class="asset-infos">${infos.map(([label, value]) => `
          <div><span>${escapeHtml(label)}</span><strong>${escapeHtml(String(value))}</strong></div>`).join('')}
        </div>` : ''}
    </div>
  `;

  const setSub = (index, text) => {
    const sub = sheet.querySelector(`[data-action="${index}"] [data-sub]`);
    if (sub) sub.textContent = text || '';
  };
  sheet.querySelector('.asset-sheet__close').onclick = closeAssetSheet;
  sheet.querySelectorAll('[data-action]').forEach(tile => {
    const index = Number(tile.dataset.action);
    tile.onclick = async () => {
      if (tile.disabled) return;
      tile.disabled = true;
      try { await actions[index].run((text) => setSub(index, text)); } finally { tile.disabled = !!actions[index].disabled; }
    };
  });

  // Over the app's header too; under the home bar, which stays usable.
  const screen = document.getElementById('appScreen');
  screen.insertBefore(sheet, screen.querySelector('.app-home-indicator'));
  onAppTeardown(() => document.querySelectorAll('.asset-sheet').forEach(el => el.remove()));
  setSub.sheet = sheet;
  return setSub;
}

// Where a point is, as the game names it: "Strawberry Ave", else the district.
async function assetPlace(coords) {
  if (!coords) return null;
  const place = await nuiPost('streetName', { coords });
  return place && (place.street || place.zone) ? place : null;
}
