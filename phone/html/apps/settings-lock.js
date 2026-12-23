// Settings > Face ID et code (main/23-phone-lock.js, server/requests/
// 20-phone-lock.lua). Added to Settings from here, which is full.
//
// A SIM with a passcode asks for it before this page opens, as an iPhone
// does; that code then goes with each change, and the server checks it.

(() => {
  const baseRender = Phone.apps.settings.render;

  Phone.apps.settings.render = async function render(root, phone) {
    await baseRender.call(this, root, phone);
    const before = root.querySelector('#airplane');
    const list = before && before.closest('.ios-list');
    if (!list) return;
    list.insertAdjacentHTML('beforebegin', `
      <div class="ios-list inset">
        <button type="button" id="lockRow" class="ios-row settings-row">
          <span class="settings-glyph settings-glyph--green"><svg class="i" viewBox="0 0 48 48"><use href="#icon-faceid"></use></svg></span>
          <span class="ios-row-main"><strong>${t('lock.settingsRow')}</strong></span>
          <span class="settings-value" id="lockRowValue"></span>
        </button>
      </div>
    `);
    const value = root.querySelector('#lockRowValue');
    const paint = () => { value.textContent = t(PhoneLock.code ? 'lock.statusOn' : 'lock.statusOff'); };
    paint();
    lockRefresh().then(paint);
    root.querySelector('#lockRow').onclick = () => openLockPage(root, paint);
  };

  // The code typed by the player, checked by the server as it is set.
  const checkWith = (action, extra = {}) => async (code) => {
    const res = await nuiRequest(action, { ...extra, current: code }, { quiet: true });
    if (res.ok && res.data) Object.assign(PhoneLock, res.data, { known: true });
    return res.ok ? { ok: true } : { error: res.error };
  };

  // A new code, typed twice.
  async function chooseCode(current) {
    for (;;) {
      const first = await askPasscode(t('lock.newCode'), async () => ({ ok: true }));
      if (first === null) return false;
      let saved = false;
      const second = await askPasscode(t('lock.confirmCode'), async (code) => {
        if (code !== first) return { error: t('lock.mismatch') };
        const res = await nuiRequest('lock:set', { code, current }, { quiet: true });
        if (!res.ok) return { error: res.error };
        Object.assign(PhoneLock, res.data || {}, { known: true });
        saved = true;
        return { ok: true };
      });
      if (second === null && !saved) return false;
      if (saved) return second;
    }
  }

  PhoneLock.chooseCode = chooseCode;   // the first start's assistant (main/24-setup.js)

  async function openLockPage(root, paintRow) {
    await lockRefresh();
    let current = null;
    if (PhoneLock.code) {
      current = await askPasscode(t('lock.currentCode'), async (code) => {
        // Only checked: lock:unlock says whether it is the right one.
        const res = await nuiRequest('lock:unlock', { code }, { quiet: true });
        return res.ok ? { ok: true } : { error: res.error };
      });
      if (current === null) return;
    }

    const page = document.createElement('section');
    page.className = 'lock-page';
    root.querySelector('.ios-app').appendChild(page);
    // A back of its own: the app's header steps aside, as for the other full
    // pages (renderView does it for those).
    appScreen.classList.add('has-view-back');

    function draw() {
      page.innerHTML = `
        <button type="button" class="lock-page__back" data-act="back"><svg class="i" viewBox="0 0 24 24"><use href="#icon-chevron-left"></use></svg><span>${t('app.settings')}</span></button>
        <div class="ios-large-title">${t('lock.settingsTitle')}</div>
        <div class="ios-list inset">
          <label class="ios-row settings-row ${PhoneLock.code ? '' : 'is-off'}" for="lockFace">
            <span class="settings-glyph settings-glyph--green"><svg class="i" viewBox="0 0 48 48"><use href="#icon-faceid"></use></svg></span>
            <span class="ios-row-main"><strong>${t('lock.faceToggle')}</strong></span>
            <input id="lockFace" type="checkbox" ${PhoneLock.faceId ? 'checked' : ''} ${PhoneLock.code ? '' : 'disabled'}>
          </label>
        </div>
        <p class="lock-page__hint">${t('lock.faceHint')}</p>
        <div class="ios-list inset">
          ${PhoneLock.code ? `
            <button type="button" class="ios-row settings-row lock-page__action" data-act="change"><span class="ios-row-main"><strong>${t('lock.codeChange')}</strong></span></button>
            <button type="button" class="ios-row settings-row lock-page__action is-danger" data-act="off"><span class="ios-row-main"><strong>${t('lock.codeOff')}</strong></span></button>
          ` : `
            <button type="button" class="ios-row settings-row lock-page__action" data-act="on"><span class="ios-row-main"><strong>${t('lock.codeOn')}</strong></span></button>
          `}
        </div>
        <p class="lock-page__hint">${t('lock.codeHint')}</p>
      `;
      paintRow();
      const face = page.querySelector('#lockFace');
      face.onchange = async () => {
        const on = face.checked;
        // Set up: a scan of the face playing, then kept by the server.
        const ok = on
          ? await faceScan(() => nuiRequest('lock:faceSet', { on: true, current }, { quiet: true }))
          : (await checkWith('lock:faceSet', { on: false })(current)).ok;
        if (ok && on) push(t('lock.settingsTitle'), t('lock.faceDone'));
        await lockRefresh();
        draw();
      };
    }

    page.addEventListener('click', async (event) => {
      const act = event.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'back') {
        appScreen.classList.remove('has-view-back');
        return page.remove();
      }
      if (act.dataset.act === 'on' || act.dataset.act === 'change') {
        const code = await chooseCode(current);
        if (code) {
          current = code;
          push(t('lock.settingsTitle'), t('lock.codeSet'));
        }
      }
      if (act.dataset.act === 'off') {
        const res = await checkWith('lock:clear')(current);
        if (res.ok) {
          current = null;
          push(t('lock.settingsTitle'), t('lock.codeRemoved'));
        }
      }
      await lockRefresh();
      draw();
    });

    draw();
  }
})();
