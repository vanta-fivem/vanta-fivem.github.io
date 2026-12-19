registerIcons('<symbol id="icon-device" viewBox="0 0 24 24"><rect x="6.5" y="2.8" width="11" height="18.4" rx="2.8" fill="none" stroke="currentColor" stroke-width="1.9"/><path stroke="currentColor" stroke-width="1.9" stroke-linecap="round" d="M10.4 18h3.2"/></symbol>');

registerPhoneApp('settings', {
  icon: 'settings',
  async render(root, Phone) {
    const s = Phone.state.settings || {};
    root.innerHTML = `
      <div class="ios-app">
        <div class="ios-large-title">${t('app.settings')}</div>

        <div class="ios-list">
          <div class="ios-row">
            <span class="ios-row-main"><strong>${t('settings.number')}</strong><small>${t('settings.activeSim')}</small></span>
            <span class="muted">${escapeHtml(Phone.state.sim?.number || t('settings.noSim'))}</span>
          </div>
          <div class="ios-row">
            <span class="ios-row-main"><strong>${t('settings.iban')}</strong></span>
            <span class="muted">${escapeHtml(Phone.state.sim?.iban || '-')}</span>
          </div>
          <div class="ios-row">
            <select id="simSelect" class="select" style="margin:0"></select>
          </div>
          <div class="ios-row">
            <button id="insertSim" class="ios-btn primary">${t('settings.insert')}</button>
            <button id="ejectSim" class="ios-btn danger">${t('settings.eject')}</button>
          </div>
        </div>

        <div class="ios-list inset">
          <div class="ios-row">
            <input id="chooseNumber" class="input" style="margin:0" placeholder="${t('settings.newNumber', { example: numberExample() })}">
          </div>
          <div class="ios-row">
            <button id="checkNumber" class="ios-btn">${t('settings.check')}</button>
            <button id="createSim" class="ios-btn ok">${t('settings.createSim')}</button>
          </div>
        </div>

        <div class="ios-list inset">
          <label class="ios-row settings-row" for="airplane">
            <span class="settings-glyph settings-glyph--orange"><svg class="i" viewBox="0 0 24 24"><use href="#icon-airplane"></use></svg></span>
            <span class="ios-row-main"><strong>${t('settings.airplane')}</strong><small>${t('settings.airplaneHint')}</small></span>
            <input id="airplane" type="checkbox" ${s.airplane ? 'checked' : ''}>
          </label>
          <label class="ios-row settings-row" for="silent">
            <span class="settings-glyph settings-glyph--red"><svg class="i" viewBox="0 0 24 24"><use href="#icon-bell-slash"></use></svg></span>
            <span class="ios-row-main"><strong>${t('settings.silent')}</strong><small>${t('settings.silentHint')}</small></span>
            <input id="silent" type="checkbox" ${s.silent ? 'checked' : ''}>
          </label>
          <div class="ios-row settings-row">
            <span class="settings-glyph settings-glyph--pink"><svg class="i" viewBox="0 0 24 24"><use href="#icon-bell"></use></svg></span>
            <label class="ios-row-main" for="ringtone"><strong>${t('settings.ringtone')}</strong></label>
            <select id="ringtone" class="select settings-select"></select>
            <button id="ringPreview" class="ios-circle-btn subtle" aria-label="${t('settings.ringtonePreview')}" title="${t('settings.listen')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-speaker"></use></svg></button>
          </div>
          <label class="ios-row settings-row" for="hiddenNumber">
            <span class="settings-glyph settings-glyph--green"><svg class="i" viewBox="0 0 24 24"><use href="#icon-phone"></use></svg></span>
            <span class="ios-row-main"><strong>${t('settings.hiddenNumber')}</strong><small>${t('settings.hiddenNumberHint')}</small></span>
            <input id="hiddenNumber" type="checkbox" ${s.hiddenNumber ? 'checked' : ''}>
          </label>
          <label class="ios-row settings-row" for="lightMode">
            <span class="settings-glyph settings-glyph--gray"><svg class="i" viewBox="0 0 24 24"><use href="#icon-gear"></use></svg></span>
            <span class="ios-row-main"><strong>${t('settings.lightMode')}</strong></span>
            <input id="lightMode" type="checkbox" ${s.theme === 'light' ? 'checked' : ''}>
          </label>
        </div>

        <div class="ios-list inset">
          <div class="wallpaper-card">
            <div class="wallpaper-head">
              <strong>${t('wallpaper.title')}</strong>
              <small>${t('wallpaper.hint')}</small>
            </div>
            <div class="wallpaper-pair">
              ${[['lock', 'wallpaper.lock', 'wallpaper.pickLock', 'wallpaper.resetLock'], ['home', 'wallpaper.home', 'wallpaper.pickHome', 'wallpaper.resetHome']].map(([screen, name, pick, reset]) => `
                <div class="wallpaper-slot">
                  <button class="wallpaper-thumb" data-screen="${screen}" aria-label="${t(pick)}"></button>
                  <span class="wallpaper-name">${t(name)}</span>
                  <button class="wallpaper-reset" data-reset="${screen}" aria-label="${t(reset)}" hidden>${t('wallpaper.reset')}</button>
                </div>
              `).join('')}
            </div>
          </div>
          <div class="ios-row settings-row settings-slider">
            <span class="settings-glyph settings-glyph--blue"><svg class="i" viewBox="0 0 24 24"><use href="#icon-cc-sun"></use></svg></span>
            <label class="ios-row-main" for="brightness"><strong>${t('settings.brightness')}</strong></label>
            <span class="settings-track"><svg class="i is-small" viewBox="0 0 24 24"><use href="#icon-cc-sun"></use></svg><input id="brightness" class="settings-range" type="range" min="0.35" max="1" step="0.05" value="${Number(s.brightness || 1)}"><svg class="i is-big" viewBox="0 0 24 24"><use href="#icon-cc-sun"></use></svg></span>
          </div>
          <div class="ios-row settings-row settings-slider">
            <span class="settings-glyph settings-glyph--indigo"><svg class="i" viewBox="0 0 24 24"><use href="#icon-device"></use></svg></span>
            <label class="ios-row-main" for="phoneSize"><strong>${t('settings.phoneSize')}</strong></label>
            <span id="phoneSizeValue" class="settings-value">${Math.round(phoneScaleChosen * 100)} %</span>
            <span class="settings-track"><svg class="i is-small" viewBox="0 0 24 24"><use href="#icon-device"></use></svg><input id="phoneSize" class="settings-range" type="range" min="${PHONE_SCALE_MIN}" max="${PHONE_SCALE_MAX}" step="0.05" value="${phoneScaleChosen}"><svg class="i is-big" viewBox="0 0 24 24"><use href="#icon-device"></use></svg></span>
          </div>
          <button type="button" id="frameColorRow" class="ios-row settings-row"><span class="settings-glyph settings-glyph--orange"><svg class="i" viewBox="0 0 24 24"><use href="#icon-device"></use></svg></span><span class="ios-row-main"><strong>${t('settings.frameColor')}</strong></span><span class="settings-value"></span><span class="fc-row-dot"></span></button>
        </div>

        <div class="ios-list inset">
          <div class="ios-row settings-row"><span class="settings-glyph settings-glyph--gray"><svg class="i" viewBox="0 0 24 24"><use href="#icon-info"></use></svg></span><span class="ios-row-main"><strong>${t('settings.model')}</strong></span><span class="settings-value">Vanta Phone</span></div>
          <div class="ios-row settings-row"><span class="settings-glyph settings-glyph--gray"><svg class="i" viewBox="0 0 24 24"><use href="#icon-device"></use></svg></span><span class="ios-row-main"><strong>${t('settings.version')}</strong></span><span class="settings-value">${escapeHtml(Phone.version || '-')}</span></div>
        </div>

        <div id="settingsPanel"></div>
      </div>`;

    const simSelect = root.querySelector('#simSelect');

    async function loadSims() {
      const res = await nuiRequest('sims:list');
      const sims = res.ok ? (res.data || []) : [];
      simSelect.innerHTML = sims.length ? '' : `<option value="">${t('settings.noSimAvailable')}</option>`;
      sims.forEach(sim => {
        const option = document.createElement('option');
        option.value = sim.sim_id;
        option.textContent = `${sim.active ? t('settings.simActivePrefix') : ''}${sim.number || 'SIM'} / ${sim.iban || '-'}`;
        simSelect.appendChild(option);
      });
    }

    root.querySelector('#insertSim').onclick = async () => {
      const simId = Number(simSelect.value);
      const r = await nuiRequest('insertSim', simId ? { sim_id: simId } : {});
      if (r.ok) {
        push(t('sim.title'), t('sim.active', { number: r.data.sim.number }));
        await refreshPhoneState();
        openApp('settings');
      }
    };

    root.querySelector('#ejectSim').onclick = async () => {
      const r = await nuiRequest('ejectSim');
      if (r.ok) {
        push(t('sim.title'), t('sim.ejected'));
        await refreshPhoneState();
        openApp('settings');
      }
    };

    root.querySelector('#checkNumber').onclick = async () => {
      const r = await nuiRequest('checkNumber', { number: root.querySelector('#chooseNumber').value });
      if (r.ok) push(t('sim.title'), r.data.available ? t('sim.available', { number: r.data.number }) : t('sim.taken'));
    };

    root.querySelector('#createSim').onclick = async () => {
      const r = await nuiRequest('createSim', { number: root.querySelector('#chooseNumber').value });
      if (r.ok) {
        push(t('sim.title'), t('sim.created', { number: r.data.number }));
        root.querySelector('#chooseNumber').value = '';
        await loadSims();
      }
    };

    // The ringtones the server offers; a saved one it no longer has falls
    // back to the first.
    const ringtoneSelect = root.querySelector('#ringtone');
    const ringtones = Phone.state.ringtones && Phone.state.ringtones.length
      ? Phone.state.ringtones
      : [{ id: 'opening', label: 'Opening' }];
    ringtones.forEach(tone => {
      const option = document.createElement('option');
      option.value = tone.id;
      option.textContent = tone.label || tone.id;
      ringtoneSelect.appendChild(option);
    });
    ringtoneSelect.value = ringtones.some(tone => tone.id === s.ringtone) ? s.ringtone : ringtones[0].id;
    root.querySelector('#ringPreview').onclick = () => {
      if (typeof PhoneSounds !== 'undefined') PhoneSounds.preview(ringtoneSelect.value);
    };

    // Every change is saved as it is made, the way a phone's settings are -
    // airplane mode in particular has to take effect the moment it is switched.
    async function save() {
      const next = {
        ...Phone.state.settings,
        theme: root.querySelector('#lightMode').checked ? 'light' : 'dark',
        silent: root.querySelector('#silent').checked,
        airplane: root.querySelector('#airplane').checked,
        hiddenNumber: root.querySelector('#hiddenNumber').checked,
        ringtone: ringtoneSelect.value,
        brightness: Number(root.querySelector('#brightness').value) || 1
      };
      Phone.state.settings = next;
      setTheme();
      const r = await nuiRequest('settings:save', { settings: next });
      // The server keeps what it accepts; that is the version to hold on to.
      if (r.ok && r.data && typeof r.data === 'object' && !Array.isArray(r.data)) {
        Phone.state.settings = { ...next, ...r.data };
        setTheme();
      }
    }

    ['#airplane', '#silent', '#hiddenNumber', '#lightMode', '#ringtone', '#brightness']
      .forEach(selector => root.querySelector(selector).addEventListener('change', save));
    // The phone's size is this PC's, not the SIM's: saved apart (main/09-input.js).
    // Applied when the slider is let go - resized while it is dragged, the
    // phone would move the slider out from under the cursor.
    const phoneSize = root.querySelector('#phoneSize');
    const phoneSizeValue = root.querySelector('#phoneSizeValue');
    phoneSize.addEventListener('input', () => {
      phoneSizeValue.textContent = `${Math.round(Number(phoneSize.value) * 100)} %`;
    });
    phoneSize.addEventListener('change', () => setPhoneScale(phoneSize.value, true));
    const frameRow = root.querySelector('#frameColorRow');   // its colour: main/22-phone-frame.js
    const paintFrameRow = (hex) => { frameRow.querySelector('.settings-value').textContent = frameColorName(hex); frameRow.querySelector('.fc-row-dot').setAttribute('style', frameSwatchStyle(hex)); };
    frameRow.onclick = () => openFrameColorSheet(root.querySelector('#settingsPanel'), paintFrameRow);
    paintFrameRow(frameColor);
    // A slider is drawn filled up to its thumb (28-photo-texts.css).
    root.querySelectorAll('.settings-range').forEach(el => {
      const paint = () => el.style.setProperty('--fill', `${((el.value - el.min) / (el.max - el.min)) * 100}%`);
      el.addEventListener('input', paint);
      paint();
    });

    root.querySelector('#ringtone').addEventListener('change', () => {
      if (typeof PhoneSounds !== 'undefined') PhoneSounds.preview(ringtoneSelect.value);
    });

    // Fond d'ecran: each screen shows its own wallpaper; touching it picks a
    // gallery photo (main/13-wallpaper.js cuts it to the screen and saves it).
    const panel = root.querySelector('#settingsPanel');
    const thumbs = [...root.querySelectorAll('.wallpaper-thumb')];
    function paintWallpapers() {
      thumbs.forEach(thumb => {
        const image = Wallpapers[thumb.dataset.screen];
        thumb.style.backgroundImage = image ? `url("${image}")` : '';
        thumb.classList.toggle('is-default', !image);
      });
      root.querySelectorAll('.wallpaper-reset').forEach(button => { button.hidden = !Wallpapers[button.dataset.reset]; });
    }
    // One change at a time, the screen being changed pulsing meanwhile.
    async function changeWallpaper(thumb, work) {
      thumbs.forEach(other => { other.disabled = true; });
      thumb.classList.add('is-loading');
      thumb.setAttribute('aria-busy', 'true');
      await work();
      thumb.classList.remove('is-loading');
      thumb.removeAttribute('aria-busy');
      thumbs.forEach(other => { other.disabled = false; });
      paintWallpapers();
    }
    thumbs.forEach(thumb => {
      thumb.onclick = () => pickPhotoFromGallery(panel, (_small, photo) => {
        changeWallpaper(thumb, () => setWallpaperFromGallery(thumb.dataset.screen, photo.id));
      });
    });
    root.querySelectorAll('.wallpaper-reset').forEach(button => {
      const thumb = thumbs.find(t => t.dataset.screen === button.dataset.reset);
      button.onclick = () => changeWallpaper(thumb, () => saveWallpaper(button.dataset.reset, ''));
    });
    paintWallpapers();
    Wallpapers.ready.then(paintWallpapers);

    await loadSims();
  }
});
