import L from 'leaflet'

const OSM = {
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
}
// Same OpenStreetMap data from a different host, used when the first one is blocked, down or rate limiting us.
const BACKUP = {
  url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
  attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/attributions">CARTO</a>',
}
const FAILURES_BEFORE_SWITCH = 3
// OpenStreetMap serves an "Access blocked" picture to requests that carry no Referer. Setting it on each tile image
// (rather than relying on the page's policy, which an installed copy of the app can keep from an older version) makes
// the browser send the site's origin with every tile.
const REFERRER = 'strict-origin-when-cross-origin'

/** Adds the base map. If the first tile host keeps failing and nothing has loaded, it switches to the backup host. */
export function addBaseLayer(map: L.Map): void {
  let loaded = 0
  let failed = 0
  let layer = L.tileLayer(OSM.url, { maxZoom: 19, attribution: OSM.attribution, referrerPolicy: REFERRER }).addTo(map)
  layer.on('tileload', () => loaded++)
  layer.on('tileerror', () => {
    if (++failed < FAILURES_BEFORE_SWITCH || loaded > 0) return
    layer.off()
    map.removeLayer(layer)
    layer = L.tileLayer(BACKUP.url, { maxZoom: 19, attribution: BACKUP.attribution, subdomains: 'abcd', referrerPolicy: REFERRER }).addTo(map)
  })
}

export const osmLink = (lat: number, lon: number) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=15/${lat}/${lon}`
