(function () {
  'use strict';

  const { createTexture, createBuffers, createProgram } = GameViewKit;
  // Returns a handle, or null when there is no WebGL at all. A handle is not a
  // promise that the game is there - ask isLive() for that, a few frames later.
  window.createGameView = function createGameView(canvas) {
    let gl;
    try {
      gl = canvas.getContext('webgl', {
        antialias: false,
        depth: false,
        stencil: false,
        alpha: false,
        desynchronized: true,
        preserveDrawingBuffer: true,
        failIfMajorPerformanceCaveat: false
      });
    } catch (err) {
      gl = null;
    }
    if (!gl) return null;

    let tex;
    let loc = null;
    try {
      tex = createTexture(gl);
      const { program, vloc, tloc } = createProgram(gl);
      const { vertexBuff, texBuff } = createBuffers(gl);

      gl.useProgram(program);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(gl.getUniformLocation(program, 'external_texture'), 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuff);
      gl.vertexAttribPointer(vloc, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(vloc);

      gl.bindBuffer(gl.ARRAY_BUFFER, texBuff);
      gl.vertexAttribPointer(tloc, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(tloc);

      loc = {
        crop: gl.getUniformLocation(program, 'u_crop'),
        footprint: gl.getUniformLocation(program, 'u_footprint'),
        srcTexel: gl.getUniformLocation(program, 'u_srcTexel'),
        sharpen: gl.getUniformLocation(program, 'u_sharpen')
      };

      // Whole frame, no sharpening, until told otherwise.
      gl.uniform4f(loc.crop, 0, 0, 1, 1);
      gl.uniform2f(loc.footprint, 0, 0);
      gl.uniform2f(loc.srcTexel, 0, 0);
      gl.uniform1f(loc.sharpen, 0);

      gl.viewport(0, 0, canvas.width, canvas.height);
    } catch (err) {
      console.error('[gameview]', err);
      return null;
    }

    const view = {
      canvas,
      gl,
      frames: 0,
      disposed: false,

      crop: { x: 0, y: 0, w: 1, h: 1, srcW: 1920, srcH: 1080 },

      resize(width, height) {
        if (view.disposed) return;
        const w = Math.max(1, Math.round(width));
        const h = Math.max(1, Math.round(height));
        if (canvas.width === w && canvas.height === h) return;
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
        view.applyCrop();
      },

      // x, y, w, h are fractions of the screen, measured from the top-left the
      // way the page measures. srcW and srcH are the frame's real pixel size,
      // which is what decides whether this crop is being shrunk or enlarged.
      setCrop(x, y, w, h, srcW, srcH) {
        view.crop = { x, y, w, h, srcW: srcW || view.crop.srcW, srcH: srcH || view.crop.srcH };
        view.applyCrop();
      },

      applyCrop() {
        if (view.disposed || !loc) return;
        const { x, y, w, h, srcW, srcH } = view.crop;

        // The texture's v runs bottom-up and the page's y runs top-down.
        gl.uniform4f(loc.crop, x, 1 - (y + h), w, h);
        gl.uniform2f(loc.footprint, w / canvas.width, h / canvas.height);
        gl.uniform2f(loc.srcTexel, 1 / srcW, 1 / srcH);

        // Output pixels per source pixel. Above 1 the crop is being enlarged,
        // and the further above, the more it needs the edges put back. Capped,
        // because past a point sharpening only draws halos.
        const magnification = canvas.width / (w * srcW);
        gl.uniform1f(loc.sharpen, magnification > 1 ? Math.min(0.32, (magnification - 1) * 0.16) : 0);
      },

      // Outside the game the texture never changes from that one blue pixel.
      // Sampling a handful of points is enough to tell the two apart - a frame
      // of GTA is never uniformly pure blue, not even a clear sky.
      isLive() {
        if (view.disposed || view.frames < 2) return false;
        const w = canvas.width;
        const h = canvas.height;
        const spots = [
          [w >> 1, h >> 1],
          [w >> 2, h >> 2],
          [(w * 3) >> 2, (h * 3) >> 2]
        ];
        const px = new Uint8Array(4);
        for (const [x, y] of spots) {
          gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          if (px[0] !== 0 || px[1] !== 0 || px[2] !== 255) return true;
        }
        return false;
      },

      dispose() {
        if (view.disposed) return;
        view.disposed = true;
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      }
    };

    let frame = 0;
    const render = () => {
      if (view.disposed) return;
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.finish();
      view.frames++;
      frame = requestAnimationFrame(render);
    };
    render();

    return view;
  };
})();
