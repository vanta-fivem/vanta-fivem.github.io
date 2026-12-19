// The GTA V map, in tiles, read with Leaflet (vendor/leaflet). Used by Maps
// and wherever the phone shows a place. Places are given as the game counts
// them: x towards the east, y towards the north.
//
// The tiles come from Config.Maps.Tiles (sent with the phone's state), by
// default github.com/CreepPork/GTAV-Maps served by jsDelivr: 256 px tiles,
// zoom 0 to 7, the whole map 85.9 px wide at zoom 0 and twice as wide at each
// zoom.
//
// Where a game point falls on them was measured against known places (the
// Del Perro pier and its wheel, Mission Row, Legion Square, Sandy Shores,
// Paleto Bay, Fort Zancudo, the Fleeca banks) - within about ten metres. In a
// 256 px basis at zoom 0: px = 0.02072 x + 117.3, py = 172.8 - 0.0205 y. GTA_K
// turns that basis into these tiles.

const GTA_TILES_DEFAULT = 'https://cdn.jsdelivr.net/gh/CreepPork/GTAV-Maps@master/{style}/{z}-{x}_{y}.png';
const GTA_K = 1375 / 16 / 256;
const GTA_CRS = L.extend({}, L.CRS.Simple, {
  transformation: new L.Transformation(0.02072 * GTA_K, 117.3 * GTA_K, -0.0205 * GTA_K, 172.8 * GTA_K)
});
// What the square map image covers, as game points (its four edges).
const GTA_BOUNDS = L.latLngBounds([-4058, -5661], [8429, 6694]);
// The sea around the island, behind tiles still loading or off the image.
const GTA_SEA = { atlas: '#0fa8d2', road: '#1862ad', satellite: '#143f5f' };

// The smoothing the street names get from level 7 (52-gta-map.css): a slight
// blur rounds off the staircase of their pixels, then their edge is drawn in
// again, firm but anti-aliased. Wider for names blown up to twice their size.
document.body.insertAdjacentHTML('beforeend', `<svg class="gta-defs" width="0" height="0" aria-hidden="true" focusable="false">
  <filter id="gtaNamesNative"><feGaussianBlur stdDeviation="0.55"/><feComponentTransfer><feFuncA type="linear" slope="2.6" intercept="-0.55"/></feComponentTransfer></filter>
  <filter id="gtaNamesLarge"><feGaussianBlur stdDeviation="0.9"/><feComponentTransfer><feFuncA type="linear" slope="3" intercept="-0.9"/></feComponentTransfer></filter>
</svg>`);

// The plan view: the bright atlas, or the game's dark road map - its night
// version - when the phone is in dark mode.
const gtaPlanStyle = () => (phoneEl.classList.contains('theme-light') ? 'atlas' : 'road');

// Leaflet's lat/lng are the game's y/x.
const gtaLatLng = (x, y) => L.latLng(Number(y), Number(x));
const gtaPoint = (latlng) => ({ x: Math.round(latlng.lng * 10) / 10, y: Math.round(latlng.lat * 10) / 10 });

function gtaTilesUrl(style) {
  const template = typeof Phone.state.mapTiles === 'string' && Phone.state.mapTiles ? Phone.state.mapTiles : GTA_TILES_DEFAULT;
  return template.replace('{style}', style);
}

// A map in `el`. Its style can be changed (map.setGtaStyle) and it says when
// the tiles do not come (onTilesFailed) - no network, or a wrong address.
function createGtaMap(el, { style = 'atlas', center = null, zoom = 4, onTilesFailed = null } = {}) {
  const map = L.map(el, {
    crs: GTA_CRS,
    minZoom: 2,
    maxZoom: 8,
    zoomSnap: 0.5,
    zoomDelta: 0.5,
    wheelPxPerZoomLevel: 90,
    zoomControl: false,
    attributionControl: false,
    maxBounds: GTA_BOUNDS.pad(0.08),
    maxBoundsViscosity: 0.85
  });

  // Zooming asks for the tiles of another level, which take a moment to come:
  // the sea colour showed through meanwhile, blue patches flashing on and off
  // (08/11). Under the sharp tiles lies the same map from a low level - a few
  // tiles, loaded once, stretched to any zoom - so what shows meanwhile is the
  // map, blurred, until the sharp tiles cover it. Those are fetched once the
  // zoom ends, not for every level passed through on the way.
  const layerOptions = { minZoom: 0, maxZoom: 8, bounds: GTA_BOUNDS, noWrap: true, updateWhenZooming: false };
  let layer = null;
  let backdrop = null;
  let failures = 0;
  map.setGtaStyle = (name) => {
    if (layer) layer.remove();
    if (backdrop) backdrop.remove();
    el.style.background = GTA_SEA[name] || GTA_SEA.atlas;
    el.dataset.style = name;
    backdrop = L.tileLayer(gtaTilesUrl(name), { ...layerOptions, maxNativeZoom: 3, keepBuffer: 8 }).addTo(map);
    layer = L.tileLayer(gtaTilesUrl(name), { ...layerOptions, maxNativeZoom: 7, keepBuffer: 3 });
    layer.on('tileerror', () => {
      failures += 1;
      if (failures === 4 && onTilesFailed) onTilesFailed();
    });
    layer.on('tileload', () => { failures = 0; });
    layer.addTo(map);
  };
  map.setGtaStyle(style);

  // The street names: the same tiles' "street" set, the names alone on a clear
  // ground, laid over whichever style is shown (in a pane of their own, above
  // the map's tiles and under the pins). Shown or not with map.setGtaStreets.
  //
  // Their letters are hard pixels, no anti-aliasing, so a slanted name is a
  // staircase (10/11). Each level is drawn from the next one up at half size
  // - tiles of 128 px, one level further - which smooths the letters, and
  // makes the names readable at zoom 5, where their own tiles are noise.
  // From level 7, the last, there is nothing finer: data-names tells the
  // stylesheet how far its tiles are blown up, and it smooths them to match.
  map.createPane('gtaStreets').style.zIndex = 250;
  const streets = L.tileLayer(gtaTilesUrl('street'), {
    ...layerOptions, tileSize: 128, zoomOffset: 1, maxNativeZoom: 6, keepBuffer: 3, pane: 'gtaStreets'
  });
  map.setGtaStreets = (on) => {
    if (on) streets.addTo(map);
    else streets.remove();
  };
  map.on('zoomend', () => {
    const blowUp = Math.pow(2, map.getZoom() - 7);
    el.dataset.names = blowUp < 0.9 ? 'fine' : blowUp < 1.6 ? 'native' : 'large';
  });
  map.setView(center || gtaLatLng(0, 0), zoom);
  return map;
}

