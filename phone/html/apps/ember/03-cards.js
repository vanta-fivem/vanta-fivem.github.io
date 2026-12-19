/* One card of the stack, and what a finger does to it: a tap on either half
   changes the photo, a drag throws it - right for J'aime, left for Non, up for
   a Coup de coeur. Every gesture also has its button under the stack. */

function skInterestChips(profile, max = 99) {
  const mine = new Set(skList(Ember.me && Ember.me.active && Ember.me.active.interests));
  return skList(profile.interests).slice(0, max).map(key =>
    `<span class="sk-chip ${mine.has(key) ? 'is-common' : ''}">${escapeHtml(SK_INTERESTS[key] || key)}</span>`).join('');
}

// What the card says under the name changes with the photo:
// first who and what, then the bio, then the interests.
function skCardDetail(profile, index) {
  const many = skList(profile.photos).length > 1;
  const slot = many ? index % 3 : 0;
  const chips = skInterestChips(profile, 4);
  if (slot === 1 && profile.bio) return `<p class="sk-card__bio">${escapeHtml(profile.bio)}</p>`;
  if (slot === 2 && chips) return `<div class="sk-card__chips">${chips}</div>`;

  const facts = [];
  if (profile.job) facts.push(`<span class="sk-card__fact">${skIcon('briefcase')}${escapeHtml(profile.job)}</span>`);
  if (SK_LOOKING[profile.looking]) facts.push(`<span class="sk-card__fact">${skIcon('sk-search')}${escapeHtml(SK_LOOKING[profile.looking])}</span>`);
  return `${skOnline(profile)}${facts.join('')}${!many && chips ? `<div class="sk-card__chips">${chips}</div>` : ''}`;
}

function skCardMarkup(profile) {
  const photos = skList(profile.photos);
  const first = photos[0];
  return `
    <article class="sk-card" data-id="${Number(profile.id)}">
      <div class="sk-card__photo" style="${skTint(profile)}"${first ? ` data-pic="${Number(first)}" data-size="image"` : ''}>${first ? '' : `<span class="sk-card__letter">${escapeHtml(skInitial(profile.name))}</span>`}</div>
      ${photos.length > 1 ? `<div class="sk-card__bars">${photos.map((_, i) => `<span class="${i === 0 ? 'is-on' : ''}"></span>`).join('')}</div>` : ''}
      <span class="sk-stamp sk-stamp--like" aria-hidden="true">${skIcon('sk-ember')}</span>
      <span class="sk-stamp sk-stamp--nope" aria-hidden="true">${skIcon('sk-x')}</span>
      <span class="sk-stamp sk-stamp--super" aria-hidden="true">${skIcon('sk-sparkle')}</span>
      <div class="sk-card__info">
        ${profile.superLiked ? `<span class="sk-card__super">${skIcon('sk-sparkle')}${t('ember.superLikedYou')}</span>` : ''}
        <h2><span class="sk-card__name">${escapeHtml(profile.name)}</span><span class="sk-card__age">${Number(profile.age) || ''}</span>${skVerified(profile)}</h2>
        <div class="sk-card__detail">${skCardDetail(profile, 0)}</div>
        <button class="sk-card__more" data-act="open" aria-label="${t('ember.viewProfileOf', { name: escapeHtml(profile.name) })}">${skIcon('sk-up')}</button>
      </div>
    </article>`;
}

