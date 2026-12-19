/* Annonces: the newest announcements of the businesses, the police, the EMS
   and the government (server/requests/20-announces.lua), the newest first,
   sorted by heading. A player whose job is on duty writes one from here; it
   reaches every phone as a notification, and this list redraws when one
   arrives while it is open. */

registerIcons(`
  <symbol id="icon-megaphone" viewBox="0 0 24 24"><path fill="currentColor" d="M3.5 9.6A1.6 1.6 0 0 1 5.1 8H8l7.4-3.7a1 1 0 0 1 1.4.9v13.6a1 1 0 0 1-1.4.9L8 16H5.1a1.6 1.6 0 0 1-1.6-1.6Z"/><path fill="currentColor" d="M6.6 16.6h2.6l1.3 3.4a.9.9 0 0 1-.8 1.2H8.6a1 1 0 0 1-.9-.6Z"/><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" d="M19.2 9.6a3.4 3.4 0 0 1 0 4.8"/></symbol>
  <symbol id="icon-shield" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.6 19.4 5.4v5.8c0 4.8-3.1 8.6-7.4 10.2-4.3-1.6-7.4-5.4-7.4-10.2V5.4Z"/></symbol>
  <symbol id="icon-cross" viewBox="0 0 24 24"><path fill="currentColor" d="M9.4 3.5h5.2v5.9h5.9v5.2h-5.9v5.9H9.4v-5.9H3.5V9.4h5.9Z"/></symbol>
  <symbol id="icon-columns" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.8 21 7.6V9H3V7.6ZM4.6 10.4h2.6v7H4.6Zm6.1 0h2.6v7h-2.6Zm6.1 0h2.6v7h-2.6ZM3 18.6h18v2.2H3Z"/></symbol>
`);

// Each heading, its sign and its colour (css/58-announces.css).
const ANNOUNCE_KINDS = {
  business: 'briefcase',
  police: 'shield',
  ems: 'cross',
  government: 'columns'
};

// The open app, told when an announcement arrives while it is on screen.
const Announces = { live: null };

