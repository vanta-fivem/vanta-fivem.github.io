const phoneEl = document.getElementById('phone');
const lockScreen = document.getElementById('lockScreen');
const homeScreen = document.getElementById('homeScreen');
const appScreen = document.getElementById('appScreen');
// The home screen's own elements are in main/14-home.js.
const dock = document.getElementById('dock');
const appContent = document.getElementById('appContent');
const appTitle = document.getElementById('appTitle');

const Phone = {
  apps: {},
  state: {
    sim: null,
    installed: ['phone', 'contacts', 'messages', 'settings'],
    settings: { theme: 'dark' },
    ringtones: [],
    badges: { messages: 0, calls: 0, voicemail: 0, fluxNotifs: 0, fluxDms: 0, emberLikes: 0, emberMessages: 0 },
    appStore: [],
    hasNetwork: false
  }
};

const PhoneIntents = {
  smsTo: '',
  callNumber: '',
  callNow: false,     // with callNumber: dial it at once (callFromApp)
  callVideo: false,   // with callNow: a video call
  mapPoint: null,     // Maps opens on this place: { x, y, name } (a position sent by text)
  contactNumber: '',  // the Contacts app opens on this number: its card, or a new one
  fluxPost: ''       // Flux opens on this post (a post sent by text)
};

// Detect the real thing rather than listing every preview address: FiveM
// injects GetParentResourceName into the NUI frame and serves the page from
// nui:// or https://cfx-nui-<resource>/. Everything else - file://, localhost,
// a LAN address opened from a phone - is a design preview and gets the mock
// backend, so the preview keeps working from any device on the network.
