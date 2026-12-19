// The home screen, the way an iPhone's works: icons on pages swiped left and
// right, a dock of four. Hold an icon (or the wallpaper) and they all start to
// jiggle: drag one anywhere - onto another page by holding it at the edge,
// into the dock while it has room - or take an app off with its "-" button.
// "OK", a tap on the wallpaper or Escape ends it, and the new order is kept
// for the SIM (home:layout, server/requests/02-bank-gallery.lua).
//
// The layout is { dock: [appId], pages: [[appId]] }. What the server keeps is
// only a wish: each time it is drawn it is checked against the installed apps
// (reconcileHome), an app put in since takes the first free place at the end,
// an app gone leaves its place.

const HOME_COLS = 4;
const HOME_ROWS = 5;
const HOME_PER_PAGE = HOME_COLS * HOME_ROWS;
const HOME_DOCK_MAX = 4;
const HOME_DEFAULT_DOCK = ['phone', 'messages', 'contacts', 'settings'];
// Held this long without moving, an icon starts the jiggle.
const HOME_HOLD_MS = 450;
// Held this long at the edge, a dragged icon goes to the next page.
const HOME_EDGE_MS = 550;
const HOME_EDGE_PX = 26;

const homePages = document.getElementById('homePages');
const homeTrack = document.getElementById('homeTrack');
const pageDots = document.getElementById('pageDots');
const homeEditDone = document.getElementById('homeEditDone');

const Home = {
  layout: { dock: [], pages: [[]] },
  page: 0,
  editing: false,
  // Something to send to the server when the jiggle ends.
  dirty: false,
  press: null,
  swipe: null,
  drag: null,
  swallowClick: false,
  wheelAt: 0,
  saveTimer: 0
};

// Apps that cannot be taken off: the ones every phone starts with, and the
// Store itself, the only way to put the others back.
function homeIsBase(appId) {
  const base = Phone.state.baseApps || ['phone', 'contacts', 'messages', 'mail', 'settings'];
  return appId === 'appstore' || base.includes(appId);
}

function homeEditing() {
  return Home.editing;
}

// ---------------------------------------------------------------------------
// The layout
// ---------------------------------------------------------------------------

function copyLayout(layout) {
  return { dock: [...layout.dock], pages: layout.pages.map(page => [...page]) };
}