registerPhoneApp('announces', {
  icon: 'announces',

  onPush() {
    if (Announces.live) Announces.live();
  },

  render(root) {
    root.innerHTML = `
      <div class="ios-app ann-app">
        <div class="ios-large-title"><span>${t('app.announces')}</span></div>
        <div class="ann-filters" role="tablist" aria-label="${t('app.announces')}"></div>
        <div class="ann-list" aria-busy="true"></div>
        <div class="ann-panel"></div>
      </div>
    `;
    const title = root.querySelector('.ios-large-title');
    const filters = root.querySelector('.ann-filters');
    const list = root.querySelector('.ann-list');
    const panel = root.querySelector('.ann-panel');
    const state = { items: [], kind: 'all', as: false, max: 200 };

    const kinds = ['all', ...Object.keys(ANNOUNCE_KINDS)];
    filters.innerHTML = kinds.map(kind => `
      <button role="tab" data-kind="${kind}" class="ann-chip${kind === state.kind ? ' active' : ''}" aria-selected="${kind === state.kind}">
        ${t(kind === 'all' ? 'announces.all' : `announces.cat.${kind}`)}
      </button>`).join('');
    filters.onclick = (event) => {
      const chip = event.target.closest('[data-kind]');
      if (!chip || chip.dataset.kind === state.kind) return;
      state.kind = chip.dataset.kind;
      filters.querySelectorAll('[data-kind]').forEach(other => {
        other.classList.toggle('active', other === chip);
        other.setAttribute('aria-selected', String(other === chip));
      });
      draw();
    };

    function card(item) {
      const kind = ANNOUNCE_KINDS[item.category] ? item.category : 'business';
      const at = (Number(item.ts) || 0) * 1000;
      return `
        <article class="ann-card ann-card--${kind}">
          <header class="ann-card__head">
            <span class="ann-card__badge"><svg class="i" viewBox="0 0 24 24"><use href="#icon-${ANNOUNCE_KINDS[kind]}"></use></svg></span>
            <span class="ann-card__who">
              <strong>${escapeHtml(item.label || '')}</strong>
              <small>${t(`announces.cat.${kind}`)} · <time data-at="${at}">${notifAgo(at)}</time></small>
            </span>
          </header>
          <p class="ann-card__text">${escapeHtml(item.body || '')}</p>
        </article>`;
    }

    function draw() {
      const shown = state.items.filter(item => state.kind === 'all' || (ANNOUNCE_KINDS[item.category] ? item.category : 'business') === state.kind);
      list.removeAttribute('aria-busy');
      if (!shown.length) {
        list.innerHTML = `
          <div class="ios-empty tall">
            <svg class="i empty-glyph" viewBox="0 0 24 24"><use href="#icon-megaphone"></use></svg>
            <strong>${t(state.items.length ? 'announces.noneHere' : 'announces.none')}</strong>
            ${state.items.length ? '' : `<span>${t('announces.noneHint')}</span>`}
          </div>`;
        return;
      }
      list.innerHTML = shown.map(card).join('');
    }

    // The new button only for a player who can post (a job, on duty).
    function drawTitle() {
      let button = title.querySelector('.ann-new');
      if (!state.as) { if (button) button.remove(); return; }
      if (button) return;
      button = Object.assign(document.createElement('button'), { className: 'ios-circle-btn ann-new' });
      button.setAttribute('aria-label', t('announces.new'));
      button.innerHTML = '<svg class="i" viewBox="0 0 24 24"><use href="#icon-pencil"></use></svg>';
      button.onclick = compose;
      title.appendChild(button);
    }

    async function load() {
      const res = await nuiRequest('announces:list');
      if (!root.isConnected) return;
      const data = res.ok && res.data ? res.data : {};
      state.items = Array.isArray(data.items) ? data.items : [];
      state.as = data.as || false;
      state.max = Number(data.max) || 200;
      drawTitle();
      draw();
    }

    function compose() {
      presentSheet(panel, () => {
        panel.innerHTML = `
          <div class="ios-sheet ann-sheet" role="dialog" aria-label="${t('announces.new')}">
            <div class="ios-sheet__bar"></div>
            <div class="ios-large-title compact">${t('announces.new')}</div>
            <p class="ann-sheet__as">${escapeHtml(t('announces.as', { label: state.as }))}</p>
            <textarea class="ann-sheet__text" maxlength="${state.max}" placeholder="${t('announces.placeholder')}" aria-label="${t('announces.new')}"></textarea>
            <div class="ann-sheet__foot"><small class="ann-sheet__left">0 / ${state.max}</small><p class="ann-sheet__error" role="alert"></p></div>
            <div class="ann-sheet__actions">
              <button class="ann-sheet__btn" data-act="cancel">${t('common.cancel')}</button>
              <button class="ann-sheet__btn primary" data-act="post" disabled>${t('announces.publish')}</button>
            </div>
          </div>`;
        const text = panel.querySelector('.ann-sheet__text');
        const left = panel.querySelector('.ann-sheet__left');
        const error = panel.querySelector('.ann-sheet__error');
        const send = panel.querySelector('[data-act="post"]');
        text.oninput = () => {
          left.textContent = `${text.value.length} / ${state.max}`;
          error.textContent = '';
          send.disabled = !text.value.trim();
        };
        panel.querySelector('[data-act="cancel"]').onclick = () => dismissSheet(panel);
        send.onclick = async () => {
          send.disabled = true;
          const res = await nuiRequest('announces:post', { text: text.value });
          if (!res.ok) {
            error.textContent = res.error || t('announces.error.failed');
            send.disabled = false;
            return;
          }
          // Its own banner, rung on every phone, says it went out.
          dismissSheet(panel);
          load();
        };
        setTimeout(() => text.focus(), 60);
      });
    }

    Announces.live = load;
    // The times ("il y a 3 min") move on while the list stays open.
    const clock = setInterval(() => {
      list.querySelectorAll('time[data-at]').forEach(el => { el.textContent = notifAgo(Number(el.dataset.at)); });
    }, 30000);
    onAppTeardown(() => {
      Announces.live = null;
      clearInterval(clock);
    });
    load();
  }
});
