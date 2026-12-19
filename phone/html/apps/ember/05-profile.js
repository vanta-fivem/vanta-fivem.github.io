/* A whole profile, risen over the cards: every photo, the facts, the bio, the
   interests (shared ones highlighted), and Signaler / Bloquer at the bottom.
   And the "C'est un match !" screen. */

function emberProfileView(ctx) {
  Object.assign(ctx, { openProfile, showMatch, reportProfile, blockProfile });

  // options: onDecide(kind) shows Passer / Coup de coeur / J'aime at the bottom;
  // preview is my own profile as others see it (no report, no buttons).
  function openProfile(profile, { onDecide = null, preview = false } = {}) {
    const photos = skList(profile.photos);
    const facts = [
      profile.job && ['briefcase', profile.job],
      profile.height && ['sk-height', `${Number(profile.height)} cm`],
      SK_ZODIAC[profile.zodiac] && ['sk-moon', SK_ZODIAC[profile.zodiac]],
      SK_GENDER[profile.gender] && ['sk-user', SK_GENDER[profile.gender]]
    ].filter(Boolean);
    const chips = skInterestChips(profile);

    ctx.openLayer((layer, entry) => {
      layer.innerHTML = `
        <div class="sk-profile">
          <div class="sk-profile__scroll">
            <div class="sk-profile__photo" style="${skTint(profile)}"${photos[0] ? ` data-pic="${Number(photos[0])}" data-size="image"` : ''}>${photos[0] ? '' : `<span class="sk-card__letter">${escapeHtml(skInitial(profile.name))}</span>`}</div>
            ${photos.length > 1 ? `<div class="sk-card__bars sk-profile__bars">${photos.map((_, i) => `<span class="${i === 0 ? 'is-on' : ''}"></span>`).join('')}</div>` : ''}
            <button class="sk-profile__close" data-act="close" aria-label="${t('ember.closeProfile')}">${skIcon('chevron-left')}</button>
            <div class="sk-profile__body">
              ${profile.superLiked ? `<span class="sk-card__super">${skIcon('sk-sparkle')}${t('ember.superLikedYou')}</span>` : ''}
              <h1>${escapeHtml(profile.name)} <span>${Number(profile.age) || ''}</span>${skVerified(profile)}</h1>
              ${skOnline(profile)}
              ${facts.length ? `<ul class="sk-facts">${facts.map(([icon, text]) => `<li>${skIcon(icon)}${escapeHtml(text)}</li>`).join('')}</ul>` : ''}
              ${SK_LOOKING[profile.looking] ? `<section class="sk-block"><h2>${t('ember.lookingFor')}</h2><p class="sk-looking">${skIcon('sk-search')}${escapeHtml(SK_LOOKING[profile.looking])}</p></section>` : ''}
              ${profile.bio ? `<section class="sk-block"><h2>${t('ember.about')}</h2><p class="sk-bio">${escapeHtml(profile.bio)}</p></section>` : ''}
              ${chips ? `<section class="sk-block"><h2>${t('ember.interests')}</h2><div class="sk-chips">${chips}</div></section>` : ''}
              ${preview ? '' : `
                <div class="sk-profile__safety">
                  <button class="sk-link" data-act="report">${skIcon('bx-flag')}${t('ember.reportName', { name: escapeHtml(profile.name) })}</button>
                  <button class="sk-link" data-act="block">${skIcon('bx-block')}${t('ember.blockName', { name: escapeHtml(profile.name) })}</button>
                </div>`}
            </div>
          </div>
          ${onDecide ? `
            <div class="sk-actions sk-actions--float">
              <button class="sk-pill sk-pill--pass" data-decide="pass">${skIcon('sk-x')}<span>${t('ember.nope')}</span></button>
              <button class="sk-act sk-act--super" data-decide="super" aria-label="${t('ember.superLike')}">${skIcon('sk-sparkle')}</button>
              <button class="sk-pill sk-pill--like" data-decide="like">${skIcon('sk-ember')}<span>${t('ember.like')}</span></button>
            </div>` : ''}
        </div>
      `;

      // Tapping the photo goes through them, as on a card.
      let index = 0;
      const photoEl = layer.querySelector('.sk-profile__photo');
      photoEl.addEventListener('click', (event) => {
        if (photos.length < 2) return;
        const rect = photoEl.getBoundingClientRect();
        index = Math.max(0, Math.min(photos.length - 1, index + (event.clientX - rect.left < rect.width / 2 ? -1 : 1)));
        photoEl.dataset.pic = photos[index];
        skHydrate(layer);
        layer.querySelectorAll('.sk-profile__bars span').forEach((bar, n) => bar.classList.toggle('is-on', n === index));
      });

      layer.addEventListener('click', async (event) => {
        const button = event.target.closest('[data-act], [data-decide]');
        if (!button) return;
        if (button.dataset.decide) {
          ctx.closeLayer(entry);
          onDecide(button.dataset.decide);
        } else if (button.dataset.act === 'close') {
          ctx.closeLayer(entry);
        } else if (button.dataset.act === 'report') {
          if (await reportProfile(profile)) ctx.closeLayer(entry);
        } else if (button.dataset.act === 'block') {
          if (await blockProfile(profile)) ctx.closeLayer(entry);
        }
      });
    }, { from: 'bottom' });
  }

  async function reportProfile(profile) {
    const reason = await ctx.choose(t('ember.reportName', { name: profile.name }), Object.entries(SK_REASONS), t('ember.reportHint'));
    if (!reason) return false;
    const res = await ctx.call('ember:report', { id: profile.id, reason });
    if (res.ok) ctx.toast(t('ember.reported'));
    return res.ok;
  }

  async function blockProfile(profile) {
    const ok = await ctx.confirmBox(t('ember.blockConfirm', { name: profile.name }), t('ember.blockText'), t('ember.block'));
    if (!ok) return false;
    const res = await ctx.call('ember:block', { id: profile.id });
    if (!res.ok) return false;
    ctx.toast(t('ember.blocked', { name: profile.name }));
    ctx.refreshPage();
    return true;
  }

  // Both liked each other: their photo behind, both faces, and a first message
  // that can be sent from right here.
  function showMatch(profile, match) {
    const me = Ember.me && Ember.me.active;
    const cover = skList(profile.photos)[0];
    ctx.openLayer((layer, entry) => {
      layer.innerHTML = `
        <div class="sk-match">
          <div class="sk-match__bg" style="${skTint(profile)}"${cover ? ` data-pic="${Number(cover)}" data-size="image"` : ''}></div>
          <div class="sk-match__content">
            <h1 class="sk-match__title">${t('ember.matchTitle')}<span>${t('ember.matchTitleBig')}</span></h1>
            <p>${t('ember.matchText', { name: escapeHtml(profile.name) })}</p>
            <div class="sk-match__pair">${skAvatar(me, 'sk-avatar--xxl')}${skAvatar(profile, 'sk-avatar--xxl')}</div>
            <form class="sk-match__send">
              <input maxlength="1000" placeholder="${t('ember.sayHi', { name: escapeHtml(profile.name) })}" aria-label="${t('ember.firstMessage')}">
              <button type="submit" class="sk-match__go">${t('common.send')}</button>
            </form>
            <button class="sk-match__keep" data-act="keep">${t('ember.keepSwiping')}</button>
          </div>
        </div>
      `;
      layer.querySelector('[data-act="keep"]').onclick = () => ctx.closeLayer(entry);
      layer.querySelector('form').onsubmit = async (event) => {
        event.preventDefault();
        const input = layer.querySelector('input');
        const text = input.value.trim();
        if (!text) return input.focus();
        const res = await ctx.call('ember:send', { match: match.id, content: text });
        if (!res.ok) return;
        ctx.closeLayer(entry);
        ctx.toast(t('ember.messageSent', { name: profile.name }));
      };
    }, { from: 'fade', className: 'sk-layer--match' });
  }
}
