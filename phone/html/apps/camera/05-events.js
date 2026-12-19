function cameraEvents(ctx) {
  const { view, thumb, panel, shutter, gridBtn, wait, zoomBadge, feedCrop, startGameView, stopGameView, paintPreview, applyOrientation, refreshHint, shoot } = ctx;
    // Where the face is in a selfie, a few times a second (client/
    // 09-selfie.lua): the frame glides there over the frames in between
    // (02-crop.js), instead of jumping at each message.
    let focusTarget = null;
    let gliding = false;
    function redrawFrame() {
      if (ctx.gameView) feedCrop();
      else if (ctx.lastPreview) paintPreview(ctx.lastPreview);
    }
    function glide() {
      if (!focusTarget) { gliding = false; return; }
      const f = ctx.focus || focusTarget;
      ctx.focus = { x: f.x + (focusTarget.x - f.x) * 0.2, y: f.y + (focusTarget.y - f.y) * 0.2 };
      redrawFrame();
      requestAnimationFrame(glide);
    }
    function setFocus(data) {
      if (!data || data.off) {
        focusTarget = null;
        ctx.focus = null;
        redrawFrame();
        return;
      }
      focusTarget = { x: Number(data.x) || 0.5, y: Number(data.y) || 0.5 };
      if (!gliding) { gliding = true; requestAnimationFrame(glide); }
    }

    // The shutter fires from two places: this button, and a left click while
    // the cursor is out in the game (client.lua forwards that as a message).
    function onMessage(event) {
      const { action } = event.data || {};
      if (action === 'selfieFocus') setFocus(event.data.data);
      if (action === 'shutter') shoot();
      if (action === 'focus') refreshHint();
      if (action === 'preview' && event.data.data) paintPreview(event.data.data.image);

      // Zoom arrives already eased, one value per frame while it moves, so
      // this only has to pass it on. No transition: it would chase a value
      // that has already moved on.
      if (action === 'zoom' && event.data.data) {
        ctx.camZoomLevel = Math.max(1, Number(event.data.data.zoom) || 1);

        zoomBadge.textContent = `${ctx.camZoomLevel.toFixed(1).replace('.', ',')}x`;
        zoomBadge.hidden = ctx.camZoomLevel <= 1.01;
        zoomBadge.classList.toggle('is-far', ctx.camZoomLevel > 2.5);

        // Zoom now arrives every frame while it eases, so the fallback redraws
        // the frame it already has at the new crop instead of blanking to the
        // waiting label on each step and flickering through the whole glide.
        if (ctx.gameView) {
          feedCrop();
        } else if (ctx.lastPreview) {
          paintPreview(ctx.lastPreview);
        }
      }
    }

    window.addEventListener('message', onMessage);

    shutter.onclick = shoot;

    thumb.onclick = () => {
      if (ctx.lastShot) openApp('gallery');
    };

    view.querySelector('#camExit').onclick = () => showHome();

    // The grid stays as it was left, the camera closed and opened again: kept
    // in the page's storage, a choice of this PC (on unless turned off).
    const GRID_KEY = 'phone.camera.grid';
    function showGrid(on) {
      view.classList.toggle('no-grid', !on);
      gridBtn.classList.toggle('is-on', on);
    }
    let gridOn = true;
    try { gridOn = localStorage.getItem(GRID_KEY) !== 'off'; } catch (err) { /* storage off */ }
    showGrid(gridOn);
    gridBtn.onclick = () => {
      gridOn = !gridOn;
      showGrid(gridOn);
      try { localStorage.setItem(GRID_KEY, gridOn ? 'on' : 'off'); } catch (err) { /* storage off */ }
    };

    // The lens: the game's own view, or the selfie camera facing the player
    // (client/09-selfie.lua). The camera always opens on the rear one.
    const flipBtn = view.querySelector('#camFlip');
    let selfie = false;
    flipBtn.onclick = () => {
      selfie = !selfie;
      flipBtn.setAttribute('aria-pressed', String(selfie));
      flipBtn.classList.toggle('is-flipped', selfie);
      if (!selfie) setFocus(null);
      nuiPost('cameraLens', { selfie });
    };

    // The same importer as Photos (main/10-image-import.js), with the
    // camera's filter applied to what comes in.
    view.querySelector('#camPaste').onclick = () => openImportSheet(panel, {
      filter: ctx.filter,
      onSaved: (prepared) => {
        push(t('app.camera'), t('camera.photoSaved'));
        ctx.lastShot = prepared.full;
        thumb.style.backgroundImage = `url('${prepared.thumb}')`;
        thumb.classList.add('filled');
      }
    });

    applyOrientation();
    nuiPost('cameraMode', { active: true });
    refreshHint();

    // Ask for the good one first; fall back to repeated captures if the game
    // texture is not there, which is the case in the browser preview.
    startGameView().then(result => {
      if (result.ok) {
        nuiPost('previewRate', { interval: -1 });
        return;
      }
      nuiPost('previewSource', { source: 'screenshots', detail: result.reason });
      wait.textContent = t('camera.previewFrames');
    });

    onAppTeardown(() => {
      focusTarget = null;
      window.removeEventListener('message', onMessage);
      stopGameView();
      view.remove();
      document.body.classList.remove('camera-live', 'camera-landscape');
      nuiPost('cameraMode', { active: false });
    });
}
