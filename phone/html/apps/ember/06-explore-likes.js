/* Accueil, Explorer and Likes. */

function emberBrowse(ctx) {
  ctx.pages.home = (page) => {
    page.innerHTML = '<div class="sk-home"></div>';
    ctx.mountDeck(page.firstElementChild);
  };

  /* --- Explorer: categories, each its own stack of cards ------------------ */

  ctx.pages.explore = async (page) => {
    page.innerHTML = `
      <div class="sk-scroll">
        <h1 class="sk-title">${t('ember.tab.explore')}</h1>
        <p class="sk-sub">${t('ember.exploreSub')}</p>
        <div class="sk-tiles"><div class="sk-loading"><span class="sk-spinner"></span></div></div>
      </div>
    `;
    // Held before asking: another tab drawn meanwhile must not get this answer.
    const tiles = page.querySelector('.sk-tiles');
    const res = await ctx.call('ember:explore');
    if (!tiles.isConnected || !res.ok) return;
    tiles.innerHTML = skList(res.data.categories).map(({ key, count, cover }) => {
      const [title, sub, a, b] = SK_CATEGORIES[key] || [key, '', '#8b3dff', '#d77bff'];
      return `
        <button class="sk-tile" data-cat="${escapeHtml(key)}" style="--tile-a:${a};--tile-b:${b}">
          ${cover ? `<span class="sk-tile__img" data-pic="${Number(cover)}" data-size="image"></span>` : ''}
          <span class="sk-tile__shade"></span>
          <span class="sk-tile__count">${tn('ember.people', Number(count) || 0)}</span>
          <strong>${escapeHtml(title)}</strong>
          <small>${escapeHtml(sub)}</small>
        </button>`;
    }).join('');
    tiles.querySelectorAll('.sk-tile').forEach(tile => {
      tile.onclick = () => openCategory(tile.dataset.cat);
    });
    skHydrate(tiles);
  };

  function openCategory(key) {
    const [title] = SK_CATEGORIES[key] || [key];
    ctx.openLayer((layer, entry) => {
      layer.innerHTML = `
        <div class="sk-sub-page">
          <header class="sk-bar">
            <button class="sk-bar__btn" data-act="back" aria-label="${t('common.back')}">${skIcon('chevron-left')}</button>
            <strong>${escapeHtml(title)}</strong>
            <span class="sk-bar__btn" aria-hidden="true"></span>
          </header>
          <div class="sk-sub-page__deck"></div>
        </div>
      `;
      layer.querySelector('[data-act="back"]').onclick = () => ctx.closeLayer(entry);
      ctx.mountDeck(layer.querySelector('.sk-sub-page__deck'), { category: key });
    });
  }

  /* --- Likes: who liked me and waits for an answer ------------------------ */

  ctx.pages.likes = async (page) => {
    page.innerHTML = `
      <div class="sk-scroll">
        <h1 class="sk-title">${t('ember.tab.likes')}</h1>
        <p class="sk-sub sk-likes-sub"></p>
        <div class="sk-grid"><div class="sk-loading"><span class="sk-spinner"></span></div></div>
      </div>
    `;
    const grid = page.querySelector('.sk-grid');
    const res = await ctx.call('ember:likes');
    if (!grid.isConnected || !res.ok) return;
    const people = skList(res.data.profiles);
    page.querySelector('.sk-likes-sub').textContent = people.length
      ? tn('ember.likedYou', people.length)
      : '';

    if (!people.length) {
      grid.outerHTML = `
        <div class="sk-empty sk-empty--flat">
          <div class="sk-empty__icon">${skIcon('sk-likes')}</div>
          <h3>${t('ember.noLikes')}</h3>
          <p>${t('ember.noLikesHint')}</p>
        </div>`;
      return;
    }

    grid.innerHTML = people.map(person => {
      const pic = skList(person.photos)[0];
      return `
        <button class="sk-like" data-id="${Number(person.id)}" aria-label="${t('ember.nameAge', { name: escapeHtml(person.name), age: Number(person.age) })}">
          <span class="sk-like__img" style="${skTint(person)}"${pic ? ` data-pic="${Number(pic)}" data-size="thumb"` : ''}>${pic ? '' : escapeHtml(skInitial(person.name))}</span>
          ${person.superLiked ? `<span class="sk-like__super">${skIcon('sk-sparkle')}</span>` : ''}
          <span class="sk-like__name">${escapeHtml(person.name)} <b>${Number(person.age) || ''}</b>${skVerified(person)}</span>
        </button>`;
    }).join('');
    skHydrate(grid);

    grid.querySelectorAll('.sk-like').forEach(button => {
      const person = people.find(item => item.id === Number(button.dataset.id));
      button.onclick = () => ctx.openProfile(person, {
        onDecide: async (kind) => {
          const answer = await ctx.call('ember:swipe', { id: person.id, kind });
          if (!answer.ok) return;
          // Drawn again: the person leaves the grid and the count follows.
          ctx.refreshPage();
          if (kind === 'super' && Ember.me.limits) Ember.me.limits.superLeft = Math.max(0, Ember.me.limits.superLeft - 1);
          if (answer.data.matched && answer.data.match) ctx.showMatch(person, answer.data.match);
          refreshBadges();
        }
      });
    });
  };
}