// The saved layout against what is installed now. added says whether an app
// had to be given a place, so the new order is worth keeping.
function reconcileHome(saved, installed) {
  const have = new Set(installed);
  const seen = new Set();
  const keep = (list, max) => {
    const out = [];
    (Array.isArray(list) ? list : []).forEach(id => {
      if (out.length < max && typeof id === 'string' && have.has(id) && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    });
    return out;
  };

  // From the server an empty list may come back as {}: an object is a layout.
  const hasSaved = !!(saved && typeof saved === 'object' && !Array.isArray(saved));
  const layout = hasSaved
    ? { dock: keep(saved.dock, HOME_DOCK_MAX), pages: (Array.isArray(saved.pages) ? saved.pages : []).map(page => keep(page, Infinity)) }
    : { dock: keep(HOME_DEFAULT_DOCK, HOME_DOCK_MAX), pages: [] };
  if (!layout.pages.length) layout.pages.push([]);

  const missing = installed.filter(id => !seen.has(id));
  missing.forEach(id => {
    let last = layout.pages[layout.pages.length - 1];
    if (last.length >= HOME_PER_PAGE) {
      last = [];
      layout.pages.push(last);
    }
    last.push(id);
  });
  overflowPages(layout, 0);
  return { layout, added: hasSaved && missing.length > 0 };
}

// A page holding more than it can show passes its last icons on to the next.
function overflowPages(layout, from) {
  for (let i = from; i < layout.pages.length; i++) {
    const page = layout.pages[i];
    if (page.length <= HOME_PER_PAGE) continue;
    const extra = page.splice(HOME_PER_PAGE);
    if (!layout.pages[i + 1]) layout.pages.push([]);
    layout.pages[i + 1].unshift(...extra);
  }
}

// Empty pages go once the jiggle stops, the way they do on a phone.
function pruneHome(layout) {
  layout.pages = layout.pages.filter(page => page.length);
  if (!layout.pages.length) layout.pages.push([]);
}

function locateApp(layout, appId) {
  const inDock = layout.dock.indexOf(appId);
  if (inDock !== -1) return { where: 'dock', list: layout.dock, index: inDock };
  for (let page = 0; page < layout.pages.length; page++) {
    const index = layout.pages[page].indexOf(appId);
    if (index !== -1) return { where: 'page', page, list: layout.pages[page], index };
  }
  return null;
}

function saveHomeLayout() {
  clearTimeout(Home.saveTimer);
  const layout = copyLayout(Home.layout);
  pruneHome(layout);
  Phone.state.homeLayout = layout;
  Home.saveTimer = setTimeout(() => {
    nuiRequest('home:layout', { layout }, { quiet: true });
  }, 150);
}

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

function renderHome() {
  const installed = [...new Set([...(Phone.state.installed || []), 'appstore'])];
  const result = reconcileHome(Home.editing ? Home.layout : Phone.state.homeLayout, installed);
  Home.layout = result.layout;
  if (!Home.editing) pruneHome(Home.layout);
  drawHome();
  // A new app found its place: kept, so the next start puts it there too.
  if (result.added && !Home.editing) saveHomeLayout();
}

function drawHome() {
  const { layout } = Home;
  Home.page = Math.max(0, Math.min(Home.page, layout.pages.length - 1));

  homeTrack.innerHTML = '';
  layout.pages.forEach((ids, pageIndex) => {
    const grid = document.createElement('div');
    grid.className = 'app-grid home-page';
    grid.dataset.page = String(pageIndex);
    ids.forEach((id, index) => grid.appendChild(homeButton(id, index)));
    homeTrack.appendChild(grid);
  });

  dock.innerHTML = '';
  layout.dock.forEach((id, index) => dock.appendChild(homeButton(id, index)));

  homeScreen.classList.toggle('is-editing', Home.editing);
  homeEditDone.hidden = !Home.editing;
  placeTrack(false);
  drawDots();
  applyBadges();
}

function homeButton(appId, index) {
  const button = appButton(appId, index);
  button.dataset.app = appId;
  if (Home.drag && Home.drag.id === appId) button.classList.add('is-placeholder');
  if (Home.editing && !homeIsBase(appId)) {
    const remove = document.createElement('span');
    remove.className = 'app-remove';
    remove.setAttribute('role', 'button');
    remove.setAttribute('aria-label', t('homescreen.remove.aria', { name: labels[appId] || appId }));
    button.querySelector('.app-icon__body').appendChild(remove);
  }
  return button;
}

function drawDots() {
  const count = Home.layout.pages.length;
  pageDots.hidden = count < 2;
  pageDots.setAttribute('aria-label', t('homescreen.page', { n: Home.page + 1, total: count }));
  if (pageDots.children.length !== count) {
    pageDots.innerHTML = '';
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('span');
      dot.dataset.page = String(i);
      pageDots.appendChild(dot);
    }
  }
  [...pageDots.children].forEach((dot, i) => dot.classList.toggle('is-on', i === Home.page));
}

function placeTrack(animate = true, offset = 0) {
  homeTrack.classList.toggle('is-still', !animate);
  homeTrack.style.transform = `translateX(calc(${-Home.page * 100}% + ${offset}px))`;
}

function goHomePage(page) {
  Home.page = Math.max(0, Math.min(page, Home.layout.pages.length - 1));
  placeTrack(true);
  drawDots();
}

// The icon an app opens from and closes back into (nav-bubble.js): only one
// that can be seen - in the dock or on the page showing.
function homeIcon(appId) {
  if (!appId) return null;
  const selector = `.app-icon--${CSS.escape(appId)} .app-icon__glyph`;
  const page = homeTrack.children[Home.page];
  return dock.querySelector(selector) || (page && page.querySelector(selector)) || null;
}

