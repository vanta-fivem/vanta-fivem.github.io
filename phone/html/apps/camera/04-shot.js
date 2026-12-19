function cameraShot(ctx) {
  const { FILTERS, view, flash, thumb, filtersRow, hint, shutter, orient, live, framingCrop, activeCrop, sizeCanvasToBox, feedCrop } = ctx;
  Object.assign(ctx, { applyOrientation, refreshHint, shoot });

    // Turning the phone only swaps the frame's dimensions - it keeps its
    // position, and everything outside it is untouched.
    function applyOrientation() {
      document.body.classList.toggle('camera-landscape', phoneCameraOrientation === 'landscape');
      [...orient.children].forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === phoneCameraOrientation);
      });
      if (ctx.gameView) {
        // The box changes shape with the format, so it is measured once the
        // layout has actually swapped.
        requestAnimationFrame(() => {
          sizeCanvasToBox();
          feedCrop();
        });
      } else {
        live.classList.remove('has-frame');
      }
    }

    [...orient.children].forEach(btn => {
      btn.onclick = () => {
        phoneCameraOrientation = btn.dataset.mode;
        applyOrientation();
      };
    });

    FILTERS.forEach(item => {
      const chip = document.createElement('button');
      chip.className = `camview__chip ${item.value === ctx.filter ? 'active' : ''}`;
      chip.textContent = t(item.label);
      chip.onclick = () => {
        ctx.filter = item.value;
        [...filtersRow.children].forEach(child => child.classList.remove('active'));
        chip.classList.add('active');
      };
      filtersRow.appendChild(chip);
    });

    // Aiming and pointing are two different modes and the mouse buttons swap
    // meaning between them, so the prompt has to say which one is live.
    function refreshHint() {
      const aiming = document.body.classList.contains('mouse-free');
      hint.innerHTML = aiming
        ? t('camera.helpCapture')
        : t('camera.helpAim');
      view.classList.toggle('is-aiming', aiming);
    }

    function playFlash() {
      flash.classList.remove('fire');
      void flash.offsetWidth;
      flash.classList.add('fire');
    }

    async function shoot() {
      if (ctx.shooting) return;
      ctx.shooting = true;
      shutter.classList.add('busy');

      try {
        const crop = activeCrop();
        const zoom = ctx.camZoomLevel;

        const capture = await withPhoneHidden(() => nuiPost('capturePhoto', { zoom }));
        if (!capture.ok) {
          push(t('app.camera'), capture.error || t('camera.unavailable'));
          return;
        }

        playFlash();

        // Zoomed, the game rendered the zoomed view itself (client/
        // 05-capture-calls.lua): the whole frame is the picture, at full
        // resolution. Otherwise a zoomed shot is the viewfinder's crop,
        // enlarged back to the size an unzoomed one would be. High quality
        // (14/11): up to 1.6 MB, well under what the server takes (2.5 MB).
        const optical = capture.optical === true;
        const prepared = await prepareShot(capture.image, ctx.filter, {
          crop: optical ? framingCrop() : crop,
          minOutput: optical ? null : framingCrop(),
          maxSize: 2560,
          quality: 0.93,
          maxBytes: 1600000
        });
        // Straight into Photos, and straight on to the next shot (14/11):
        // no Delete / Continue screen in between any more. The photo pops
        // into the corner thumbnail; deleting it is done in Photos, which
        // the thumbnail opens.
        ctx.lastShot = prepared.full;
        thumb.style.backgroundImage = `url('${prepared.thumb}')`;
        thumb.classList.add('filled');
        thumb.classList.remove('just-shot');
        void thumb.offsetWidth;
        thumb.classList.add('just-shot');

        const saved = await trackGallerySave(nuiRequest('gallery:add', {
          image_data: prepared.full,
          thumb_data: prepared.thumb,
          filter: ctx.filter,
          place: capture.place || ''
        }));
        if (!saved.ok) push(t('app.camera'), saved.error || t('camera.saveFailed'));
      } finally {
        ctx.shooting = false;
        shutter.classList.remove('busy');
      }
    }

}
