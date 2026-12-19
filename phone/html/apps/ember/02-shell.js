const SK_TABS = [
  ['home', 'ember.tab.home', 'sk-ember'],
  ['explore', 'ember.tab.explore', 'sk-explore'],
  ['likes', 'ember.tab.likes', 'sk-likes'],
  ['messages', 'ember.tab.messages', 'sk-chat'],
  ['me', 'ember.tab.me', 'sk-user']
];

function emberShell(ctx) {
  const { root } = ctx;
  root.innerHTML = `
    <div class="sk">
      <header class="sk-top">
        <span class="sk-brand">${skIcon('sk-ember')}<strong>ember</strong></span>
        <div class="sk-top__actions"></div>
      </header>
      <main class="sk-page"></main>
      <nav class="sk-tabbar" aria-label="${t('common.navigation')}">
        ${SK_TABS.map(([tab, label, icon]) => `
          <button class="sk-tab" data-tab="${tab}" aria-label="${t(label)}">${skIcon(icon)}</button>`).join('')}
      </nav>
      <div class="sk-layers"></div>
      <div class="sk-sheet-host"></div>
      <div class="sk-toast" role="status" aria-live="polite"></div>
    </div>
  `;

  const sk = root.querySelector('.sk');
  const page = sk.querySelector('.sk-page');
  const actions = sk.querySelector('.sk-top__actions');
  const layersEl = sk.querySelector('.sk-layers');
  const sheetHost = sk.querySelector('.sk-sheet-host');
  const state = { tab: 'home', disposed: false, layers: [] };
  let toastTimer = null;

  /* --- Talking to the server ---------------------------------------------- */

  // Quiet: Ember says what went wrong itself, in its own toast. Airplane mode,
  // no profile and a banned profile each have their own screen.
  async function call(action, payload = {}) {
    const res = await nuiRequest(action, payload, { quiet: true });
    if (state.disposed) return { ok: false };
    if (!res.ok) {
      const data = res.data || {};
      if (data.offline) ctx.showBlocked('offline');
      else if (data.banned) ctx.showBlocked('banned');
      else if (data.noProfile) ctx.loadMe();
      else toast(res.error || t('common.actionFailed'));
    }
    return res;
  }

  function toast(text) {
    const el = sk.querySelector('.sk-toast');
    el.textContent = text;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), 3200);
  }

  /* --- Tabs ---------------------------------------------------------------- */

  function setTab(tab) {
    state.tab = tab;
    sk.querySelectorAll('.sk-tab').forEach(button => {
      const on = button.dataset.tab === tab;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-current', on ? 'page' : 'false');
    });
    actions.innerHTML = '';
    if (tab === 'home') {
      actions.innerHTML = `<button class="sk-top__btn" data-act="discovery" aria-label="${t('ember.discoverySettings')}">${skIcon('sk-sliders')}</button>`;
    } else if (tab === 'me') {
      actions.innerHTML = `<button class="sk-top__btn" data-act="settings" aria-label="${t('ember.settings')}">${skIcon('gear')}</button>`;
    }
    page.innerHTML = '';
    page.scrollTop = 0;
    ctx.pages[tab](page);
  }

  sk.querySelector('.sk-tabbar').addEventListener('click', (event) => {
    const button = event.target.closest('.sk-tab');
    if (!button || !Ember.me || !Ember.me.active) return;
    closeAllLayers();
    setTab(button.dataset.tab);
  });

  actions.addEventListener('click', (event) => {
    const button = event.target.closest('[data-act]');
    if (button) ctx.openSettings();
  });

  /* --- Layers: full screens over the tabs (a profile, a conversation, the
     editor). Each slides in from the right, or rises for a profile. --------- */

  function openLayer(build, { from = 'right', className = '' } = {}) {
    const layer = document.createElement('section');
    layer.className = `sk-layer sk-layer--${from} ${className}`;
    layersEl.appendChild(layer);
    const entry = { el: layer, onClose: null };
    state.layers.push(entry);
    build(layer, entry);
    skHydrate(layer);
    if (prefersReducedMotion()) {
      layer.classList.add('is-in');
    } else {
      flushStyles(layer);
      requestAnimationFrame(() => layer.classList.add('is-in'));
    }
    return entry;
  }

  function closeLayer(entry = state.layers[state.layers.length - 1]) {
    if (!entry) return;
    state.layers = state.layers.filter(item => item !== entry);
    if (entry.onClose) entry.onClose();
    const layer = entry.el;
    if (prefersReducedMotion()) {
      layer.remove();
      return;
    }
    layer.classList.remove('is-in');
    afterTransition(layer, () => layer.remove());
  }

  function closeAllLayers() {
    [...state.layers].reverse().forEach(entry => closeLayer(entry));
  }

  /* --- Sheets: a short list of choices, or a yes / no ---------------------- */

  // Resolves with the chosen key, or null for "Annuler".
  function choose(title, options, text = '') {
    return new Promise((resolve) => {
      sheetHost.innerHTML = `
        <div class="sk-scrim"></div>
        <div class="sk-sheet" role="dialog" aria-label="${escapeHtml(title)}">
          <div class="sk-sheet__group">
            <div class="sk-sheet__title"><strong>${escapeHtml(title)}</strong>${text ? `<span>${escapeHtml(text)}</span>` : ''}</div>
            ${options.map(([key, label, tone]) => `<button class="sk-sheet__btn ${tone ? `is-${tone}` : ''}" data-key="${escapeHtml(key)}">${escapeHtml(label)}</button>`).join('')}
          </div>
          <button class="sk-sheet__btn sk-sheet__cancel" data-key="">${t('common.cancel')}</button>
        </div>
      `;
      sheetHost.classList.add('is-open');
      const done = (key) => {
        sheetHost.classList.remove('is-open');
        sheetHost.innerHTML = '';
        resolve(key || null);
      };
      sheetHost.querySelector('.sk-scrim').onclick = () => done(null);
      sheetHost.querySelectorAll('[data-key]').forEach(button => {
        button.onclick = () => done(button.dataset.key);
      });
      const first = sheetHost.querySelector('.sk-sheet__btn');
      if (first) first.focus();
    });
  }

  async function confirmBox(title, text, okLabel, tone = 'danger') {
    return (await choose(title, [['ok', okLabel, tone]], text)) === 'ok';
  }

  Object.assign(ctx, {
    sk, page, state, call, toast, setTab, openLayer, closeLayer, closeAllLayers, choose, confirmBox, pages: {}
  });
}