// The icons that moved slide to their new place instead of jumping there.
function drawHomeAnimated() {
  const before = new Map();
  homeScreen.querySelectorAll('.app-icon[data-app]').forEach(el => {
    if (!el.classList.contains('app-icon--floating')) before.set(el.dataset.app, el.getBoundingClientRect());
  });
  drawHome();
  const k = homeScale();
  homeScreen.querySelectorAll('.app-icon[data-app]').forEach(el => {
    const was = before.get(el.dataset.app);
    if (!was || el.classList.contains('is-placeholder')) return;
    const now = el.getBoundingClientRect();
    const dx = (was.left - now.left) / k;
    const dy = (was.top - now.top) / k;
    if (!dx && !dy) return;
    el.style.transition = 'none';
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    requestAnimationFrame(() => {
      el.style.transition = 'transform 260ms cubic-bezier(.2, .8, .3, 1)';
      el.style.transform = '';
    });
  });
}

// ---------------------------------------------------------------------------
// Jiggle mode
// ---------------------------------------------------------------------------

function startHomeEdit() {
  if (Home.editing) return;
  Home.editing = true;
  Home.dirty = false;
  drawHome();
}

function endHomeEdit() {
  if (!Home.editing) return;
  cancelHomeDrag();
  closeHomeAlert();
  Home.editing = false;
  pruneHome(Home.layout);
  drawHome();
  if (Home.dirty) saveHomeLayout();
  Home.dirty = false;
}

// Put away or reopened, the phone comes back still, on its first page.
function resetHome() {
  endHomeEdit();
  Home.page = 0;
  placeTrack(false);
  drawDots();
}

homeEditDone.addEventListener('click', (event) => {
  event.stopPropagation();
  endHomeEdit();
});

// ---------------------------------------------------------------------------
// Pointer: hold, swipe, drag
// ---------------------------------------------------------------------------

// The phone may be drawn smaller than it is: a pixel of mouse is less of it.
function homeScale() {
  return homeScreen.getBoundingClientRect().width / homeScreen.offsetWidth || 1;
}

function homePoint(event) {
  const rect = homeScreen.getBoundingClientRect();
  const k = homeScale();
  return { x: (event.clientX - rect.left) / k, y: (event.clientY - rect.top) / k };
}

function homeBox(el) {
  const home = homeScreen.getBoundingClientRect();
  const rect = el.getBoundingClientRect();
  const k = homeScale();
  return {
    left: (rect.left - home.left) / k,
    top: (rect.top - home.top) / k,
    width: rect.width / k,
    height: rect.height / k
  };
}

const HOME_IGNORE = '.status-bar, .home-alert, .home-edit-done, .page-dots, .call-pill';

homeScreen.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || Home.drag || Home.swipe) return;
  if (event.target.closest(HOME_IGNORE)) return;
  Home.swallowClick = false;
  const icon = event.target.closest('.app-icon[data-app]');
  // The "-" is a button of its own: no drag from it.
  if (event.target.closest('.app-remove')) return;

  const point = homePoint(event);
  Home.press = { id: event.pointerId, x: point.x, y: point.y, appId: icon ? icon.dataset.app : null, timer: 0 };
  if (!Home.editing) {
    Home.press.timer = setTimeout(() => {
      if (!Home.press) return;
      Home.swallowClick = true;
      startHomeEdit();
    }, HOME_HOLD_MS);
  }
});

