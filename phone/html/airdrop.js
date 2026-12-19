// Sharing nearby: handing a contact card to someone standing next to you.
//
// Sending: the server lists the phones within a few metres, by distance only -
// nobody nearby is named - and hands back opaque tokens, never player ids.
// Receiving: a card waits in a queue until the phone is on screen, then asks.
// Nothing reaches the contacts without "Accepter".

const AIRDROP_OFFER_MS = 58000;  // the server forgets an offer after a minute
const airdropQueue = [];

function airdropDistance(metres) {
  if (!metres) return t('airdrop.near');
  return t('airdrop.distance', { m: I18n.lang === 'fr' ? String(metres).replace('.', ',') : String(metres) });
}

// --- Receiving -----------------------------------------------------------------

function receiveAirdrop(offer) {
  if (!offer || !offer.id) return;
  airdropQueue.push({ ...offer, at: Date.now() });
  const silent = (Phone.state.settings || {}).silent;
  if (!silent && typeof PhoneSounds !== 'undefined') PhoneSounds.notify();
  // Put away, the phone peeks out to say a card is waiting.
  if (phoneEl.classList.contains('hidden') || Notify.peek) {
    push(t('airdrop.title'), t('airdrop.incoming'), { hint: t('airdrop.seeHint', { key: Phone.openKey || 'M' }) });
  }
  showNextAirdrop();
}

// One card at a time, over whatever is on screen. With the phone put away the
// queue simply waits for boot() to call this again.
function showNextAirdrop() {
  if (phoneEl.classList.contains('hidden')) return;
  if (document.getElementById('airdropPrompt')) return;

  while (airdropQueue.length && Date.now() - airdropQueue[0].at > AIRDROP_OFFER_MS) airdropQueue.shift();
  const offer = airdropQueue.shift();
  if (!offer) return;

  const host = document.createElement('div');
  host.id = 'airdropPrompt';
  host.className = 'airdrop-prompt';
  host.innerHTML = `
    <div class="airdrop-card" role="dialog" aria-modal="true" aria-labelledby="airdropTitle">
      <div class="airdrop-card__icon"><svg class="i" viewBox="0 0 24 24"><use href="#icon-share"></use></svg></div>
      <strong id="airdropTitle">${t('airdrop.title')}</strong>
      <span class="airdrop-card__lead">${t('airdrop.incoming')}</span>
      <div class="airdrop-card__contact">
        <span class="contact-avatar">${escapeHtml(String(offer.name || '?').trim().slice(0, 1).toUpperCase() || '?')}</span>
        <span><b>${escapeHtml(offer.name)}</b><small>${escapeHtml(offer.number)}</small></span>
      </div>
      <div class="airdrop-card__actions">
        <button type="button" data-answer="no">${t('call.decline')}</button>
        <button type="button" data-answer="yes" class="is-primary">${t('airdrop.accept')}</button>
      </div>
    </div>
  `;
  phoneEl.appendChild(host);
  host.querySelector('[data-answer="yes"]').focus();

  host.querySelectorAll('[data-answer]').forEach(button => {
    button.onclick = async () => {
      const accept = button.dataset.answer === 'yes';
      host.querySelectorAll('button').forEach(b => { b.disabled = true; });
      const res = await nuiRequest('airdrop:answer', { id: offer.id, accept });
      host.remove();
      if (res.ok && accept) {
        push(t('airdrop.title'), res.data && res.data.already
          ? t('airdrop.already', { name: offer.name })
          : t('airdrop.added', { name: offer.name }));
        const contacts = Phone.apps.contacts;
        if (contacts && contacts.onPush && appScreen.dataset.app === 'contacts') contacts.onPush();
      }
      showNextAirdrop();
    };
  });
}

// --- Sending -------------------------------------------------------------------

