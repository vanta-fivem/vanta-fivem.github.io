function bxMe() {
  const me = Flux.me;
  if (!me || !me.active) return null;
  const listed = bxList(me.accounts).find(account => account.id === me.active) || {};
  return { ...(Flux.accounts[me.active] || {}), ...listed };
}

function bxAccount(id) {
  return Flux.accounts[id] || null;
}

// An account's picture, or its initial on a colour of its own until the
// picture is in. The picture is fetched once per version and kept.
function bxAvatar(account, size = '') {
  if (!account) return `<span class="bx-avatar ${size}"></span>`;
  const key = `${account.id}:${account.av || 0}`;
  const src = account.av ? bxSafeImage(Flux.avatars.get(key)) : '';
  const initial = escapeHtml(String(account.name || account.handle || '?').trim().charAt(0).toUpperCase());
  const hue = (Number(account.id) * 47) % 360;
  return `<span class="bx-avatar ${size}${src ? ' has-photo' : ''}" data-av="${escapeHtml(key)}" style="--bx-hue:${hue}${src ? `;background-image:url('${src}')` : ''}">${src ? '' : initial}</span>`;
}

function bxBadge(account) {
  return account && account.verified
    ? `<svg class="bx-verified" viewBox="0 0 24 24" role="img" aria-label="${t('flux.verified')}"><use href="#icon-bx-verified"></use></svg>`
    : '';
}

function bxName(account) {
  return `<span class="bx-name">${escapeHtml(account ? account.name : 'Compte')}</span>${bxBadge(account)}`;
}

function bxMediaHtml(post, inQuote = false) {
  const ids = bxList(post.media).slice(0, 4);
  if (!ids.length) return '';
  return `<div class="bx-media bx-media--${ids.length}${inQuote ? ' is-small' : ''}">${ids.map((id, index) => `
    <button class="bx-media__cell" data-act="photo" data-post="${post.id}" data-index="${index}" aria-label="${t('flux.photoOf', { n: index + 1, total: ids.length })}">
      <img data-media="${Number(id)}" alt="">
    </button>`).join('')}</div>`;
}

function bxQuoteHtml(post) {
  if (!post || post.deleted) return `<div class="bx-quote is-gone">${t('flux.postGone')}</div>`;
  const author = bxAccount(post.account_id);
  return `
    <div class="bx-quote" data-act="open-post" data-post="${post.id}">
      <div class="bx-quote__head">${bxAvatar(author, 'xs')}${bxName(author)}<span class="bx-handle">@${escapeHtml(author ? author.handle : '')}</span><span class="bx-dot">·</span><span class="bx-time">${bxAgo(post.ts)}</span></div>
      ${post.content ? `<div class="bx-quote__text">${bxText(post.content)}</div>` : ''}
      ${bxMediaHtml(post, true)}
    </div>`;
}

function bxActionsHtml(post, big = false) {
  const n = (count) => big || !count ? '' : bxCount(count);
  return `
    <div class="bx-actions${big ? ' is-big' : ''}" data-actions="${post.id}">
      <button class="bx-act bx-act--reply" data-act="reply" aria-label="${t('flux.replyCount', { n: post.replies })}">${bxIcon('bx-reply')}<span>${n(post.replies)}</span></button>
      <button class="bx-act bx-act--repost${post.reposted ? ' is-on' : ''}" data-act="repost" aria-pressed="${!!post.reposted}" aria-label="${t('flux.repostCount', { n: post.reposts })}">${bxIcon('bx-repost')}<span>${n(post.reposts)}</span></button>
      <button class="bx-act bx-act--like${post.liked ? ' is-on' : ''}" data-act="like" aria-pressed="${!!post.liked}" aria-label="${t('flux.likeCount', { n: post.likes })}">${bxIcon(post.liked ? 'bx-heart-fill' : 'bx-heart')}<span>${n(post.likes)}</span></button>
      ${big ? '' : `<span class="bx-act bx-act--views" aria-label="${t('flux.viewCount', { n: post.views })}">${bxIcon('bx-views')}<span>${n(post.views)}</span></span>`}
      <span class="bx-act-pair">
        <button class="bx-act bx-act--bookmark${post.bookmarked ? ' is-on' : ''}" data-act="bookmark" aria-pressed="${!!post.bookmarked}" aria-label="${t('flux.bookmark')}">${bxIcon(post.bookmarked ? 'bx-bookmark-fill' : 'bx-bookmark')}</button>
        <button class="bx-act bx-act--share" data-act="share" aria-label="${t('flux.share')}">${bxIcon('bx-share')}</button>
      </span>
    </div>`;
}

