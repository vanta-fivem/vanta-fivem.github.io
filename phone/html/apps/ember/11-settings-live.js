/* Reglages: who to see (gender, age range), pausing the profile, deleting it.
   And what arrives live while Ember is open. */

function emberSettings(ctx) {
  ctx.openSettings = openSettings;

  function openSettings() {
    const me = Ember.me.active;
    const form = { show: me.show || 'all', ageMin: me.ageMin || 18, ageMax: me.ageMax || 99, paused: !!me.paused };

    ctx.openLayer((layer, entry) => {
      layer.innerHTML = `
        <div class="sk-editor">
          <header class="sk-bar">
            <button class="sk-bar__btn" data-act="back" aria-label="${t('common.back')}">${skIcon('chevron-left')}</button>
            <strong>${t('ember.settings')}</strong>
            <button class="sk-bar__done" data-act="save">OK</button>
          </header>
          <div class="sk-editor__scroll">
            <h2 class="sk-group-title">${t('ember.discovery')}</h2>
            <div class="sk-group">
              <div class="sk-group__row"><span>${t('ember.field.showMe')}</span></div>
              <div class="sk-segment">${Object.entries(SK_SHOW).map(([key, label]) => `<button type="button" data-show="${key}" aria-pressed="false">${label}</button>`).join('')}</div>
              <div class="sk-group__row"><span>${t('ember.field.ageRange')}</span><strong class="sk-age-label"></strong></div>
              <label class="sk-range"><span>${t('ember.field.ageFrom')}</span><input type="range" min="18" max="99" data-f="ageMin" value="${form.ageMin}" aria-label="${t('ember.field.ageMin')}"></label>
              <label class="sk-range"><span>${t('ember.field.ageTo')}</span><input type="range" min="18" max="99" data-f="ageMax" value="${form.ageMax}" aria-label="${t('ember.field.ageMax')}"></label>
            </div>
            <h2 class="sk-group-title">${t('ember.myProfile')}</h2>
            <div class="sk-group">
              <label class="sk-group__row sk-toggle">
                <span><strong>${t('ember.pause')}</strong><small>${t('ember.pauseHint')}</small></span>
                <input type="checkbox" class="sk-switch" data-f="paused" ${form.paused ? 'checked' : ''}>
              </label>
            </div>
            <button class="sk-btn sk-btn--danger sk-btn--wide" data-act="delete">${t('ember.deleteProfileOf', { name: escapeHtml(me.name) })}</button>
            <p class="sk-hint sk-hint--center">${t('ember.tagline')}</p>
          </div>
        </div>
      `;

      const ageMin = layer.querySelector('[data-f="ageMin"]');
      const ageMax = layer.querySelector('[data-f="ageMax"]');

      function paint() {
        layer.querySelectorAll('[data-show]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.show === form.show)));
        layer.querySelector('.sk-age-label').textContent = t('ember.ageLabel', { min: form.ageMin, max: `${form.ageMax}${form.ageMax >= 99 ? '+' : ''}` });
      }

      // The two ends cannot cross: moving one pushes the other.
      layer.addEventListener('input', (event) => {
        if (event.target === ageMin) {
          form.ageMin = Number(ageMin.value);
          if (form.ageMin > form.ageMax) ageMax.value = form.ageMax = form.ageMin;
        }
        if (event.target === ageMax) {
          form.ageMax = Number(ageMax.value);
          if (form.ageMax < form.ageMin) ageMin.value = form.ageMin = form.ageMax;
        }
        if (event.target.dataset.f === 'paused') form.paused = event.target.checked;
        paint();
      });

      layer.addEventListener('click', async (event) => {
        const button = event.target.closest('button');
        if (!button) return;
        if (button.dataset.show) {
          form.show = button.dataset.show;
          paint();
        }
        const act = button.dataset.act;
        if (act === 'back') ctx.closeLayer(entry);
        if (act === 'save') {
          const res = await ctx.call('ember:settings', form);
          if (!res.ok) return;
          ctx.setMe(res.data);
          ctx.closeLayer(entry);
          ctx.refreshPage();
          ctx.toast(t(form.paused ? 'ember.paused' : 'ember.settingsSaved'));
        }
        if (act === 'delete') {
          const ok = await ctx.confirmBox(t('ember.deleteConfirm', { name: me.name }),
            t('ember.deleteText'), t('ember.deleteProfile'));
          if (!ok) return;
          const res = await ctx.call('ember:deleteProfile', { id: me.id });
          if (!res.ok) return;
          ctx.setMe(res.data);
          ctx.closeAllLayers();
          ctx.toast(t('ember.deleted'));
          ctx.loadMe('home');
        }
      });

      paint();
    });
  }
}

function emberLive(ctx) {
  ctx.onLive = (data) => {
    const me = Ember.me && Ember.me.active;
    // Meant for another profile of this phone: only the badges move.
    if (!me || Number(data.profile) !== me.id) return;
    const chat = ctx.chat && ctx.chat.matchId === Number(data.match) ? ctx.chat : null;

    if (data.type === 'message' && chat && data.message) chat.add(data.message);
    if (data.type === 'read' && chat) chat.seen();
    if (data.type === 'unmatch' && chat) {
      chat.close();
      ctx.toast(t('ember.theyUnmatched', { name: chat.profile.name }));
    }
    // The list on screen follows, unless something is open over it.
    const listed = ctx.state.tab === 'likes' || ctx.state.tab === 'messages';
    if (listed && !ctx.state.layers.length && data.type !== 'read') ctx.refreshPage();
  };
}

// The pink counts on the Likes and Messages tabs, from the phone's badges
// (main.js keeps them current).
function applyEmberBadges() {
  const badges = (typeof Phone !== 'undefined' && Phone.state.badges) || {};
  setBadge(document.querySelector('.sk-tabbar [data-tab="likes"]'), badges.emberLikes || 0, 'sk-tabbadge');
  setBadge(document.querySelector('.sk-tabbar [data-tab="messages"]'), badges.emberMessages || 0, 'sk-tabbadge');
}
