function cameraGameview(ctx) {
  const { live, stream, activeCrop, sizeCanvasToBox, feedCrop } = ctx;
  Object.assign(ctx, { startGameView, stopGameView, paintPreview });
    async function startGameView() {
      if (typeof createGameView !== 'function') {
        return { ok: false, reason: 'gameview.js non charge' };
      }

      const handle = createGameView(stream);
      if (!handle) return { ok: false, reason: 'WebGL indisponible' };

      ctx.gameView = handle;
      sizeCanvasToBox();
      feedCrop();

      // The hook does not fire on the first frame, and outside the game it
      // never fires at all - which is exactly how the browser preview and a
      // driver without the hook get told apart from the real thing.
      for (let i = 0; i < 10; i++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        if (handle.isLive()) break;
      }

      if (!handle.isLive()) {
        handle.dispose();
        ctx.gameView = null;
        return { ok: false, reason: 'texture du jeu absente' };
      }

      live.classList.add('streaming', 'has-frame');
      live.style.backgroundImage = '';

      nuiPost('previewSource', { source: 'gameview', detail: `${stream.width}x${stream.height}` });
      return { ok: true };
    }

    function stopGameView() {
      if (ctx.gameView) {
        ctx.gameView.dispose();
        ctx.gameView = null;
      }
      live.classList.remove('streaming');
    }

    // The capture is the whole window; the box shows only the framed part of
    // it, scaled to fit. Done with background sizing rather than a canvas so
    // repainting a few times a second stays cheap.
    ctx.lastPreview = '';

    function paintPreview(image) {
      if (ctx.gameView) return;
      ctx.lastPreview = image;

      const crop = activeCrop();
      const box = live.getBoundingClientRect();
      if (!box.width || !crop.width) return;

      const W = window.innerWidth || 1920;
      const H = window.innerHeight || 1080;
      const scale = box.width / crop.width;

      live.style.backgroundImage = `url('${image}')`;
      live.style.backgroundSize = `${W * scale}px ${H * scale}px`;
      live.style.backgroundPosition = `${-crop.left * scale}px ${-crop.top * scale}px`;
      live.classList.add('has-frame');
      void box;
    }
}
