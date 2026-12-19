registerPhoneApp('calculator', {
  icon: 'calculator',
  render(root) {
    let expr = '';
    let last = '';
    root.innerHTML = `<div class="muted" id="calcLast"></div><div class="calc-display" id="calcDisplay">0</div><div class="calc-grid"></div>`;
    const keys = ['AC', '+/-', '%', '/', '7', '8', '9', 'x', '4', '5', '6', '-', '1', '2', '3', '+', '0', '.', '='];
    const grid = root.querySelector('.calc-grid');
    const display = root.querySelector('#calcDisplay');
    const lastDisplay = root.querySelector('#calcLast');

    function update() {
      display.textContent = expr || '0';
      lastDisplay.textContent = last;
    }

    keys.forEach(key => {
      const button = document.createElement('button');
      button.className = `calc-btn ${['/', 'x', '-', '+', '='].includes(key) ? 'op' : ['AC', '+/-', '%'].includes(key) ? 'fn' : ''}`;
      button.textContent = key;
      button.onclick = () => {
        if (key === 'AC') {
          expr = '';
          last = '';
        } else if (key === '+/-') {
          expr = expr.startsWith('-') ? expr.slice(1) : `-${expr || '0'}`;
        } else if (key === '%') {
          expr = String((Number(expr) || 0) / 100);
        } else if (key === '=') {
          try {
            last = expr;
            expr = String(Function(`return (${expr.replaceAll('x', '*')})`)());
          } catch (_) {
            expr = 'Err';
          }
        } else {
          if (expr === 'Err') expr = '';
          expr += key;
        }
        update();
      };
      grid.appendChild(button);
    });
  }
});
