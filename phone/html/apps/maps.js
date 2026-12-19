// Maps: the GTA V map (main/17-gta-map.js) with the player on it, live; the
// places this SIM keeps (server/requests/15-maps.lua) and the server's own
// (Config.POIs). Touching a place, or a spot on the map, offers the route:
// the game's purple waypoint, as set from the pause menu.
registerIcons('<symbol id="icon-map-layers" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" d="m12 3.6 8.4 4.6L12 12.8 3.6 8.2Zm-8.4 8.6 8.4 4.6 8.4-4.6M3.6 16l8.4 4.6 8.4-4.6"/></symbol>');
registerIcons('<symbol id="icon-map-streets" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" d="M12 2.5v2M12 10v2M12 17v4.5M6.5 4.5h11.7l2.3 2.75L18.2 10H6.5zM17.5 12H5.8l-2.3 2.5L5.8 17h11.7z"/></symbol>');

registerPhoneApp('maps', {
  icon: 'map',
  async render(root) {
    let saved = [];
    let pois = [];
    let me = null;            // the last position: { x, y, heading, zone }
    let picked = null;        // { kind: 'saved' | 'poi' | 'spot' | 'shared', name, x, y, id }
    let naming = false;
    const intent = PhoneIntents.mapPoint;
    PhoneIntents.mapPoint = null;
    // The map keeps the player in view until dragged - not when it opened on a
    // place sent by text, which is what is to be seen.
    let follow = !intent;

    root.innerHTML = `
      <div class="ios-app maps-app">
        <div class="map-view">
          <div id="gtaMap" class="gta-map"></div>
          <div class="map-tools">
            <button id="mapStyle" class="map-tool" title="${t('maps.satellite')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-map-layers"></use></svg></button>
            <button id="mapStreets" class="map-tool"><svg class="i" viewBox="0 0 24 24"><use href="#icon-map-streets"></use></svg></button>
            <button id="mapLocate" class="map-tool" title="${t('maps.locate')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-send"></use></svg></button>
          </div>
          <div id="mapOffline" class="map-offline" hidden>${t('maps.offline')}</div>
        </div>
        <div class="map-sheet" id="mapSheet"></div>
      </div>
    `;

    const sheet = root.querySelector('#mapSheet');
    const map = createGtaMap(root.querySelector('#gtaMap'), {
      style: gtaChosenStyle(),
      center: intent ? gtaLatLng(intent.x, intent.y) : gtaLatLng(195, -934),
      zoom: intent ? 6 : 5,
      onTilesFailed: () => { root.querySelector('#mapOffline').hidden = false; }
    });
    const pinLayer = L.layerGroup().addTo(map);
    const meMarker = L.marker(gtaLatLng(0, 0), { icon: gtaMeIcon(), interactive: false, keyboard: false, zIndexOffset: 1000 });
    let pickedMarker = null;

    onAppTeardown(() => {
      clearInterval(tracker);
      map.remove();
    });

    // Laid out before the app's opening animation ends: measured again then.
    setTimeout(() => map.invalidateSize(), 400);

    map.on('dragstart', () => { follow = false; });
    map.on('click', (event) => pick({ kind: 'spot', name: t('maps.spot'), ...gtaPoint(event.latlng) }));

    // Satellite or plan (by night in dark mode), whichever was picked last.
    let satellite = gtaChosenStyle() === 'satellite';
    const styleButton = root.querySelector('#mapStyle');
    styleButton.title = t(satellite ? 'maps.plan' : 'maps.satellite');
    styleButton.classList.toggle('is-on', satellite);
    styleButton.onclick = () => {
      satellite = !satellite;
      gtaChooseStyle(satellite);
      map.setGtaStyle(satellite ? 'satellite' : gtaPlanStyle());
      styleButton.title = t(satellite ? 'maps.plan' : 'maps.satellite');
      styleButton.classList.toggle('is-on', satellite);
    };
    // The street names, over either view.
    let streets = gtaStreetsShown();
    const streetsButton = root.querySelector('#mapStreets');
    const showStreets = () => {
      map.setGtaStreets(streets);
      streetsButton.title = t(streets ? 'maps.streetsHide' : 'maps.streetsShow');
      streetsButton.classList.toggle('is-on', streets);
    };
    showStreets();
    streetsButton.onclick = () => {
      streets = !streets;
      gtaChooseStreets(streets);
      showStreets();
    };
    root.querySelector('#mapLocate').onclick = () => {
      follow = true;
      if (me) map.flyTo(gtaLatLng(me.x, me.y), Math.max(map.getZoom(), 6), { duration: 0.6 });
    };

    // --- The player, live -------------------------------------------------------
    async function track() {
      const pos = await nuiPost('getPosition').catch(() => null);
      if (!pos || typeof pos.x !== 'number' || !root.isConnected) return;
      const first = !me;
      me = pos;
      meMarker.setLatLng(gtaLatLng(pos.x, pos.y));
      if (!map.hasLayer(meMarker)) meMarker.addTo(map);
      gtaSetHeading(meMarker, pos.heading);
      if (follow && !picked) map.panTo(gtaLatLng(pos.x, pos.y), { animate: !first });
      updateDistances();
    }
    const tracker = setInterval(track, 1000);
    track();

    // --- Pins ---------------------------------------------------------------------
    function drawPins() {
      pinLayer.clearLayers();
      const add = (item, kind) => {
        L.marker(gtaLatLng(item.x, item.y), { icon: gtaPin(kind), title: item.name })
          .on('click', () => pick({ ...item, kind }))
          .addTo(pinLayer);
      };
      pois.forEach(p => add(p, 'poi'));
      saved.forEach(p => add(p, 'saved'));
    }

    function pick(place) {
      picked = place;
      naming = false;
      if (pickedMarker) pickedMarker.remove();
      pickedMarker = null;
      if (place && (place.kind === 'spot' || place.kind === 'shared')) {
        pickedMarker = L.marker(gtaLatLng(place.x, place.y), { icon: gtaPin(place.kind), zIndexOffset: 500 }).addTo(map);
      }
      if (place) map.panTo(gtaLatLng(place.x, place.y));
      drawSheet();
    }

    // --- The sheet under the map ---------------------------------------------------
    const pinGlyph = (kind) => `<span class="map-row__pin map-row__pin--${kind}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-pin"></use></svg></span>`;
    const kindLabel = (kind) => t({ saved: 'maps.savedPlace', poi: 'maps.poi', spot: 'maps.spotHint', shared: 'maps.sharedHint' }[kind]);

    function updateDistances() {
      sheet.querySelectorAll('[data-dist]').forEach(el => {
        const [x, y] = el.dataset.dist.split(',').map(Number);
        el.textContent = gtaDistanceText(gtaDistance(me, { x, y }));
      });
      const here = sheet.querySelector('#mapHere');
      if (here && me) here.textContent = me.zone && me.zone !== 'NULL' ? me.zone : `${Math.round(me.x)}, ${Math.round(me.y)}`;
    }

    function row(item, kind) {
      return `
        <button class="map-row" data-kind="${kind}" data-id="${escapeHtml(String(item.id ?? ''))}" data-label="${escapeHtml(item.name)}">
          ${pinGlyph(kind)}
          <span class="map-row__main"><strong>${escapeHtml(item.name)}</strong><small>${kindLabel(kind)}</small></span>
          <small class="map-row__dist" data-dist="${item.x},${item.y}"></small>
        </button>`;
    }

    function drawSheet() {
      if (picked) return drawPicked();
      sheet.innerHTML = `
        <div class="map-card">
          ${pinGlyph('me')}
          <div class="map-card__main"><strong>${t('maps.myPosition')}</strong><small id="mapHere">${t('maps.locating')}</small></div>
          <button id="mapSaveHere" class="ios-btn subtle">${t('maps.saveHere')}</button>
        </div>
        <div class="map-section">${t('maps.savedTitle')}</div>
        ${saved.length ? `<div class="map-list">${saved.map(p => row(p, 'saved')).join('')}</div>` : `<div class="map-empty">${t('maps.noSavedHint')}</div>`}
        ${pois.length ? `<div class="map-section">${t('maps.placesTitle')}</div><div class="map-list">${pois.map(p => row(p, 'poi')).join('')}</div>` : ''}
      `;
      sheet.querySelector('#mapSaveHere').onclick = () => {
        if (!me) return;
        follow = false;
        pick({ kind: 'spot', name: me.zone && me.zone !== 'NULL' ? me.zone : t('maps.spot'), x: Math.round(me.x * 10) / 10, y: Math.round(me.y * 10) / 10 });
        startNaming();
      };
      sheet.querySelectorAll('.map-row').forEach(button => {
        button.onclick = () => {
          const list = button.dataset.kind === 'saved' ? saved : pois;
          const item = list.find(p => String(p.id ?? '') === button.dataset.id && p.name === button.dataset.label);
          if (item) pick({ ...item, kind: button.dataset.kind });
        };
      });
      updateDistances();
    }

    function drawPicked() {
      const p = picked;
      const canSave = p.kind === 'spot' || p.kind === 'shared' || p.kind === 'poi';
      sheet.innerHTML = `
        <div class="map-card selected">
          ${pinGlyph(p.kind)}
          <div class="map-card__main"><strong>${escapeHtml(p.name)}</strong><small>${kindLabel(p.kind)} <span data-dist="${p.x},${p.y}"></span></small></div>
          <button id="mapBack" class="ios-circle-btn subtle" aria-label="${t('common.close')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-close"></use></svg></button>
        </div>
        ${naming ? `
          <div class="map-name">
            <input id="mapName" class="input" maxlength="40" placeholder="${t('maps.namePlaceholder')}" value="${escapeHtml(p.kind === 'spot' && p.name === t('maps.spot') ? '' : p.name)}">
            <div class="map-actions"><button id="mapNameCancel" class="ios-btn subtle">${t('common.cancel')}</button><button id="mapNameSave" class="ios-btn primary">${t('maps.save')}</button></div>
          </div>` : `
          <div class="map-actions">
            <button id="mapGo" class="ios-btn primary">${t('maps.route')}</button>
            ${canSave ? `<button id="mapKeep" class="ios-btn subtle">${t('maps.save')}</button>` : ''}
            ${p.kind === 'saved' ? `<button id="mapDelete" class="ios-btn danger">${t('maps.delete')}</button>` : ''}
          </div>`}
      `;
      sheet.querySelector('#mapBack').onclick = () => pick(null);
      const on = (id, fn) => { const el = sheet.querySelector(id); if (el) el.onclick = fn; };
      on('#mapGo', () => {
        nuiPost('setWaypoint', { coords: { x: p.x, y: p.y } });
        push(t('app.maps'), t('maps.destination', { name: p.name }));
      });
      on('#mapKeep', startNaming);
      on('#mapDelete', async () => {
        const res = await nuiRequest('maps:point:delete', { id: p.id });
        if (!res.ok) return;
        saved = saved.filter(item => item.id !== p.id);
        drawPins();
        pick(null);
      });
      on('#mapNameCancel', () => { naming = false; drawSheet(); });
      on('#mapNameSave', saveNamed);
      const input = sheet.querySelector('#mapName');
      if (input) {
        input.focus();
        input.onkeydown = (event) => { if (event.key === 'Enter') saveNamed(); };
      }
      updateDistances();
    }

    function startNaming() {
      naming = true;
      drawSheet();
    }

    async function saveNamed() {
      const name = String(sheet.querySelector('#mapName')?.value || '').trim();
      if (!name) return push(t('app.maps'), t('maps.needName'));
      const res = await nuiRequest('maps:point:add', { name, x: picked.x, y: picked.y });
      if (!res.ok || !res.data) return;
      saved = [...saved, res.data].sort((a, b) => a.name.localeCompare(b.name));
      push(t('app.maps'), t('maps.savedToast', { name: res.data.name }));
      drawPins();
      pick({ ...res.data, kind: 'saved' });
    }

    // --- Loaded ---------------------------------------------------------------------
    const [savedRes, poisRes] = await Promise.all([nuiRequest('maps:points', {}, { quiet: true }), nuiRequest('maps:pois', {}, { quiet: true })]);
    if (!root.isConnected) return;
    saved = savedRes.ok ? (savedRes.data || []) : [];
    pois = (poisRes.ok ? (poisRes.data || []) : []).map((p, i) => ({ id: `poi${i}`, name: p.label, x: Number(p.coords && p.coords.x), y: Number(p.coords && p.coords.y) }))
      .filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
    drawPins();
    if (intent) pick({ kind: 'shared', name: intent.name || t('maps.shared'), x: Number(intent.x), y: Number(intent.y) });
    else drawSheet();
  }
});
