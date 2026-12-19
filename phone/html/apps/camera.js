// Kept outside render() so the orientation the player picked survives leaving
// the app and coming back, the way a phone remembers how you last held it.
let phoneCameraOrientation = 'portrait';

registerPhoneApp('camera', {
  icon: 'camera',
  // It takes the whole screen and hands the mouse to the game: put away, the
  // phone closes it rather than keeping it for the next opening.
  closeWithPhone: true,
  render(root) {
    const ctx = { root };
    cameraView(ctx);
    cameraCrop(ctx);
    cameraGameview(ctx);
    cameraShot(ctx);
    cameraEvents(ctx);
  }
});
