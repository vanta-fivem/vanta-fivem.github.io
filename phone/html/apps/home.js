// Maison: the homes the character owns, rents or has keys to, read by the
// server from the housing script (bridge/server/housing/). Each home:
// { id, label, coords = {x,y,z}, owned, price, rented }. A touch opens its
// sheet (apps/asset-sheet.js): the way there, its district, its value.

const HOME_TINT = '#8e6cf0';

function homeBadge(home) {
  if (home.rented) return ['warn', t('home.rented')];
  if (home.owned === false) return ['off', t('home.keys')];
  return ['ok', t('home.owned')];
}

function homeCoords(home) {
  const coords = home.coords && typeof home.coords === 'object' ? home.coords : null;
  return coords && Number.isFinite(Number(coords.x)) && Number.isFinite(Number(coords.y)) ? coords : null;
}

async function homeRoute(home, name) {
  const placed = await nuiPost('setWaypoint', { coords: homeCoords(home) });
  push(t('app.home'), t(placed && placed.near ? 'home.nearby' : 'home.routeSet', { name }));
}

async function openHome(home) {
  const [pill, badge] = homeBadge(home);
  const name = home.label || t('home.property');
  const coords = homeCoords(home);
  const price = Number(home.price || 0);

  const setSub = openAssetSheet({
    tint: HOME_TINT,
    title: name,
    glyph: 'home',
    chips: `<span class="status-pill ${pill}">${badge}</span>`,
    actions: [
      {
        icon: 'navigate', label: t('home.route'), sub: coords ? t('garage.searching') : t('home.noAddress'), disabled: !coords,
        run: () => homeRoute(home, name)
      },
      {
        icon: 'copy', label: t('home.copyAddress'), sub: name,
        run: (sub) => {
          assetCopy(name);
          sub(t('asset.copied'));
          setTimeout(() => sub(name), 1600);
        }
      }
    ],
    infos: [
      [t('home.status'), badge],
      [t('home.value'), price > 0 ? `${price.toLocaleString(dateLocale())} $` : '']
    ]
  });

  // The district, as the game names it, once the client has looked it up.
  const place = await assetPlace(coords);
  setSub(0, place ? (place.zone || place.street) : (coords ? t('garage.onMap') : t('home.noAddress')));
  if (place && place.zone) {
    const infos = setSub.sheet.querySelector('.asset-infos');
    if (infos) {
      infos.insertAdjacentHTML('beforeend', `<div><span>${t('home.district')}</span><strong>${escapeHtml(place.zone)}</strong></div>`);
    }
  }
}

function homeCard(home) {
  const [pill, badge] = homeBadge(home);
  const name = home.label || t('home.property');
  const price = Number(home.price || 0);
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'listing home-card';
  card.innerHTML = `
    <span class="listing__photo home-card__art"><svg class="i" viewBox="0 0 24 24"><use href="#icon-home"></use></svg></span>
    <span class="listing__body">
      <span class="listing__head">
        <strong>${escapeHtml(name)}</strong>
        <span class="status-pill ${pill}">${badge}</span>
      </span>
      <span class="home-card__meta">
        <span>${price > 0 ? t('home.priceValue', { amount: price.toLocaleString(dateLocale()) }) : ''}</span>
        <svg class="i asset__chevron" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-chevron-left"></use></svg>
      </span>
    </span>
  `;
  card.onclick = () => openHome(home);
  return card;
}

registerPhoneApp('home', {
  icon: 'home',
  async render(root) {
    root.innerHTML = `
      <div class="ios-app property-app">
        <div class="ios-large-title"><span>${t('app.home')}</span></div>
        <div id="propertyBody"></div>
      </div>
    `;

    const body = root.querySelector('#propertyBody');
    const res = await nuiRequest('properties:list');
    const homes = res.ok && Array.isArray(res.data) ? res.data : [];

    renderView(body, (view) => {
      if (!homes.length) {
        view.innerHTML = `
          <div class="ios-empty tall">
            <svg class="i empty-glyph" viewBox="0 0 24 24"><use href="#icon-home"></use></svg>
            <strong>${t('home.none')}</strong>
            <span>${t('home.noneHint')}</span>
          </div>
        `;
        return;
      }

      view.innerHTML = '<div class="listing-grid"></div>';
      const grid = view.querySelector('.listing-grid');
      homes.forEach(home => grid.appendChild(homeCard(home)));
    });
  }
});
