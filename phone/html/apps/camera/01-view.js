function cameraView(ctx) {
  const { root } = ctx;
    const FILTERS = [
      { value: 'normal', label: 'camera.filterNormal' },
      { value: 'bw', label: 'camera.filterBw' },
      { value: 'vintage', label: 'camera.filterVintage' },
      { value: 'saturated', label: 'camera.filterSaturated' }
    ];

    ctx.filter = 'normal';
    ctx.lastShot = '';
    ctx.shooting = false;

    // Opening this app switches the view to the engine's own phone camera:
    // first person, phone held up, your own ped out of frame. Before that,
    // every photo was taken through the gameplay camera and had the back of
    // your own head in it.
    //
    // So the whole screen is the viewfinder, and the photo is the screen minus
    // the HUD. The phone stays where it always sits, its screen transparent so
    // it never blocks the shot, and carries the controls.
    root.innerHTML = '';

    const view = document.createElement('div');
    view.className = 'camview';
    view.innerHTML = `
      <div class="camview__stage">
        <div class="camview__live" id="camLive">
          <canvas id="camStream" class="camview__stream"></canvas>
          <div class="camview__wait" id="camWait">${t('camera.preview')}</div>
          <div class="camview__grid"></div>
        </div>
      </div>
      <i class="camview__corner tl"></i><i class="camview__corner tr"></i>
      <i class="camview__corner bl"></i><i class="camview__corner br"></i>

      <div class="camview__top keeps-focus">
        <button id="camExit" class="camview__icon" title="${t('common.close')}" aria-label="${t('common.close')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-close"></use></svg></button>
        <div class="camview__seg" id="camOrient">
          <button data-mode="portrait">${t('camera.portrait')}</button>
          <button data-mode="landscape">${t('camera.landscape')}</button>
        </div>
        <div class="camview__tools">
          <button id="camPaste" class="camview__icon" title="${t('camera.paste')}" aria-label="${t('camera.paste')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-gallery"></use></svg></button>
          <button id="camGridBtn" class="camview__icon is-on" title="${t('camera.grid')}" aria-label="${t('camera.grid')}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-grid"></use></svg></button>
        </div>
      </div>

      <div class="camview__zoom" id="camZoom" hidden>1,0x</div>
      <div class="camview__hint" id="camHint"></div>

      <div class="camview__bottom keeps-focus">
        <div class="camview__filters" id="camFilters"></div>
        <div class="camview__controls">
          <button id="camLast" class="camview__thumb" title="${t('camera.last')}" aria-label="${t('camera.last')}"></button>
          <button id="camShutter" class="camview__shutter" aria-label="${t('camera.shutter')}"><span></span></button>
          <button id="camFlip" class="camview__icon camview__flip" title="${t('camera.flip')}" aria-label="${t('camera.flip')}" aria-pressed="false"><svg class="i" viewBox="0 0 24 24"><use href="#icon-camera-flip"></use></svg></button>
        </div>
      </div>

      <div class="camview__flash" id="camFlash"></div>

      <div id="camPanel" class="keeps-focus"></div>
    `;

    document.getElementById('appScreen').appendChild(view);
    document.body.classList.add('camera-live');

    const flash = view.querySelector('#camFlash');
    const thumb = view.querySelector('#camLast');
    const panel = view.querySelector('#camPanel');
    const filtersRow = view.querySelector('#camFilters');
    const hint = view.querySelector('#camHint');
    const shutter = view.querySelector('#camShutter');
    const gridBtn = view.querySelector('#camGridBtn');
    const orient = view.querySelector('#camOrient');

    const live = view.querySelector('#camLive');
    const stream = view.querySelector('#camStream');
    const wait = view.querySelector('#camWait');
    const zoomBadge = view.querySelector('#camZoom');
    ctx.gameView = null;
    ctx.camZoomLevel = 1;

  Object.assign(ctx, { FILTERS, view, flash, thumb, panel, filtersRow, hint, shutter, gridBtn, orient, live, stream, wait, zoomBadge });
}
