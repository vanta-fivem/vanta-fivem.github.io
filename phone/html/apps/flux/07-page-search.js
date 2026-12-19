function fluxPageSearch(ctx) {
  const { fab, call, makePage, rootHeader, subHeader } = ctx;
  Object.assign(ctx, { pageFollows, pageSearch, pageNotifications });
  /* Who follows an account, and whom it follows. */
  function pageFollows(id, kind) {
    const account = bxAccount(id) || {};
    const page = makePage('bx-page--follows', `
      ${subHeader(escapeHtml(account.name || ''), `@${escapeHtml(account.handle || '')}`)}
      <div class="bx-tabs" role="tablist">
        <button role="tab" data-act="follows-tab" data-tab="followers">${t('flux.followersTab')}</button>
        <button role="tab" data-act="follows-tab" data-tab="following">${t('flux.followingTab')}</button>
      </div>
      <div class="bx-scroll"><div class="bx-list">${bxLoading()}</div></div>
    `, { kind });
    const list = page.el.querySelector('.bx-list');

    page.load = async () => {
      page.el.querySelectorAll('.bx-tabs [data-tab]').forEach(button => {
        const on = button.dataset.tab === page.kind;
        button.classList.toggle('is-active', on);
        button.setAttribute('aria-selected', String(on));
      });
      const wanted = page.kind;
      const res = await call('flux:follows', { id, kind: wanted });
      if (!res.ok || wanted !== page.kind) return;
      bxAbsorb(res.data);
      const people = bxList(res.data.people);
      list.innerHTML = people.map(bxPersonHtml).join('') || (wanted === 'followers'
        ? bxEmpty(t('flux.noFollowers'), t('flux.noFollowersHint'))
        : bxEmpty(t('flux.noFollowing'), t('flux.noFollowingHint')));
      bxHydrate(list);
    };
    return page;
  }

  /* Search: trends and suggestions until something is typed. */
  function pageSearch(query = '', isRoot = false) {
    const page = makePage('bx-page--search', `
      <header class="bx-head bx-head--search">
        ${isRoot
          ? `<button class="bx-head__me" data-act="drawer" aria-label="${t('flux.openMenu')}">${bxAvatar(bxMe(), 'sm')}</button>`
          : `<button class="bx-head__back" data-act="back" aria-label="${t('flux.back')}">${bxIcon('bx-back')}</button>`}
        <label class="bx-searchbox">${bxIcon('bx-search')}<input type="search" placeholder="${t('flux.search')}" aria-label="${t('flux.searchFlux')}" value="${escapeHtml(query)}" maxlength="60"></label>
      </header>
      <div class="bx-scroll"><div class="bx-results">${bxLoading()}</div></div>
    `, { fab: isRoot ? 'post' : null });
    const input = page.el.querySelector('input');
    const results = page.el.querySelector('.bx-results');
    let timer = null;
    let asked = 0;

    async function explore() {
      const ticket = ++asked;
      results.innerHTML = bxLoading();
      const res = await call('flux:explore');
      if (!res.ok || ticket !== asked) return;
      bxAbsorb({ people: res.data.suggested });
      const trends = bxList(res.data.trends);
      const people = bxList(res.data.suggested);
      results.innerHTML = `
        <h3 class="bx-section">${t('flux.trends')}</h3>
        ${trends.length ? trends.map((trend, index) => `
          <button class="bx-trend" data-act="tag" data-tag="${escapeHtml(trend.tag)}">
            <small>${t('flux.trendIn', { n: index + 1 })}</small>
            <strong>#${escapeHtml(trend.tag)}</strong>
            <small>${bxCount(trend.count)} ${tn('flux.posts', trend.count)}</small>
          </button>`).join('') : `<p class="bx-note">${t('flux.noTrends')}</p>`}
        ${people.length ? `<h3 class="bx-section">${t('flux.suggestions')}</h3>${people.map(bxPersonHtml).join('')}` : ''}
      `;
      bxHydrate(results);
    }

    async function search(text) {
      const ticket = ++asked;
      results.innerHTML = bxLoading();
      const res = await call('flux:search', { q: text });
      if (!res.ok || ticket !== asked) return;
      bxAbsorb(res.data);
      const people = bxList(res.data.people);
      const posts = bxList(res.data.items).map(item => bxPostHtml(Flux.posts[item.id])).join('');
      results.innerHTML = `
        ${people.length ? `<h3 class="bx-section">${t('flux.people')}</h3>${people.slice(0, 3).map(bxPersonHtml).join('')}` : ''}
        ${posts ? `<h3 class="bx-section">${t('flux.postsSection')}</h3>${posts}` : ''}
        ${!people.length && !posts ? bxEmpty(t('flux.noResults', { q: text }), t('flux.noResultsHint')) : ''}
      `;
      bxHydrate(results);
    }

    page.load = () => {
      const text = input.value.trim();
      return text ? search(text) : explore();
    };

    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(page.load, 350);
    });
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      clearTimeout(timer);
      page.load();
    });
    page.dispose = () => clearTimeout(timer);
    return page;
  }

  /* Notifications: everything, or only what speaks to you. */
  function pageNotifications() {
    const page = makePage('bx-page--notifs', `
      ${rootHeader(t('flux.tab.notifications'))}
      <div class="bx-tabs" role="tablist">
        <button role="tab" data-act="notif-tab" data-tab="all">${t('flux.notifAll')}</button>
        <button role="tab" data-act="notif-tab" data-tab="mentions">${t('flux.notifMentions')}</button>
      </div>
      <div class="bx-scroll"><div class="bx-list">${bxLoading()}</div></div>
    `, { fab: 'post', notifTab: 'all' });
    const list = page.el.querySelector('.bx-list');

    const VERBS = {
      like: [t('flux.notif.likeOne'), t('flux.notif.likeMany'), 'bx-heart-fill'],
      repost: [t('flux.notif.repostOne'), t('flux.notif.repostMany'), 'bx-repost'],
      follow: [t('flux.notif.followOne'), t('flux.notif.followMany'), 'bx-user-fill']
    };

    // Likes on one post come together, as do new followers.
    function grouped(items) {
      const groups = [];
      const byKey = new Map();
      items.forEach(item => {
        if (!VERBS[item.kind]) {
          groups.push(item);
          return;
        }
        const key = item.kind === 'follow' ? 'follow' : `${item.kind}:${item.post}`;
        const group = byKey.get(key);
        if (group) {
          if (!group.actors.includes(item.actor)) group.actors.push(item.actor);
          group.seen = group.seen && item.seen;
          return;
        }
        const fresh = { ...item, actors: [item.actor] };
        byKey.set(key, fresh);
        groups.push(fresh);
      });
      return groups;
    }

    function rowHtml(item) {
      if (!VERBS[item.kind]) {
        return `<div class="bx-notif-post${item.seen ? '' : ' is-new'}">${bxPostHtml(Flux.posts[item.post])}</div>`;
      }
      const [one, many, icon] = VERBS[item.kind];
      const first = bxAccount(item.actors[0]);
      const others = item.actors.length - 1;
      const post = item.post ? Flux.posts[item.post] : null;
      const excerpt = post ? (post.content || (bxList(post.media).length ? t('flux.photo') : '')) : '';
      return `
        <div class="bx-notif${item.seen ? '' : ' is-new'}" data-act="${item.kind === 'follow' ? 'profile' : 'open-post'}" ${item.kind === 'follow' ? `data-id="${item.actors[0]}"` : `data-post="${item.post}"`}>
          <div class="bx-notif__icon is-${item.kind}">${bxIcon(icon)}</div>
          <div class="bx-notif__main">
            <div class="bx-notif__faces">${item.actors.slice(0, 7).map(id => `<button data-act="profile" data-id="${id}" aria-label="${t('flux.profile')}">${bxAvatar(bxAccount(id), 'sm')}</button>`).join('')}</div>
            <div class="bx-notif__text"><strong>${escapeHtml(first ? first.name : '')}</strong>${others ? tn('flux.notif.andOthers', others) : ''} ${others ? many : one}</div>
            ${excerpt ? `<div class="bx-notif__post">${escapeHtml(excerpt)}</div>` : ''}
          </div>
        </div>`;
    }

    page.load = async () => {
      page.el.querySelectorAll('.bx-tabs [data-tab]').forEach(button => {
        const on = button.dataset.tab === page.notifTab;
        button.classList.toggle('is-active', on);
        button.setAttribute('aria-selected', String(on));
      });
      const wanted = page.notifTab;
      const res = await call('flux:notifications', { tab: wanted });
      if (!res.ok || wanted !== page.notifTab) return;
      bxAbsorb(res.data);
      const items = grouped(bxList(res.data.list));
      list.innerHTML = items.map(rowHtml).join('') || (wanted === 'mentions'
        ? bxEmpty(t('flux.nothingHere'), t('flux.nothingMentions'))
        : bxEmpty(t('flux.nothingHere'), t('flux.nothingAll')));
      bxHydrate(list);
      if (items.some(item => !item.seen)) {
        await nuiRequest('flux:notifSeen', {}, { quiet: true });
        refreshBadges();
      }
    };
    return page;
  }

}