window.addEventListener('pointermove', (event) => {
  if (Home.drag && event.pointerId === Home.drag.pointer) return moveHomeDrag(event);
  if (Home.swipe && event.pointerId === Home.swipe.pointer) return moveHomeSwipe(event);
  const press = Home.press;
  if (!press || event.pointerId !== press.id) return;

  const point = homePoint(event);
  const dx = point.x - press.x;
  const dy = point.y - press.y;
  if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;

  clearTimeout(press.timer);
  Home.press = null;
  Home.swallowClick = true;
  if (Home.editing && press.appId) {
    beginHomeDrag(event, press);
  } else if (Math.abs(dx) > Math.abs(dy)) {
    Home.swipe = { pointer: event.pointerId, x: press.x, t: performance.now(), lastX: point.x, lastT: performance.now(), v: 0 };
    moveHomeSwipe(event);
  }
});

window.addEventListener('pointerup', (event) => endHomePointer(event, false));
window.addEventListener('pointercancel', (event) => endHomePointer(event, true));

function endHomePointer(event, cancelled) {
  if (Home.drag && event.pointerId === Home.drag.pointer) return dropHomeDrag(event, cancelled);
  if (Home.swipe && event.pointerId === Home.swipe.pointer) return endHomeSwipe(event);
  const press = Home.press;
  if (!press || event.pointerId !== press.id) return;
  clearTimeout(press.timer);
  Home.press = null;
  // In jiggle mode a tap on the wallpaper ends it; on an icon it does nothing.
  if (!cancelled && Home.editing && !press.appId && !Home.swallowClick) {
    Home.swallowClick = true;
    endHomeEdit();
  }
}

// What a click on an icon would do waits on what the press turned out to be.
homeScreen.addEventListener('click', (event) => {
  const remove = event.target.closest('.app-remove');
  if (remove && Home.editing) {
    event.stopPropagation();
    event.preventDefault();
    const icon = remove.closest('.app-icon[data-app]');
    if (icon) askRemoveApp(icon.dataset.app);
    return;
  }
  if (event.target.closest('.home-alert, .home-edit-done')) return;
  const dot = event.target.closest('.page-dots [data-page]');
  if (dot) {
    goHomePage(Number(dot.dataset.page));
    return;
  }
  if (Home.editing || Home.swallowClick) {
    event.stopPropagation();
    event.preventDefault();
    Home.swallowClick = false;
  }
}, true);

// The wheel turns the pages too: the phone is driven by a mouse.
homeScreen.addEventListener('wheel', (event) => {
  if (Home.drag || event.target.closest('.home-alert')) return;
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  const now = performance.now();
  if (Math.abs(delta) < 4 || now - Home.wheelAt < 380) return;
  Home.wheelAt = now;
  goHomePage(Home.page + (delta > 0 ? 1 : -1));
}, { passive: true });

// --- Swipe between pages ----------------------------------------------------

function moveHomeSwipe(event) {
  const swipe = Home.swipe;
  const point = homePoint(event);
  const now = performance.now();
  swipe.v = (point.x - swipe.lastX) / Math.max(1, now - swipe.lastT);
  swipe.lastX = point.x;
  swipe.lastT = now;
  let dx = point.x - swipe.x;
  // Past the first or the last page, it gives a little and no more.
  const atStart = Home.page === 0 && dx > 0;
  const atEnd = Home.page === Home.layout.pages.length - 1 && dx < 0;
  if (atStart || atEnd) dx *= 0.3;
  placeTrack(false, dx);
}

function endHomeSwipe(event) {
  const swipe = Home.swipe;
  Home.swipe = null;
  const dx = homePoint(event).x - swipe.x;
  const width = homePages.offsetWidth || 1;
  let page = Home.page;
  if (dx < -width * 0.25 || swipe.v < -0.45) page += 1;
  else if (dx > width * 0.25 || swipe.v > 0.45) page -= 1;
  goHomePage(page);
}

// --- Dragging an icon -------------------------------------------------------

