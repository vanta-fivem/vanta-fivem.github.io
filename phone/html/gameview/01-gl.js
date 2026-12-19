// The game view, live, inside the page.
//
// CEF composites NUI over an already-rendered frame, which is why nothing in
// CSS can reach the game behind it. But the game's own backbuffer is reachable
// another way: FiveM hooks a WebGL texture and keeps it bound to the current
// frame. Bind a texture, run one specific sequence of texParameterf calls, and
// from then on that texture IS the game. Draw it on a quad and the canvas shows
// the live world - at whatever size the canvas happens to be.
//
// The sequence below is not arbitrary and must not be tidied up: the three
// TEXTURE_WRAP_T writes in that order are the signal the hook watches for.
// Same mechanism screenshot-basic uses through @citizenfx/three (CfxTexture);
// this is the dependency-free version.
//
// Reference: citizenfx/fivem ext/cfx-ui/src/app/app.component.ts
//            itschip/screencapture packages/gameview/webgl.ts

const GameViewKit = {};

(() => {
  'use strict';

  // The quad samples only the framed part of the game texture. Cropping here,
  // straight from the full-resolution frame into a canvas the exact size of the
  // box, is one resample. Cropping afterwards - render the whole screen, shrink
  // it with CSS, then blow it up again with a transform - was two, and each one
  // cost sharpness.
  const VERTEX_SHADER = `
    attribute vec2 a_position;
    attribute vec2 a_texcoord;
    uniform vec4 u_crop;
    varying vec2 textureCoordinate;
    void main() {
      gl_Position = vec4(a_position, 0.0, 1.0);
      textureCoordinate = u_crop.xy + a_texcoord * u_crop.zw;
    }
  `;

  // Shrinking and enlarging each lose detail in their own way, so each gets its
  // own remedy. Shrinking folds several source texels into one output pixel:
  // averaging four taps across that pixel's footprint lets them blend instead of
  // aliasing into shimmer. Enlarging spreads one texel over several pixels, which
  // reads as soft: a light unsharp mask, scaled with the magnification, puts the
  // edges back. Neither can invent detail the frame does not have.
  const FRAGMENT_SHADER = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif

    varying vec2 textureCoordinate;
    uniform sampler2D external_texture;
    uniform vec2 u_footprint;
    uniform vec2 u_srcTexel;
    uniform float u_sharpen;

    void main() {
      vec2 uv = textureCoordinate;
      vec2 q = u_footprint * 0.25;
      vec4 c = 0.25 * (
        texture2D(external_texture, uv + vec2(-q.x, -q.y)) +
        texture2D(external_texture, uv + vec2( q.x, -q.y)) +
        texture2D(external_texture, uv + vec2(-q.x,  q.y)) +
        texture2D(external_texture, uv + vec2( q.x,  q.y))
      );

      if (u_sharpen > 0.0) {
        vec4 n = texture2D(external_texture, uv + vec2(0.0,  u_srcTexel.y));
        vec4 s = texture2D(external_texture, uv + vec2(0.0, -u_srcTexel.y));
        vec4 e = texture2D(external_texture, uv + vec2( u_srcTexel.x, 0.0));
        vec4 w = texture2D(external_texture, uv + vec2(-u_srcTexel.x, 0.0));
        c = clamp(c + u_sharpen * (4.0 * c - (n + s + e + w)), 0.0, 1.0);
      }

      gl_FragColor = vec4(c.rgb, 1.0);
    }
  `;

  function makeShader(gl, type, src) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('shader non cree');
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    const log = gl.getShaderInfoLog(shader);
    if (log) console.error('[gameview]', log);
    return shader;
  }

  // Until the hook fires this holds one blue pixel, which is also how we find
  // out whether we are running inside the game at all.
  function createTexture(gl) {
    const tex = gl.createTexture();

    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      new Uint8Array([0, 0, 255, 255]));

    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);

    // The hook sequence. Order matters; do not collapse or reorder.
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    return tex;
  }

  function createBuffers(gl) {
    const vertexBuff = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuff);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    // Straight through, corner for corner. The game texture already arrives in
    // GL orientation, so flipping v here is what turns the picture upside down
    // - not what fixes it.
    const texBuff = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, texBuff);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);

    return { vertexBuff, texBuff };
  }

  function createProgram(gl) {
    const program = gl.createProgram();
    if (!program) throw new Error('programme non cree');

    gl.attachShader(program, makeShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
    gl.attachShader(program, makeShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
    gl.linkProgram(program);
    gl.useProgram(program);

    return {
      program,
      vloc: gl.getAttribLocation(program, 'a_position'),
      tloc: gl.getAttribLocation(program, 'a_texcoord')
    };
  }

  Object.assign(GameViewKit, { createTexture, createBuffers, createProgram });
})();