// A pin, the colour of its kind (52-gta-map.css).
function gtaPin(kind) {
  return L.divIcon({
    className: 'gta-marker',
    html: `<span class="gta-pin gta-pin--${kind}"><svg class="i" viewBox="0 0 24 24"><use href="#icon-pin"></use></svg></span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30]
  });
}

// The player: a blue dot, and a cone towards where they face.
function gtaMeIcon() {
  return L.divIcon({
    className: 'gta-marker',
    html: '<span class="gta-me"><span class="gta-me__cone"></span><span class="gta-me__dot"></span></span>',
    iconSize: [44, 44],
    iconAnchor: [22, 22]
  });
}

// The game's heading turns counter-clockwise from north; CSS turns clockwise.
function gtaSetHeading(marker, heading) {
  const cone = marker.getElement() && marker.getElement().querySelector('.gta-me__cone');
  if (cone && Number.isFinite(Number(heading))) cone.style.transform = `rotate(${-Number(heading)}deg)`;
}

function gtaDistance(a, b) {
  if (!a || !b) return null;
  return Math.hypot(Number(a.x) - Number(b.x), Number(a.y) - Number(b.y));
}

function gtaDistanceText(metres) {
  if (metres === null || !Number.isFinite(metres)) return '';
  return metres < 1000 ? t('maps.metres', { n: Math.round(metres / 10) * 10 }) : t('maps.km', { n: (metres / 1000).toFixed(1).replace('.', ',') });
}

// Satellite, unless the plan was picked in Maps the last time; kept on this PC
// like the control center's switches (main/15-control-center.js). A place in
// a text is drawn the same way.
const GTA_STYLE_KEY = 'phone.mapStyle';

function gtaChosenStyle() {
  let plan = false;
  try { plan = localStorage.getItem(GTA_STYLE_KEY) === 'plan'; } catch (err) { /* storage off */ }
  return plan ? gtaPlanStyle() : 'satellite';
}

function gtaChooseStyle(satellite) {
  try { localStorage.setItem(GTA_STYLE_KEY, satellite ? 'satellite' : 'plan'); } catch (err) { /* storage off */ }
}

// The street names in Maps, shown unless they were turned off there; kept on
// this PC the same way.
const GTA_STREETS_KEY = 'phone.mapStreets';

function gtaStreetsShown() {
  try { return localStorage.getItem(GTA_STREETS_KEY) !== 'off'; } catch (err) { return true; }
}

function gtaChooseStreets(on) {
  try { localStorage.setItem(GTA_STREETS_KEY, on ? 'on' : 'off'); } catch (err) { /* storage off */ }
}

// The map around a place, as the background of a w x h box with the place in
// its middle: a place shown without a map to drag (a position in a text). Each
// tile the box overlaps is a layer of its own - one tile alone left the sea
// colour beside it whenever the place was near its edge.
function gtaTileStyle(x, y, z, w, h) {
  const p = GTA_CRS.latLngToPoint(gtaLatLng(x, y), z);
  const left = p.x - w / 2;
  const top = p.y - h / 2;
  const style = gtaChosenStyle();
  const layers = [];
  for (let tx = Math.floor(left / 256); tx <= Math.floor((left + w - 1) / 256); tx += 1) {
    for (let ty = Math.floor(top / 256); ty <= Math.floor((top + h - 1) / 256); ty += 1) {
      const url = gtaTilesUrl(style).replace('{z}', z).replace('{x}', tx).replace('{y}', ty);
      layers.push(`url('${url}') ${Math.round(tx * 256 - left)}px ${Math.round(ty * 256 - top)}px no-repeat`);
    }
  }
  return `background:${layers.join(', ')}, ${GTA_SEA[style]}`;
}