function beginHomeDrag(event, press) {
  const source = homeScreen.querySelector(`.app-icon[data-app="${CSS.escape(press.appId)}"]`);
  if (!source) return;
  const box = homeBox(source);
  const floating = source.cloneNode(true);
  floating.classList.add('app-icon--floating');
  floating.classList.remove('is-placeholder');
  floating.querySelectorAll('.app-remove').forEach(el => el.remove());
  floating.style.width = `${box.width}px`;
  homeScreen.appendChild(floating);

  Home.drag = {
    pointer: event.pointerId,
    id: press.appId,
    floating,
    grabX: press.x - box.left,
    grabY: press.y - box.top,
    target: null,
    restTimer: 0,
    edgeTimer: 0,
    edgeSide: 0
  };
  source.classList.add('is-placeholder');
  moveHomeDrag(event);
}

function moveHomeDrag(event) {
  const drag = Home.drag;
  const point = homePoint(event);
  drag.floating.style.left = `${point.x - drag.grabX}px`;
  drag.floating.style.top = `${point.y - drag.grabY}px`;

  // Held at an edge: the next page comes, and keeps coming while it stays.
  const width = homeScreen.offsetWidth;
  const side = point.x < HOME_EDGE_PX ? -1 : point.x > width - HOME_EDGE_PX ? 1 : 0;
  if (side !== drag.edgeSide) {
    clearTimeout(drag.edgeTimer);
    drag.edgeSide = side;
    if (side) armHomeEdge();
  }

  const target = homeDropTarget(point);
  const key = target ? `${target.where}:${target.page}:${target.index}` : '';
  if (key === drag.targetKey) return;
  drag.targetKey = key;
  clearTimeout(drag.restTimer);
  // Moved on before the icons had made room: they wait for it to settle.
  drag.restTimer = setTimeout(() => placeDragged(target), 110);
}

function armHomeEdge() {
  const drag = Home.drag;
  drag.edgeTimer = setTimeout(() => {
    if (!Home.drag || !drag.edgeSide) return;
    const next = Home.page + drag.edgeSide;
    const { pages } = Home.layout;
    // Past the last page there is a new, empty one - unless the icon is
    // already alone on the last.
    if (next === pages.length) {
      const last = pages[pages.length - 1];
      if (last.length === 0 || (last.length === 1 && last[0] === drag.id)) return armHomeEdge();
      pages.push([]);
      drawHomeAnimated();
    }
    if (next >= 0 && next < Home.layout.pages.length) goHomePage(next);
    drag.targetKey = null;
    armHomeEdge();
  }, HOME_EDGE_MS);
}

// Where the dragged icon would go: { where: 'dock'|'page', page, index }.
function homeDropTarget(point) {
  const { layout } = Home;
  const id = Home.drag.id;
  const dockBox = homeBox(dock);
  if (point.y >= dockBox.top - 12) {
    const others = layout.dock.filter(other => other !== id);
    // A full dock takes nothing more.
    if (others.length >= HOME_DOCK_MAX) return null;
    const icons = [...dock.querySelectorAll('.app-icon[data-app]')].filter(el => el.dataset.app !== id);
    const index = icons.filter(el => {
      const box = homeBox(el);
      return box.left + box.width / 2 < point.x;
    }).length;
    return { where: 'dock', page: -1, index };
  }

  const grid = homeTrack.children[Home.page];
  if (!grid) return null;
  const box = homeBox(grid);
  const style = getComputedStyle(grid);
  const padLeft = parseFloat(style.paddingLeft) || 0;
  const padRight = parseFloat(style.paddingRight) || 0;
  const padTop = parseFloat(style.paddingTop) || 0;
  const colGap = parseFloat(style.columnGap) || 0;
  const rowGap = parseFloat(style.rowGap) || 0;
  const sample = homeScreen.querySelector('.home-page .app-icon[data-app]');
  const cellH = sample ? sample.offsetHeight : 86;
  const cellW = (box.width - padLeft - padRight - colGap * (HOME_COLS - 1)) / HOME_COLS;
  const col = Math.floor((point.x - box.left - padLeft + colGap / 2) / (cellW + colGap));
  const row = Math.floor((point.y - box.top - padTop + rowGap / 2) / (cellH + rowGap));
  const slot = Math.max(0, Math.min(HOME_ROWS - 1, row)) * HOME_COLS + Math.max(0, Math.min(HOME_COLS - 1, col));
  const others = layout.pages[Home.page].filter(other => other !== id);
  return { where: 'page', page: Home.page, index: Math.min(slot, others.length) };
}

