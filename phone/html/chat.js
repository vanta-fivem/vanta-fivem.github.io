/* Shared text rendering for every conversation surface in the phone.
 *
 * SMS, DarkChat and Ember each used to paint a plain rounded <div> per message
 * and nothing else - no time, no day, no author, no grouping. They all go
 * through renderConversation now, so a message reads the same way everywhere
 * and each app only supplies its own skin. */

const RUN_GAP_MS = 5 * 60 * 1000; // consecutive messages closer than this group

function parseMessageDate(value) {
  if (value instanceof Date) return value;
  if (!value) return null;
  // MySQL hands back "2026-09-10 14:32:05", which Safari-era parsers reject.
  const normalized = typeof value === 'string' ? value.replace(' ', 'T') : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function messageClock(value) {
  const date = parseMessageDate(value);
  return date ? date.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' }) : '';
}

// "Aujourd'hui" / "Hier" / "lundi 8 septembre" - the separator a messaging app
// drops in when the conversation crosses midnight.
function dayLabel(value) {
  const date = parseMessageDate(value);
  if (!date) return '';

  const startOf = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(new Date()) - startOf(date)) / 86400000);

  if (days === 0) return t('chat.today');
  if (days === 1) return t('chat.yesterday');
  if (days < 7) return sentenceCase(date.toLocaleDateString(dateLocale(), { weekday: 'long' }));
  return sentenceCase(date.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'long' }));
}

// What a thread list shows on the right of each row: the clock for today,
// otherwise the day it happened.
function threadStamp(value) {
  const date = parseMessageDate(value);
  if (!date) return '';
  return sameDay(date, new Date()) ? messageClock(date) : dayLabel(date);
}

function sameDay(a, b) {
  const left = parseMessageDate(a);
  const right = parseMessageDate(b);
  if (!left || !right) return left === right;
  return left.toDateString() === right.toDateString();
}

// Short relative age for feeds ("3 min", "5 h", "2 j"), the way a timeline
// stamps a post rather than printing a full date.
function timeAgo(value) {
  const date = parseMessageDate(value);
  if (!date) return '';

  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return t('chat.justNow');
  if (seconds < 3600) return t('chat.minutes', { n: Math.floor(seconds / 60) });
  if (seconds < 86400) return t('chat.hours', { n: Math.floor(seconds / 3600) });
  if (seconds < 604800) return t('chat.days', { n: Math.floor(seconds / 86400) });
  return date.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' });
}

// Stable per-pseudo hue, so the same handle always reads the same colour in a
// room - the trick every IRC/chat client uses to make a wall of text scannable.
function pseudoColor(name) {
  const text = String(name || 'anon');
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) % 360;
  }
  return `hsl(${hash} 68% 62%)`;
}

