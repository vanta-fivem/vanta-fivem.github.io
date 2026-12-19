function cameraCrop(ctx) {
  const { live } = ctx;
  Object.assign(ctx, { framingCrop, activeCrop, sizeCanvasToBox, feedCrop });
    // The frame is centred on the screen, because in first person the centre
    // of the screen is what is in front of the player. It used to sit in the
    // space beside the phone, on the belief that a capture would contain the
    // phone - but the phone is hidden for the capture (body.capturing), so that
    // never protected anything. It only moved the frame off to the side, which
    // is why the camera was photographing something other than what you faced,
    // and it threw away most of the screen: 40% of the width in portrait, less
    // in landscape. Now it is the largest rectangle of the format the screen
    // holds, which is also the most detail any zoom has to work with.
    function framingCrop() {
      const W = window.innerWidth || 1920;
      const H = window.innerHeight || 1080;
      const aspect = phoneCameraOrientation === 'portrait' ? 3 / 4 : 16 / 9;

      let w = W;
      let h = W / aspect;
      if (h > H) {
        h = H;
        w = H * aspect;
      }

      // In a selfie the frame is centred on the face instead (17/11/2026):
      // GTA's selfie keeps it off to one side, and it moves with the arm
      // (client/09-selfie.lua sends where it is). Kept inside the screen.
      const f = ctx.focus;
      const cx = f ? f.x * W : W / 2;
      const cy = f ? f.y * H : H / 2;
      const within = (value, max) => Math.max(0, Math.min(max, value));
      return { left: within(cx - w / 2, W - w), top: within(cy - h / 2, H - h), width: w, height: h };
    }

    // Zooming is tightening the frame, nothing more. The engine is not involved
    // and never finds out: this is the rectangle the viewfinder shows and the
    // rectangle the shutter keeps, so the two cannot disagree.
    function activeCrop() {
      const crop = framingCrop();
      if (ctx.camZoomLevel <= 1) return crop;

      const width = crop.width / ctx.camZoomLevel;
      const height = crop.height / ctx.camZoomLevel;
      return {
        left: crop.left + (crop.width - width) / 2,
        top: crop.top + (crop.height - height) / 2,
        width,
        height
      };
    }

    // The canvas is exactly the box, in real screen pixels - the phone's own
    // scaling included, which is why this measures the box on screen rather
    // than reading its CSS size. Anything smaller and the preview is upscaled
    // by the browser; anything larger is drawn and thrown away every frame.
    function sizeCanvasToBox() {
      if (!ctx.gameView) return;
      const box = live.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const dpr = window.devicePixelRatio || 1;
      ctx.gameView.resize(box.width * dpr, box.height * dpr);
    }

    // Hands the current crop to the shader. Called on every zoom step, so it
    // does no layout work of its own beyond the one measurement.
    function feedCrop() {
      if (!ctx.gameView) return;
      const W = window.innerWidth || 1920;
      const H = window.innerHeight || 1080;
      const dpr = window.devicePixelRatio || 1;
      const c = activeCrop();
      ctx.gameView.setCrop(c.left / W, c.top / H, c.width / W, c.height / H, W * dpr, H * dpr);
    }

}
