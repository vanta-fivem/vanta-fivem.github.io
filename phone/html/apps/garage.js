// Garage: the character's vehicles, read by the server from the framework's
// own table (bridge getVehicles). Each vehicle: { plate, model, state, garage }
// with state 'garage', 'out' or 'impound'. A touch opens its sheet
// (apps/asset-sheet.js): where it is, its plate. A vehicle that is out wears
// no status: only the garage and the pound are said.

const GARAGE_PILL = { garage: 'ok', out: '', impound: 'bad' };
const GARAGE_TINT = '#3d8bff';

function garageState(vehicle) {
  return vehicle.state in GARAGE_PILL ? vehicle.state : 'garage';
}

function garagePill(state) {
  return GARAGE_PILL[state] ? `<span class="status-pill ${GARAGE_PILL[state]}">${t('garage.state.' + state)}</span>` : '';
}

// The model as the game names it ("Karin Sultan RS"), asked to the client;
// in the preview, or for a model the game does not know, a tidy fallback.
async function garageLabels(vehicles) {
  const models = [...new Set(vehicles.map(v => String(v.model || '')).filter(Boolean))];
  const names = models.length ? await nuiPost('vehicleLabels', { models }) : {};
  return (model) => {
    const key = String(model || '');
    if (names && names[key]) return names[key];
    if (!key || /^-?\d+$/.test(key)) return t('garage.vehicle');
    return key.charAt(0).toUpperCase() + key.slice(1);
  };
}

// Finds a vehicle that is out. Quietly when the sheet opens, to say which
// street it is in; with the GPS point when the player asks for it.
async function garageLocate(vehicle, name, setSub, withWaypoint) {
  const res = await nuiRequest('vehicles:locate', { plate: vehicle.plate }, { quiet: !withWaypoint });
  if (!res.ok) return setSub(t('garage.notFound'));
  const place = await assetPlace(res.data);
  setSub(place ? (place.street || place.zone) : t('garage.onMap'));
  if (!withWaypoint) return;
  const placed = await nuiPost('setWaypoint', { coords: res.data });
  push(t('app.garage'), t(placed && placed.near ? 'garage.nearby' : 'garage.located', { name }));
}

function openVehicle(vehicle, name) {
  const state = garageState(vehicle);
  const plate = vehicle.plate || t('garage.noPlate');
  const garage = vehicle.garage ? String(vehicle.garage).replace(/_/g, ' ') : '';
  const model = String(vehicle.model || '');
  const where = state === 'out' ? t('garage.searching')
    : (state === 'impound' ? t('garage.state.impound') : (garage || t('garage.state.garage')));

  const setSub = openAssetSheet({
    tint: GARAGE_TINT,
    title: name,
    glyph: 'car',
    chips: `<span class="plate-chip big">${escapeHtml(plate)}</span>${garagePill(state)}`,
    actions: [
      {
        icon: 'navigate', label: t('garage.locate'), sub: where, disabled: state !== 'out',
        run: (sub) => garageLocate(vehicle, name, sub, true)
      },
      {
        icon: 'copy', label: t('garage.copyPlate'), sub: plate, disabled: !vehicle.plate,
        run: (sub) => {
          assetCopy(vehicle.plate);
          sub(t('asset.copied'));
          setTimeout(() => sub(plate), 1600);
        }
      }
    ],
    infos: [
      [t('garage.model'), /^-?\d+$/.test(model) ? '' : model],
      [t('garage.plate'), plate],
      [t('garage.garage'), garage],
      [t('garage.status'), state === 'out' ? '' : t('garage.state.' + state)]
    ]
  });
  if (state === 'out') garageLocate(vehicle, name, (text) => setSub(0, text), false);
}

function garageRow(vehicle, label) {
  const state = garageState(vehicle);
  const name = label(vehicle.model);
  const row = document.createElement('button');
  row.type = 'button';
  row.className = 'asset asset--tap';
  row.innerHTML = `
    <span class="asset__icon car is-${state}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-car"></use></svg></span>
    <span class="asset__main">
      <strong>${escapeHtml(name)}</strong>
      <small><span class="plate-chip">${escapeHtml(vehicle.plate || t('garage.noPlate'))}</span>${vehicle.garage ? ` ${escapeHtml(String(vehicle.garage).replace(/_/g, ' '))}` : ''}</small>
    </span>
    ${garagePill(state)}
    <svg class="i asset__chevron" viewBox="0 0 24 24" aria-hidden="true"><use href="#icon-chevron-left"></use></svg>
  `;
  row.onclick = () => openVehicle(vehicle, name);
  return row;
}

registerPhoneApp('garage', {
  icon: 'garage',
  async render(root) {
    root.innerHTML = `
      <div class="ios-app garage-app">
        <div class="ios-large-title"><span>${t('app.garage')}</span></div>
        <div id="garageBody"></div>
      </div>
    `;

    const body = root.querySelector('#garageBody');
    const res = await nuiRequest('vehicles:list');
    const vehicles = res.ok && Array.isArray(res.data) ? res.data : [];
    const label = await garageLabels(vehicles);

    renderView(body, (view) => {
      if (!vehicles.length) {
        view.innerHTML = `
          <div class="ios-empty tall">
            <svg class="i empty-glyph" viewBox="0 0 24 24"><use href="#icon-garage"></use></svg>
            <strong>${t('garage.none')}</strong>
            <span>${t('garage.noneHint')}</span>
          </div>
        `;
        return;
      }

      // Out (and impounded) first: those are the ones a player looks for.
      const groups = [
        ['garage.out', vehicles.filter(v => v.state === 'out' || v.state === 'impound')],
        ['garage.stored', vehicles.filter(v => v.state !== 'out' && v.state !== 'impound')]
      ];
      view.innerHTML = '';
      groups.forEach(([title, list]) => {
        if (!list.length) return;
        const heading = document.createElement('div');
        heading.className = 'asset-section-title';
        heading.textContent = t(title);
        const box = document.createElement('div');
        box.className = 'asset-list asset-card';
        list.forEach(vehicle => box.appendChild(garageRow(vehicle, label)));
        view.append(heading, box);
      });
    });
  }
});
