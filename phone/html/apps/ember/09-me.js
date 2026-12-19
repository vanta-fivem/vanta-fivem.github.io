/* Who I am on Ember: the profile in use, its Boost and Coups de coeur, the other
   profiles on this phone. And the screens before any of it - the welcome
   with "Creer mon profil", airplane mode, a banned profile. */

function emberMe(ctx) {
  Object.assign(ctx, { setMe, loadMe, showBlocked, refreshPage, boost });

  function setMe(data) {
    Ember.me = data || { profiles: [] };
    Ember.me.profiles = skList(Ember.me.profiles);
    const limits = Ember.me.limits || {};
    // Seconds from the server, turned into moments on this clock.
    Ember.me.boostUntil = Date.now() + (limits.boostLeft || 0) * 1000;
    Ember.me.boostReadyAt = Date.now() + (limits.boostReadyIn || 0) * 1000;
  }

  async function loadMe(tab) {
    const res = await ctx.call('ember:me');
    if (!res.ok) return;
    setMe(res.data);
    if (!Ember.me.active) return showWelcome();
    ctx.sk.classList.remove('is-bare');
    ctx.setTab(tab || ctx.state.tab || 'home');
    refreshBadges();
  }

  function refreshPage() {
    if (Ember.me && Ember.me.active) ctx.setTab(ctx.state.tab);
  }

  // No tab bar, the whole screen: before a profile exists, or when Ember
  // cannot be used.
  function bare(markup) {
    ctx.closeAllLayers();
    ctx.sk.classList.add('is-bare');
    ctx.page.innerHTML = markup;
  }

  function showWelcome() {
    bare(`
      <div class="sk-welcome">
        <div class="sk-welcome__logo">${skIcon('sk-logo')}</div>
        <h1>ember</h1>
        <p>${t('ember.welcome')}</p>
        <button class="sk-btn sk-btn--light" data-act="create">${t('ember.createProfile')}</button>
        <small>${t('ember.welcomeRules')}</small>
      </div>
    `);
    ctx.page.querySelector('[data-act="create"]').onclick = () => ctx.openEditor({ create: true });
  }

  function showBlocked(kind) {
    const banned = kind === 'banned';
    const others = skList(Ember.me && Ember.me.profiles).filter(profile => !profile.active && !profile.banned);
    bare(`
      <div class="sk-blocked">
        <div class="sk-empty__icon">${skIcon(banned ? 'sk-shield' : 'airplane')}</div>
        <h3>${t(banned ? 'ember.bannedTitle' : 'ember.offlineTitle')}</h3>
        <p>${t(banned ? 'ember.bannedText' : 'ember.offlineText')}</p>
        ${banned ? `
          ${others.map(profile => `<button class="sk-btn sk-btn--line" data-switch="${Number(profile.id)}">${t('ember.useName', { name: escapeHtml(profile.name) })}</button>`).join('')}
          <button class="sk-btn sk-btn--grad" data-act="create">${t('ember.createAnother')}</button>` : `<button class="sk-btn sk-btn--line" data-act="retry">${t('ember.retry')}</button>`}
      </div>
    `);
    ctx.page.querySelectorAll('[data-switch]').forEach(button => { button.onclick = () => switchTo(Number(button.dataset.switch)); });
    const create = ctx.page.querySelector('[data-act="create"]');
    if (create) create.onclick = () => ctx.openEditor({ create: true });
    const retry = ctx.page.querySelector('[data-act="retry"]');
    if (retry) retry.onclick = () => loadMe('home');
  }

  async function switchTo(id) {
    const res = await ctx.call('ember:switch', { id });
    if (!res.ok) return;
    setMe(res.data);
    ctx.closeAllLayers();
    ctx.toast(t('ember.switched', { name: Ember.me.active.name }));
    loadMe('home');
  }
  ctx.switchTo = switchTo;

  // How complete a profile is, to nudge for more.
  function completion(me) {
    const photos = skList(me.photos).length;
    let done = 10;
    if (photos >= 1) done += 15;
    if (photos >= 3) done += 15;
    if (me.bio) done += 15;
    if (skList(me.interests).length >= 3) done += 15;
    if (me.job) done += 10;
    if (me.looking) done += 10;
    if (me.height) done += 5;
    if (me.zodiac) done += 5;
    return done;
  }

  async function boost() {
    const me = Ember.me;
    if (me.boostUntil > Date.now()) {
      ctx.toast(t('ember.boostRunning', { n: Math.ceil((me.boostUntil - Date.now()) / 60000) }));
      return false;
    }
    if (me.boostReadyAt > Date.now()) {
      ctx.toast(t('ember.boostNext', { n: Math.ceil((me.boostReadyAt - Date.now()) / 3600000) }));
      return false;
    }
    const ok = await ctx.confirmBox(t('ember.boostConfirm'),
      t('ember.boostText', { n: me.limits.boostMinutes }), t('ember.boostButton'), 'boost');
    if (!ok) return false;
    const res = await ctx.call('ember:boost');
    if (!res.ok) return false;
    setMe(res.data);
    ctx.toast(t('ember.boosted'));
    return true;
  }

  ctx.pages.me = (page) => {
    const me = Ember.me.active;
    const limits = Ember.me.limits || {};
    const pct = completion(me);
    const boosting = Ember.me.boostUntil > Date.now();
    page.innerHTML = `
      <div class="sk-scroll sk-me">
        <div class="sk-me__head">
          <button class="sk-me__pic" data-act="preview" style="--done:${pct * 3.6}deg" aria-label="${t('ember.previewMe')}">${skAvatar(me, 'sk-avatar--hero')}<span class="sk-me__pct">${t('ember.percent', { n: pct })}</span></button>
          <h1>${escapeHtml(me.name)}, ${Number(me.age)}${skVerified(me)}</h1>
          <p class="sk-me__done">${pct < 100 ? t('ember.completion', { n: pct }) : t('ember.complete')}${me.paused ? ` ${t('ember.paused')}` : ''}</p>
          <div class="sk-me__buttons">
            <button class="sk-round" data-act="settings">${skIcon('gear')}<span>${t('ember.settings')}</span></button>
            <button class="sk-round sk-round--main" data-act="edit">${skIcon('pencil')}<span>${t('ember.edit')}</span></button>
            <button class="sk-round" data-act="preview">${skIcon('sk-user')}<span>${t('ember.preview')}</span></button>
          </div>
        </div>
        <div class="sk-perks">
          <button class="sk-perk sk-perk--boost ${boosting ? 'is-on' : ''}" data-act="boost">
            ${skIcon('sk-bolt')}<strong>${boosting ? t('ember.boostOn') : 'Boost'}</strong>
            <small>${boosting ? t('ember.boostLeft', { n: Math.ceil((Ember.me.boostUntil - Date.now()) / 60000) }) : t('ember.boostFor', { n: limits.boostMinutes || 30 })}</small>
          </button>
          <div class="sk-perk sk-perk--super">
            ${skIcon('sk-sparkle')}<strong>${tn('ember.superLikes', Number(limits.superLeft) || 0)}</strong>
            <small>${t('ember.superOf', { n: Number(limits.superPerDay) || 0 })}</small>
          </div>
        </div>
        <h2 class="sk-section">${t('ember.phoneProfiles')}</h2>
        <ul class="sk-list">
          ${Ember.me.profiles.map(profile => `
            <li class="sk-list__row">
              ${skAvatar({ name: profile.name, photos: profile.photo ? [profile.photo] : [] }, 'sk-avatar--md')}
              <span class="sk-list__main"><strong>${escapeHtml(profile.name)}, ${Number(profile.age)}</strong>${profile.banned ? `<small class="is-danger">${t('ember.banned')}</small>` : ''}</span>
              ${profile.active ? `<span class="sk-tag">${t('ember.inUse')}</span>` : `<button class="sk-btn sk-btn--small" data-switch="${Number(profile.id)}">${t('ember.use')}</button>`}
            </li>`).join('')}
        </ul>
        <button class="sk-btn sk-btn--line sk-btn--wide" data-act="new">${skIcon('sk-plus')}${t('ember.createAnother')}</button>
      </div>
    `;
    skHydrate(page);
    page.querySelector('.sk-me').addEventListener('click', async (event) => {
      const button = event.target.closest('[data-act], [data-switch]');
      if (!button) return;
      if (button.dataset.switch) return switchTo(Number(button.dataset.switch));
      const act = button.dataset.act;
      if (act === 'settings') ctx.openSettings();
      if (act === 'edit') ctx.openEditor({});
      if (act === 'preview') ctx.openProfile(Ember.me.active, { preview: true });
      if (act === 'new') ctx.openEditor({ create: true });
      if (act === 'boost' && await boost()) refreshPage();
    });
  };
}