// One post in a list. opts.by: who republished it. opts.pinned: shown on top of
// a profile. opts.up / opts.down: the thread line joining it to its neighbours.
function bxPostHtml(post, opts = {}) {
  if (!post) return '';
  const author = bxAccount(post.account_id);
  const me = Flux.me ? Flux.me.active : null;
  const lines = `${opts.up ? ' has-up' : ''}${opts.down ? ' has-down' : ''}`;

  let context = '';
  if (opts.pinned) context = `<div class="bx-context">${bxIcon('bx-pin')}<span>${t('flux.pinned')}</span></div>`;
  if (opts.by) {
    const by = bxAccount(opts.by);
    const who = Number(opts.by) === me ? t('flux.youReposted') : t('flux.reposted', { name: escapeHtml(by ? by.name : '') });
    context = `<div class="bx-context">${bxIcon('bx-repost')}<span>${who}</span></div>`;
  }

  if (post.deleted) {
    return `<article class="bx-post is-gone${lines}" data-post-id="${post.id}">${context}<div class="bx-gone">${t('flux.postGone')}</div></article>`;
  }

  const parent = post.reply_to ? Flux.posts[post.reply_to] : null;
  // Under the post they answer (a thread), replies need not say so.
  const answering = parent && !opts.up && !opts.inThread ? bxAccount(parent.account_id) : null;

  return `
    <article class="bx-post${lines}" data-act="open-post" data-post-id="${post.id}" data-post="${post.id}">
      ${context}
      <div class="bx-post__row">
        <div class="bx-post__side">
          <button class="bx-post__av" data-act="profile" data-id="${post.account_id}" aria-label="${escapeHtml(t('flux.profileOf', { name: author ? author.name : '' }))}">${bxAvatar(author)}</button>
        </div>
        <div class="bx-post__main">
          <div class="bx-post__head">
            <button class="bx-who" data-act="profile" data-id="${post.account_id}">${bxName(author)}<span class="bx-handle">@${escapeHtml(author ? author.handle : '')}</span></button>
            <span class="bx-dot">·</span><span class="bx-time">${bxAgo(post.ts)}</span>
            <button class="bx-more" data-act="post-menu" aria-label="${t('flux.moreOptions')}">${bxIcon('bx-more')}</button>
          </div>
          ${answering ? `<div class="bx-replying">${t('flux.replyingTo')} <button class="bx-link" data-act="profile" data-id="${answering.id}">@${escapeHtml(answering.handle)}</button></div>` : ''}
          ${post.content ? `<div class="bx-text">${bxText(post.content)}</div>` : ''}
          ${bxMediaHtml(post)}
          ${post.quote_of ? bxQuoteHtml(Flux.posts[post.quote_of]) : ''}
          ${bxActionsHtml(post)}
        </div>
      </div>
    </article>`;
}

// The post a thread is about: bigger text, the full date, its numbers spelled out.
function bxFocusHtml(post, up) {
  if (!post || post.deleted) {
    return `<article class="bx-post bx-focus is-gone${up ? ' has-up' : ''}" data-post-id="${post ? post.id : 0}"><div class="bx-gone">${t('flux.postGone')}</div></article>`;
  }
  const author = bxAccount(post.account_id);
  return `
    <article class="bx-focus${up ? ' has-up' : ''}" data-post-id="${post.id}" data-post="${post.id}">
      <div class="bx-focus__head">
        <button class="bx-post__av" data-act="profile" data-id="${post.account_id}" aria-label="${t('flux.profile')}">${bxAvatar(author)}</button>
        <button class="bx-who is-stacked" data-act="profile" data-id="${post.account_id}"><span>${bxName(author)}</span><span class="bx-handle">@${escapeHtml(author ? author.handle : '')}</span></button>
        <button class="bx-more" data-act="post-menu" aria-label="${t('flux.moreOptions')}">${bxIcon('bx-more')}</button>
      </div>
      ${post.content ? `<div class="bx-text bx-focus__text">${bxText(post.content)}</div>` : ''}
      ${bxMediaHtml(post)}
      ${post.quote_of ? bxQuoteHtml(Flux.posts[post.quote_of]) : ''}
      <div class="bx-focus__time">${bxFullDate(post.ts)}${post.edited ? ` · ${t('flux.edited')}` : ''} · <strong>${bxCount(post.views)}</strong> ${tn('flux.views', post.views)}</div>
      <div class="bx-focus__stats" data-stats="${post.id}">${bxStatsHtml(post)}</div>
      ${bxActionsHtml(post, true)}
    </article>`;
}

function bxStatsHtml(post) {
  const parts = [
    [post.reposts, 'flux.stats.reposts'],
    [post.quotes, 'flux.stats.quotes'],
    [post.likes, 'flux.stats.likes']
  ].filter(([count]) => count > 0).map(([count, key]) => `<span><strong>${bxCount(count)}</strong> ${tn(key, count)}</span>`);
  return parts.join('');
}

function bxPersonHtml(person) {
  return `
    <div class="bx-person" data-act="profile" data-id="${person.id}">
      ${bxAvatar(person)}
      <div class="bx-person__main">
        <div class="bx-person__name">${bxName(person)}</div>
        <div class="bx-handle">@${escapeHtml(person.handle)}</div>
        ${person.bio ? `<div class="bx-person__bio">${bxText(person.bio)}</div>` : ''}
      </div>
      ${person.me ? '' : bxFollowButton(person)}
    </div>`;
}

function bxFollowButton(account) {
  return account.followed
    ? `<button class="bx-btn bx-btn--outline bx-btn--sm" data-act="follow" data-id="${account.id}" data-on="1">${t('flux.following')}</button>`
    : `<button class="bx-btn bx-btn--inverse bx-btn--sm" data-act="follow" data-id="${account.id}">${t('flux.follow')}</button>`;
}

function bxLoading() {
  return `<div class="bx-loading" role="status" aria-label="${t('flux.loading')}"><span class="bx-spinner"></span></div>`;
}

function bxEmpty(title, text, button = '') {
  return `<div class="bx-empty"><strong>${escapeHtml(title)}</strong>${text ? `<span>${escapeHtml(text)}</span>` : ''}${button}</div>`;
}

