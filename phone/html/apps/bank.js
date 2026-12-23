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
        host.innerHTML = sheetHtml('transfer', {
          title: t('bank.transfer'),
          sub: t('bank.transferHint'),
          body: `
            <div class="tr-amount">
              <label class="tr-amount__field"><b>$</b><input id="trAmount" type="number" min="1" step="1" inputmode="numeric" placeholder="0" aria-label="${t('bank.amount')}"></label>
              <small class="tr-amount__left" role="status"></small>
              <div class="tr-quick">${[100, 500, 1000, 5000].map(n => `<button type="button" data-amount="${n}">${money(n)}</button>`).join('')}</div>
            </div>
            <div class="sheet-group">
              <label class="sheet-row">${sheetIcon('person')}<span>${t('bank.recipientIban')}<input id="trTarget" class="tr-iban" maxlength="6" autocomplete="off" spellcheck="false" placeholder="ABC123"></span></label>
              <label class="sheet-row">${sheetIcon('pencil')}<span>${t('bank.note')}<input id="trLabel" maxlength="64" placeholder="${t('bank.notePlaceholder')}"></span></label>
            </div>
            <button id="trSend" class="sheet-go" disabled>${t('common.send')}</button>`
        });

        const field = host.querySelector('#trAmount');
        const target = host.querySelector('#trTarget');
        const left = host.querySelector('.tr-amount__left');
        const send = host.querySelector('#trSend');
        const sendText = () => (Number(field.value) > 0 ? `${t('common.send')} ${money(Math.floor(Number(field.value)))}` : t('common.send'));
        function sync() {
          const over = Number(field.value) > Number(account.bank || 0);
          field.style.width = `${Math.max(1, field.value.length)}ch`;
          field.parentNode.classList.toggle('is-long', field.value.length > 7);
          left.classList.toggle('is-over', over);
          left.textContent = over ? t('bank.error.funds') : t('bank.available', { amount: money(account.bank) });
          send.textContent = sendText();
          send.disabled = over || !(Number(field.value) > 0) || !target.value.trim();
        }
        field.oninput = target.oninput = sync;
        host.querySelector('.tr-quick').onclick = (event) => {
          const button = event.target.closest('[data-amount]');
          if (button) { field.value = button.dataset.amount; sync(); }
        };
        sync();
        // Held while it is sent: a double tap used to make two transfers.
        send.onclick = async () => {
          send.disabled = true;
          send.textContent = t('bank.sending');
          const amount = field.value;
          const result = await nuiRequest('bank:transfer', {
            target: target.value,
            amount,
            label: host.querySelector('#trLabel').value
          });
          send.disabled = false;
          send.textContent = sendText();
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