// Escapes first, then re-introduces only the markup we control: @mentions,
// #hashtags, bare links, and real line breaks.
function renderRichText(value) {
  const escaped = escapeHtml(value);
  return escaped
    .replace(/(https?:\/\/[^\s<]+)/g, '<span class="rich-link">$1</span>')
    .replace(/(^|\s)(@[\w.\-]{2,30})/g, '$1<span class="rich-mention">$2</span>')
    .replace(/(^|\s)(#[\w\-]{2,30})/g, '$1<span class="rich-tag">$2</span>')
    .replace(/\n/g, '<br>');
}

/* --- Conversation ---------------------------------------------------------- */

/**
 * entries: [{ id, mine, author, time, text, kind, payload }]
 * options:
 *   variant     'sms' | 'ember' | 'dark' - picks the skin
 *   showAuthor  print the sender's name above each incoming run (rooms)
 *   avatarFor   (entry) => HTML for a small avatar beside an incoming run
 *   onSpecial   (entry, bubbleEl) => void, for non-text kinds
 *   status      label under the very last outgoing message ("Remis")
 *   empty       { glyph, title, subtitle } shown when there is nothing yet
 *   onHold      (entry, bubbleEl) => void, held on or right-clicked (Messages)
 *   editedLabel the word under an entry with `edited` set ("Modifié")
 * An entry's `reply` ({ author, text }) is quoted at the top of its bubble.
 */
function renderConversation(container, entries, options = {}) {
  const variant = options.variant || 'sms';
  container.innerHTML = '';
  container.classList.add('chat');
  container.dataset.variant = variant;

  if (!entries.length) {
    // An app with its own richer empty state (Ember's match intro) passes
    // ready-made markup instead of the standard glyph/title/subtitle.
    if (typeof options.empty === 'string') {
      container.innerHTML = options.empty;
      return;
    }

    const empty = options.empty || {};
    container.innerHTML = `
      <div class="chat-empty">
        ${empty.glyph ? `<div class="chat-empty__glyph"><svg class="i" viewBox="0 0 24 24"><use href="#icon-${escapeHtml(empty.glyph)}"></use></svg></div>` : ''}
        <strong>${escapeHtml(empty.title || t('messages.empty'))}</strong>
        <span>${escapeHtml(empty.subtitle || '')}</span>
      </div>
    `;
    return;
  }

  const lastMineIndex = entries.reduce((found, entry, index) => (entry.mine ? index : found), -1);

  entries.forEach((entry, index) => {
    const previous = entries[index - 1];
    const next = entries[index + 1];

    if (!previous || !sameDay(previous.time, entry.time)) {
      const separator = document.createElement('div');
      separator.className = 'chat-day';
      separator.innerHTML = `<span>${escapeHtml(dayLabel(entry.time))}</span>`;
      container.appendChild(separator);
    }

    const continues = (a, b) => {
      if (!a || !b) return false;
      if (a.mine !== b.mine) return false;
      if ((a.author || '') !== (b.author || '')) return false;
      if (!sameDay(a.time, b.time)) return false;
      const left = parseMessageDate(a.time);
      const right = parseMessageDate(b.time);
      if (!left || !right) return true;
      return Math.abs(right - left) <= RUN_GAP_MS;
    };

    const startsRun = !continues(previous, entry);
    const endsRun = !continues(entry, next);

    const row = document.createElement('div');
    row.className = `chat-row ${entry.mine ? 'chat-row--me' : 'chat-row--them'}`;
    if (startsRun) row.classList.add('chat-row--start');
    if (endsRun) row.classList.add('chat-row--end');

    // Author line above an incoming run - without it a room is anonymous text.
    if (options.showAuthor && !entry.mine && startsRun) {
      const author = document.createElement('div');
      author.className = 'chat-author';
      author.style.color = pseudoColor(entry.author);
      author.textContent = entry.author || 'anon';
      row.appendChild(author);
    }

    const line = document.createElement('div');
    line.className = 'chat-line';

    if (options.avatarFor && !entry.mine) {
      const slot = document.createElement('div');
      slot.className = 'chat-avatar-slot';
      // Only the last bubble of a run carries the avatar, the rest keep the
      // indent so the column stays straight.
      if (endsRun) slot.innerHTML = options.avatarFor(entry) || '';
      line.appendChild(slot);
    }

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    if (entry.mine) bubble.classList.add('me');
    bubble.classList.add(endsRun ? 'bubble--tail' : 'bubble--joined');

    if (entry.kind && entry.kind !== 'text') {
      bubble.classList.add(`bubble--${entry.kind}`);
      if (options.onSpecial) options.onSpecial(entry, bubble);
    } else {
      bubble.innerHTML = `<span class="bubble__text">${renderRichText(entry.text || '')}</span>`;
    }

    if (entry.reply) {
      bubble.insertAdjacentHTML('afterbegin', `<span class="bubble__reply"><strong>${escapeHtml(entry.reply.author || '')}</strong>${escapeHtml(entry.reply.text || '')}</span>`);
    }
    if (options.onHold) holdToAct(bubble, () => options.onHold(entry, bubble));

    line.appendChild(bubble);
    row.appendChild(line);

    if (entry.edited && options.editedLabel) {
      const mark = document.createElement('div');
      mark.className = 'chat-edited';
      mark.textContent = options.editedLabel;
      row.appendChild(mark);
    }

    // One timestamp per run rather than one per message.
    if (endsRun) {
      const meta = document.createElement('div');
      meta.className = 'chat-meta';
      const clock = messageClock(entry.time);
      const status = entry.mine && index === lastMineIndex && options.status ? options.status : '';
      meta.textContent = [clock, status].filter(Boolean).join(' · ');
      if (meta.textContent) row.appendChild(meta);
    }

    container.appendChild(row);
  });

  // Open on the latest message. Done again on the next frame: the view is
  // usually built before it is attached, and a detached box has no height to
  // scroll, which left every conversation opening on its oldest messages.
  container.scrollTop = container.scrollHeight;
  requestAnimationFrame(() => { container.scrollTop = container.scrollHeight; });
}
