// navigator.clipboard needs a secure/focused context that isn't always
// available inside the game's embedded browser, so fall back to the classic
// hidden-textarea + execCommand trick if it's missing or rejects.
function bankFallbackCopy(text) {
  const el = document.createElement('textarea');
  el.value = text;
  el.style.position = 'fixed';
  el.style.opacity = '0';
  document.body.appendChild(el);
  el.select();
  try { document.execCommand('copy'); } catch (err) { /* ignore */ }
  document.body.removeChild(el);
}

function bankCopyToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).catch(() => bankFallbackCopy(text));
  } else {
    bankFallbackCopy(text);
  }
}

registerPhoneApp('bank', {
  icon: 'bank',
  async render(root) {
    root.innerHTML = `
      <div class="ios-app bank-app">
        <div id="bankBody"></div>
        <div id="bankPanel"></div>
      </div>
    `;

    const body = root.querySelector('#bankBody');
    const panel = root.querySelector('#bankPanel');

    function money(amount) {
      return `$${Number(amount || 0).toLocaleString(dateLocale())}`;
    }

    async function refresh() {
      const res = await nuiRequest('bank:get');
      const account = res.data || {};
      const transactions = account.transactions || [];

      renderView(body, (view) => {
        view.innerHTML = `
          <div class="bank-card">
            <div class="bank-card__top">
              <span class="bank-card__chip"></span>
              <span class="bank-card__brand">LS BANK</span>
            </div>
            <div class="bank-card__balance">
              <small>${t('bank.balance')}</small>
              <strong>${money(account.bank)}</strong>
            </div>
            <div class="bank-card__bottom">
              <div class="bank-card__holder">
                <small>${t('bank.holder')}</small>
                <span>${escapeHtml(account.holder || '-')}</span>
              </div>
              <button type="button" id="bankIbanCopy" class="bank-card__iban" title="${t('bank.copyIban')}">
                <small>${t('settings.iban')}</small>
                <span>${escapeHtml(account.iban || '-')}</span>
              </button>
            </div>
          </div>

          <button id="bankTransfer" class="bank-action">
            <span class="bank-action__icon"><svg class="i" viewBox="0 0 24 24"><use href="#icon-send"></use></svg></span>
            <span class="bank-action__main"><strong>${t('bank.transferAction')}</strong><small>${t('bank.transferHint')}</small></span>
            <span class="ios-chevron">&gt;</span>
          </button>

          <div class="bank-section-title">${t('bank.history')}</div>
          <div class="bank-history" id="trHistory"></div>
        `;

        const history = view.querySelector('#trHistory');

        if (!transactions.length) {
          history.innerHTML = emptyState({ glyph: 'bank', title: t('bank.noTransactions'), subtitle: t('bank.noTransactionsHint'), compact: true });
        } else {
          transactions.slice(0, 20).forEach(tx => {
            const isIn = tx.direction === 'in';
            const row = document.createElement('div');
            row.className = 'bank-tx';
            row.innerHTML = `
              <span class="bank-tx__icon ${isIn ? 'in' : 'out'}">${isIn ? '+' : '-'}</span>
              <span class="bank-tx__main">
                <strong>${escapeHtml(tx.label || t('bank.transaction'))}</strong>
                <small>${tx.created_at ? new Date(tx.created_at).toLocaleString(dateLocale()) : ''}</small>
              </span>
              <strong class="bank-tx__amount ${isIn ? 'in' : 'out'}">${isIn ? '+' : '-'}${money(tx.amount)}</strong>
            `;
            history.appendChild(row);
          });
        }

        view.querySelector('#bankIbanCopy').onclick = () => {
          if (!account.iban) return;
          bankCopyToClipboard(account.iban);
          push(t('app.bank'), t('bank.ibanCopied'));
        };

        view.querySelector('#bankTransfer').onclick = () => openTransfer(account);
      });
    }

    function openTransfer(account) {
      presentSheet(panel, (host) => {
        host.innerHTML = `
          <div class="ios-sheet ember-sheet">
            <div class="ios-sheet__bar"></div>
            <div class="ember-sheet__head">
              <strong>${t('bank.transfer')}</strong>
              <button id="trClose" class="ember-sheet__close" aria-label="${t('common.close')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-close"></use></svg></button>
            </div>
            <div class="bank-available">${t('bank.available', { amount: money(account.bank) })}</div>
            <div class="ember-form">
              <label class="ember-field"><span>${t('bank.recipientIban')}</span><input id="trTarget" maxlength="6" autocomplete="off" placeholder="ABC123"></label>
              <label class="ember-field"><span>${t('bank.amount')}</span><input id="trAmount" type="number" min="1" step="1" inputmode="numeric" placeholder="0"></label>
              <label class="ember-field"><span>${t('bank.note')}</span><input id="trLabel" maxlength="64" placeholder="${t('bank.notePlaceholder')}"></label>
            </div>
            <button id="trSend" class="ios-btn primary wide">${t('common.send')}</button>
          </div>
        `;

        host.querySelector('#trClose').onclick = () => dismissSheet(panel);
        const send = host.querySelector('#trSend');
        // Held while it is sent: a double tap used to make two transfers.
        send.onclick = async () => {
          send.disabled = true;
          send.textContent = t('bank.sending');
          const amount = host.querySelector('#trAmount').value;
          const result = await nuiRequest('bank:transfer', {
            target: host.querySelector('#trTarget').value,
            amount,
            label: host.querySelector('#trLabel').value
          });
          send.disabled = false;
          send.textContent = t('common.send');
          if (!result.ok) return;
          dismissSheet(panel);
          push(t('app.bank'), t('bank.sent', { amount: money(Math.floor(Number(amount))) }));
          await refresh();
        };
      });
    }

    await refresh();
  }
});
