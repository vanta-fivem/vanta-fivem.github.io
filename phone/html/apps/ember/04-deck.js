/* The stack of cards and the buttons under it. Used by Accueil (everyone)
   and by each Explorer category. */

function emberDeck(ctx) {
  ctx.mountDeck = mountDeck;

  function mountDeck(host, { category = null } = {}) {
    const deck = { cards: [], top: null, busy: false, loading: false, paused: false, pending: 0 };
    host.innerHTML = `
      <div class="sk-deck">
        <div class="sk-stack"></div>
        <div class="sk-actions">
          <button class="sk-act sk-act--undo" data-act="undo" aria-label="${t('ember.rewind')}">${skIcon('sk-undo')}</button>
          <button class="sk-pill sk-pill--pass" data-act="pass">${skIcon('sk-x')}<span>${t('ember.nope')}</span></button>
          <button class="sk-pill sk-pill--like" data-act="like">${skIcon('sk-ember')}<span>${t('ember.like')}</span></button>
          <button class="sk-act sk-act--super" data-act="super" aria-label="${t('ember.superLike')}">${skIcon('sk-sparkle')}<span class="sk-act__count"></span></button>
        </div>
      </div>
    `;
    const stack = host.querySelector('.sk-stack');
    const bar = host.querySelector('.sk-actions');

    function limits() {
      return (Ember.me && Ember.me.limits) || { superLeft: 0, superPerDay: 0 };
    }

    function updateButtons() {
      const none = !deck.cards.length || deck.paused;
      bar.querySelectorAll('[data-act="pass"], [data-act="like"], [data-act="super"]').forEach(button => { button.disabled = none; });
      const left = limits().superLeft;
      bar.querySelector('.sk-act__count').textContent = left > 0 ? String(left) : '';
      bar.querySelector('[data-act="super"]').setAttribute('aria-label', tn('ember.superLeft', left));
    }

    function message(title, text, button, act) {
      const me = Ember.me && Ember.me.active;
      return `
        <div class="sk-empty">
          <div class="sk-radar ${deck.loading ? 'is-searching' : ''}"><span></span><span></span>${skAvatar(me, 'sk-avatar--xl')}</div>
          <h3>${escapeHtml(title)}</h3>
          <p>${escapeHtml(text)}</p>
          ${button ? `<button class="sk-btn sk-btn--grad" data-empty="${act}">${escapeHtml(button)}</button>` : ''}
        </div>`;
    }

    function render(returning) {
      if (!host.isConnected) return;
      updateButtons();
      deck.top = null;
      if (deck.loading && !deck.cards.length) {
        stack.innerHTML = message(t('ember.searching'), t('ember.searchingText'));
      } else if (deck.paused) {
        stack.innerHTML = message(t('ember.pausedTitle'), t('ember.pausedText'), t('ember.resume'), 'resume');
      } else if (!deck.cards.length) {
        stack.innerHTML = category
          ? message(t('ember.emptyCategory'), t('ember.emptyCategoryText'))
          : message(t('ember.emptyDeck'), t('ember.emptyDeckText'), t('ember.discoverySettings'), 'settings');
      } else {
        // The next card waits under the top one, so the stack reads as a pile.
        stack.innerHTML = deck.cards.slice(0, 2).map(skCardMarkup).reverse().join('');
        const cards = stack.querySelectorAll('.sk-card');
        const topEl = cards[cards.length - 1];
        topEl.classList.add('is-top');
        if (cards.length > 1) cards[0].classList.add('is-next');
        if (returning && !prefersReducedMotion()) topEl.classList.add('is-return');
        deck.top = skAttachCard(topEl, deck.cards[0], {
          onDecide: (kind) => decide(kind),
          onOpen: () => ctx.openProfile(deck.cards[0], { onDecide: (kind) => decide(kind) })
        });
      }
      stack.querySelectorAll('[data-empty]').forEach(button => {
        button.onclick = () => (button.dataset.empty === 'resume' ? resume() : ctx.openSettings());
      });
      skHydrate(stack);
    }

    async function load() {
      deck.loading = true;
      render();
      const res = await ctx.call('ember:feed', { category });
      deck.loading = false;
      deck.paused = !!(res.ok && res.data.paused);
      deck.cards = res.ok ? skList(res.data.profiles) : [];
      render();
    }

    async function decide(kind) {
      if (deck.busy || !deck.cards.length || deck.paused) return;
      if (kind === 'super' && limits().superLeft < 1) {
        if (deck.top) deck.top.springBack();
        ctx.toast(t('ember.noSuperLeft', { n: limits().superPerDay }));
        return;
      }
      const profile = deck.cards[0];
      deck.busy = true;
      await skFling(deck.top, kind);
      deck.cards.shift();
      deck.busy = false;
      if (kind === 'super') limits().superLeft -= 1;
      render();

      deck.pending += 1;
      const res = await ctx.call('ember:swipe', { id: profile.id, kind });
      deck.pending -= 1;
      if (!res.ok) {
        // Refused before it counted (no Coup de coeur left): the card comes back.
        if (kind === 'super') {
          limits().superLeft = 0;
          deck.cards.unshift(profile);
          render(true);
        }
        return;
      }
      if (res.data.matched && res.data.match) ctx.showMatch(profile, res.data.match);
      // A like answered, a new match: the tab counts move.
      if (kind !== 'pass') refreshBadges();
      // Asked again only once every answer is in, or a card could come twice.
      if (!deck.cards.length && !deck.pending && host.isConnected) load();
    }

    async function rewind() {
      if (deck.busy || deck.pending) return;
      deck.busy = true;
      const res = await ctx.call('ember:rewind');
      deck.busy = false;
      if (!res.ok) return;
      if (res.data.kind === 'super') limits().superLeft += 1;
      const profile = res.data.profile;
      if (!profile) {
        ctx.toast(t('ember.rewindGone'));
        render();
        return;
      }
      deck.cards = [profile, ...deck.cards.filter(item => item.id !== profile.id)];
      render(true);
    }

    async function resume() {
      const res = await ctx.call('ember:settings', { paused: false });
      if (!res.ok) return;
      ctx.setMe(res.data);
      load();
    }

    bar.addEventListener('click', (event) => {
      const button = event.target.closest('[data-act]');
      if (!button || button.disabled) return;
      const act = button.dataset.act;
      if (act === 'undo') rewind();
      else decide(act);
    });

    load();
    return { reload: load };
  }
}