function placeDragged(target) {
  const drag = Home.drag;
  if (!drag || !target) return;
  const { layout } = Home;
  const from = locateApp(layout, drag.id);
  if (!from) return;
  if (from.where === target.where && (from.where === 'dock' || from.page === target.page) && from.index === target.index) return;

  from.list.splice(from.index, 1);
  if (target.where === 'dock') {
    layout.dock.splice(target.index, 0, drag.id);
  } else {
    layout.pages[target.page].splice(target.index, 0, drag.id);
    overflowPages(layout, target.page);
  }
  Home.dirty = true;
  drawHomeAnimated();
}

function dropHomeDrag(event, cancelled) {
  const drag = Home.drag;
  clearTimeout(drag.restTimer);
  clearTimeout(drag.edgeTimer);
  if (!cancelled) placeDragged(homeDropTarget(homePoint(event)));
  Home.drag = null;

  // The icon lands in its place, then the place shows it again.
  const placeholder = homeScreen.querySelector(`.app-icon[data-app="${CSS.escape(drag.id)}"].is-placeholder`);
  const { floating } = drag;
  if (!placeholder) {
    floating.remove();
    return;
  }
  const box = homeBox(placeholder);
  floating.classList.add('is-landing');
  floating.style.left = `${box.left}px`;
  floating.style.top = `${box.top}px`;
  setTimeout(() => {
    floating.remove();
    placeholder.classList.remove('is-placeholder');
  }, 220);
}

function cancelHomeDrag() {
  const drag = Home.drag;
  if (!drag) return;
  clearTimeout(drag.restTimer);
  clearTimeout(drag.edgeTimer);
  drag.floating.remove();
  Home.drag = null;
  homeScreen.querySelectorAll('.is-placeholder').forEach(el => el.classList.remove('is-placeholder'));
}

// ---------------------------------------------------------------------------
// Taking an app off
// ---------------------------------------------------------------------------

function closeHomeAlert() {
  const alert = homeScreen.querySelector('.home-alert');
  if (alert) alert.remove();
}

function askRemoveApp(appId) {
  if (homeIsBase(appId)) return;
  closeHomeAlert();
  const name = labels[appId] || appId;
  const alert = document.createElement('div');
  alert.className = 'home-alert';
  alert.innerHTML = `
    <div class="home-alert__box" role="alertdialog" aria-modal="true" aria-labelledby="homeAlertTitle">
      <div class="home-alert__text">
        <strong id="homeAlertTitle">${escapeHtml(t('homescreen.remove.title', { name }))}</strong>
        <p>${escapeHtml(t('homescreen.remove.text'))}</p>
      </div>
      <button class="home-alert__btn danger" data-act="remove">${escapeHtml(t('homescreen.remove.confirm'))}</button>
      <button class="home-alert__btn cancel" data-act="cancel">${escapeHtml(t('common.cancel'))}</button>
    </div>
  `;
  alert.addEventListener('click', async (event) => {
    event.stopPropagation();
    const act = event.target.closest('[data-act]');
    // A click beside the box changes nothing, the way it does on a phone.
    if (!act) return;
    closeHomeAlert();
    if (act.dataset.act !== 'remove') return;
    const res = await nuiRequest('apps:uninstall', { app_id: appId });
    if (!res.ok) return;
    Phone.state.installed = (Phone.state.installed || []).filter(id => id !== appId);
    Home.dirty = true;
    const at = locateApp(Home.layout, appId);
    if (at) at.list.splice(at.index, 1);
    drawHomeAnimated();
  });
  homeScreen.appendChild(alert);
  alert.querySelector('[data-act="cancel"]').focus({ preventScroll: true });
}