// card: { contactId, name } for a contact, or { mine: true } for this phone's
// own number - which also asks for the name to put on it.
async function openAirdropSheet(panel, card) {
  const settings = Phone.state.settings || {};
  let nearby = [];
  let scanning = true;
  const sent = new Set();

  function draw() {
    // The sheet may have been closed while a scan was out.
    const body = panel.querySelector('#airdropBody');
    if (!body) return;
    body.innerHTML = scanning
      ? `<div class="airdrop-scan"><span class="airdrop-scan__pulse"></span>${t('airdrop.scanning')}</div>`
      : nearby.length
        ? `<div class="ios-list airdrop-list">${nearby.map(entry => `
            <button class="ios-row airdrop-target" data-token="${escapeHtml(entry.token)}" ${sent.has(entry.token) ? 'disabled' : ''}>
              <span class="airdrop-target__icon"><svg class="i" viewBox="0 0 24 24"><use href="#icon-phone"></use></svg></span>
              <span class="ios-row-main">
                <strong>${escapeHtml(entry.label || t('app.phone'))}</strong>
                <small>${escapeHtml(airdropDistance(entry.distance))}</small>
              </span>
              <span class="airdrop-target__state">${sent.has(entry.token) ? t('airdrop.sent') : t('common.send')}</span>
            </button>
          `).join('')}</div>`
        : emptyState({ glyph: 'share', title: t('airdrop.nobody'), subtitle: t('airdrop.nobodyHint'), compact: true });

    panel.querySelectorAll('[data-token]').forEach(button => {
      button.onclick = async () => {
        const payload = { token: button.dataset.token };
        if (card.mine) {
          const name = panel.querySelector('#airdropName').value.trim();
          if (!name) {
            panel.querySelector('#airdropName').focus();
            push(t('airdrop.title'), t('airdrop.needName'));
            return;
          }
          payload.mine = true;
          payload.name = name;
          // Remembered, so the next card goes out under the same name.
          if (name !== settings.cardName) {
            Phone.state.settings = { ...Phone.state.settings, cardName: name };
            nuiRequest('settings:save', { settings: Phone.state.settings }, { quiet: true });
          }
        } else {
          payload.contact_id = card.contactId;
        }

        button.disabled = true;
        const res = await nuiRequest('airdrop:send', payload);
        if (res.ok) {
          sent.add(button.dataset.token);
          push(t('airdrop.title'), t('airdrop.waiting'));
        }
        draw();
      };
    });
  }

  async function scan() {
    scanning = true;
    draw();
    const [res] = await Promise.all([
      nuiRequest('airdrop:nearby'),
      // Long enough to read as a search rather than a flicker.
      new Promise(resolve => setTimeout(resolve, 700))
    ]);
    nearby = res.ok ? (res.data || []) : [];
    sent.clear();
    scanning = false;
    draw();
  }

  presentSheet(panel, () => {
    panel.innerHTML = `
      <div class="ios-sheet airdrop-sheet">
        <div class="ios-sheet__bar"></div>
        <div class="airdrop-sheet__head">
          <span class="airdrop-card__icon"><svg class="i" viewBox="0 0 24 24"><use href="#icon-share"></use></svg></span>
          <span>
            <strong>${t('airdrop.title')}</strong>
            <small>${card.mine ? t('airdrop.myCard') : escapeHtml(card.name || t('airdrop.contact'))}</small>
          </span>
        </div>
        ${card.mine ? `
          <label class="airdrop-field">
            <span>${t('airdrop.nameOnCard')}</span>
            <input id="airdropName" class="input" maxlength="40" placeholder="${t('airdrop.namePlaceholder')}" value="${escapeHtml(settings.cardName || '')}">
          </label>
        ` : ''}
        <div id="airdropBody"></div>
        <div class="airdrop-sheet__actions">
          <button id="airdropRescan" class="ios-btn">${t('airdrop.rescan')}</button>
          <button id="airdropClose" class="ios-btn primary">${t('airdrop.done')}</button>
        </div>
      </div>
    `;
    panel.querySelector('#airdropRescan').onclick = scan;
    panel.querySelector('#airdropClose').onclick = () => dismissSheet(panel);
  });

  await scan();
}