// The card on top comes alive. handlers: onDecide(kind), onOpen().
function skAttachCard(card, profile, handlers) {
  const photos = skList(profile.photos);
  const photoEl = card.querySelector('.sk-card__photo');
  const bars = card.querySelectorAll('.sk-card__bars span');
  const detail = card.querySelector('.sk-card__detail');
  const stamps = {
    like: card.querySelector('.sk-stamp--like'),
    pass: card.querySelector('.sk-stamp--nope'),
    super: card.querySelector('.sk-stamp--super')
  };
  let index = 0;
  let drag = null;
  // Dragged itself: never taken for a scroll of the list it sits in.
  card.dataset.ownDrag = '';

  // Its other photos are fetched now, so changing photo is instant.
  card.insertAdjacentHTML('beforeend', photos.slice(1).map(id => `<span hidden data-pic="${Number(id)}" data-size="image"></span>`).join(''));

  function show(next) {
    if (next < 0 || next >= photos.length) {
      if (prefersReducedMotion()) return;
      card.classList.remove('is-bump-left', 'is-bump-right');
      flushStyles(card);
      card.classList.add(next < 0 ? 'is-bump-left' : 'is-bump-right');
      return;
    }
    index = next;
    photoEl.dataset.pic = photos[index];
    skHydrate(card);
    bars.forEach((bar, n) => bar.classList.toggle('is-on', n === index));
    detail.innerHTML = skCardDetail(profile, index);
  }

  function setStamps(like, pass, superLike) {
    stamps.like.style.opacity = Math.max(0, Math.min(1, like));
    stamps.pass.style.opacity = Math.max(0, Math.min(1, pass));
    stamps.super.style.opacity = Math.max(0, Math.min(1, superLike));
  }

  function springBack() {
    card.classList.remove('is-dragging');
    card.style.transform = '';
    setStamps(0, 0, 0);
  }

  card.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('[data-act]')) return;
    drag = { x: event.clientX, y: event.clientY, dx: 0, dy: 0, moving: false, from: event.target };
    card.setPointerCapture(event.pointerId);
  });

  card.addEventListener('pointermove', (event) => {
    if (!drag) return;
    drag.dx = event.clientX - drag.x;
    drag.dy = event.clientY - drag.y;
    // A few pixels first: a tap that wobbles is still a tap.
    if (!drag.moving && Math.hypot(drag.dx, drag.dy) < 7) return;
    drag.moving = true;
    card.classList.add('is-dragging');
    card.style.transform = `translate(${drag.dx}px, ${drag.dy}px) rotate(${drag.dx / 16}deg)`;
    const up = -drag.dy > Math.abs(drag.dx) ? -drag.dy / 110 : 0;
    setStamps(up ? 0 : drag.dx / 90, up ? 0 : -drag.dx / 90, up);
  });

  card.addEventListener('pointerup', (event) => {
    if (!drag) return;
    const { dx, dy, moving, from } = drag;
    drag = null;
    if (!moving) {
      // Under the photo, the name and what follows open the whole profile.
      // (Where the press began: once captured, every event targets the card.)
      if (from.closest('.sk-card__info')) return handlers.onOpen();
      const rect = card.getBoundingClientRect();
      show(index + (event.clientX - rect.left < rect.width / 2 ? -1 : 1));
      return;
    }
    if (dx > 100) handlers.onDecide('like');
    else if (dx < -100) handlers.onDecide('pass');
    else if (dy < -110 && Math.abs(dx) < 90) handlers.onDecide('super');
    else springBack();
  });

  card.addEventListener('pointercancel', () => {
    drag = null;
    springBack();
  });

  card.querySelector('[data-act="open"]').onclick = () => handlers.onOpen();

  return { card, show, setStamps, springBack };
}

// Throws the top card off the stack the way it was decided. Resolves once it
// is gone (straight away when motion is reduced).
function skFling(top, kind) {
  return new Promise((resolve) => {
    if (!top || prefersReducedMotion()) return resolve();
    const card = top.card;
    const width = card.offsetWidth || 320;
    const height = card.offsetHeight || 480;
    const current = new DOMMatrixReadOnly(getComputedStyle(card).transform);
    const x = kind === 'like' ? width * 1.5 : kind === 'pass' ? -width * 1.5 : current.m41;
    const y = kind === 'super' ? -height * 1.3 : current.m42 + 30;
    top.setStamps(kind === 'like' ? 1 : 0, kind === 'pass' ? 1 : 0, kind === 'super' ? 1 : 0);
    card.classList.remove('is-dragging');
    card.classList.add('is-flying');
    card.style.transform = `translate(${x}px, ${y}px) rotate(${kind === 'super' ? 0 : x / 14}deg)`;
    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      resolve();
    };
    afterTransition(card, done);
    setTimeout(done, 420);
  });
}
