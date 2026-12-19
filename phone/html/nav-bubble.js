// Apps open from their icon on the home screen, and close back into it.
//
// The app screen is seen through a rounded rectangle (clip-path: inset) that
// starts on the icon and grows to the whole screen, rounded corners included.
// A face in the icon's colours fills it on the way, then fades so the app
// shows through; closing runs it all backwards, into wherever the icon is.
// clip-path is the one property here that is not compositor-only, but it only
// re-clips a single screen; the face carrying the colours moves by transform.
// Called from openApp() and showHome() in main/06-apps.js; the rest of the
// screen machinery (tokens, clearScreenAnim) is nav.js.

// Where an icon sits in a screen, in the screen's own pixels. Offsets rather
// than getBoundingClientRect: the icons' pop-in animation and the phone being
// scaled down on short monitors would both skew a measured rectangle.
function iconBox(icon, screen) {
  let x = 0;
  let y = 0;
  let node = icon;
  for (; node && node !== screen; node = node.offsetParent) {
    // Offsets count from inside the parent's border (the dock has one).
    const parent = node.offsetParent;
    x += node.offsetLeft + (parent ? parent.clientLeft : 0);
    y += node.offsetTop + (parent ? parent.clientTop : 0);
  }
  if (node !== screen || !icon.offsetWidth) return null;

  return {
    x, y,
    w: icon.offsetWidth,
    h: icon.offsetHeight,
    radius: getComputedStyle(icon).borderTopLeftRadius,
    width: screen.offsetWidth,
    height: screen.offsetHeight
  };
}

function iconShape(box) {
  const right = box.width - box.x - box.w;
  const bottom = box.height - box.y - box.h;
  return `inset(${box.y}px ${right}px ${bottom}px ${box.x}px round ${box.radius})`;
}

function fullShape(screen) {
  return `inset(0px round ${getComputedStyle(screen).borderTopLeftRadius})`;
}

function onIcon(box) {
  return `translate(${box.x}px, ${box.y}px) scale(${box.w / box.width}, ${box.h / box.height})`;
}

// Laid over the whole screen and squeezed onto the icon by transform, so the
// icon's gradient is stretched rather than cut out: on the icon, it looks like
// the icon itself.
function bubbleFace(screen, icon, box, startOnIcon) {
  const face = document.createElement('div');
  const look = getComputedStyle(icon);
  face.className = startOnIcon ? 'bubble-face' : 'bubble-face is-gone';
  face.style.backgroundColor = look.backgroundColor;
  face.style.backgroundImage = look.backgroundImage;
  face.style.transform = startOnIcon ? onIcon(box) : 'none';
  face.style.willChange = 'transform, opacity';
  screen.appendChild(face);
  return face;
}

function openScreenFrom(fromEl, toEl, icon) {
  const box = icon && !prefersReducedMotion() ? iconBox(icon, fromEl) : null;
  if (!box) {
    switchScreen(fromEl, toEl, 'forward');
    return;
  }

  const token = beginTransition(fromEl, toEl);
  if (!token) return;
  clearScreenAnim(fromEl);
  clearScreenAnim(toEl);

  // Both screens share their geometry, so the hidden app screen is shaped from
  // the home screen's measurements.
  const face = bubbleFace(toEl, icon, box, true);
  toEl.style.clipPath = iconShape(box);
  toEl.classList.remove('hidden');
  fromEl.style.willChange = 'transform, opacity';
  flushStyles(toEl);

  requestAnimationFrame(() => {
    if (token !== screenTransitionToken) return;
    toEl.classList.add('bubble-in');
    fromEl.classList.add('bubble-home-in', 'bubble-behind');
    toEl.style.clipPath = fullShape(fromEl);
    face.style.transform = 'none';
    face.classList.add('is-gone');

    afterTransition(toEl, () => {
      if (token !== screenTransitionToken) return;
      fromEl.classList.add('hidden');
      clearScreenAnim(fromEl);
      clearScreenAnim(toEl);
      endTransition(token);
    }, 'clip-path');
  });
}

function closeScreenTo(fromEl, toEl, icon) {
  if (!icon || prefersReducedMotion()) {
    switchScreen(fromEl, toEl, 'back');
    return;
  }

  // Closed while still opening: shrink from the size the bubble has reached,
  // not from the whole screen.
  const reached = getComputedStyle(fromEl).clipPath;
  // The icon is measured on the home screen, so it has to be displayed first;
  // the app screen still covers it.
  toEl.classList.remove('hidden');
  const box = iconBox(icon, toEl);
  if (!box) {
    switchScreen(fromEl, toEl, 'back');
    return;
  }

  const token = beginTransition(fromEl, toEl);
  if (!token) return;
  clearScreenAnim(fromEl);
  clearScreenAnim(toEl);

  const face = bubbleFace(fromEl, icon, box, false);
  fromEl.style.clipPath = reached && reached !== 'none' ? reached : fullShape(fromEl);
  toEl.classList.add('bubble-behind');
  toEl.style.willChange = 'transform, opacity';
  flushStyles(fromEl);

  requestAnimationFrame(() => {
    if (token !== screenTransitionToken) return;
    fromEl.classList.add('bubble-out');
    toEl.classList.add('bubble-home-out');
    toEl.classList.remove('bubble-behind');
    fromEl.style.clipPath = iconShape(box);
    face.style.transform = onIcon(box);
    face.classList.remove('is-gone');

    afterTransition(fromEl, () => {
      if (token !== screenTransitionToken) return;
      fromEl.classList.add('hidden');
      clearScreenAnim(fromEl);
      clearScreenAnim(toEl);
      endTransition(token);
    }, 'clip-path');
  });
}
