// Each app's name, in the phone's language (locales/*.json, "app.<id>").
const labels = {};
['phone', 'contacts', 'messages', 'settings', 'bank', 'maps', 'camera', 'gallery', 'flux',
  'ember', 'market', 'services', 'home', 'garage', 'darkchat', 'appstore', 'calculator', 'notes', 'clock', 'mail', 'announces']
  .forEach(id => Object.defineProperty(labels, id, { enumerable: true, get: () => t(`app.${id}`) }));

const glyphs = {
  phone: 'phone',
  contacts: 'person',
  messages: 'messages',
  settings: 'gear',
  bank: 'bank',
  maps: 'pin',
  camera: 'camera',
  gallery: 'gallery',
  flux: 'flux',
  ember: 'sk-logo',
  market: 'car',
  services: 'briefcase',
  home: 'home',
  garage: 'garage',
  darkchat: 'terminal',
  appstore: 'appstore',
  calculator: 'calculator',
  notes: 'notes',
  clock: 'clock',
  mail: 'mail',
  announces: 'megaphone'
};

function resourceName() {
  return typeof GetParentResourceName === 'function' ? GetParentResourceName() : 'vanta_phone';
}

