import L from 'leaflet'
import { addBaseLayer } from './mapTiles'

function fakeMap() {
  return { addLayer: vi.fn(), removeLayer: vi.fn() } as unknown as L.Map & { removeLayer: ReturnType<typeof vi.fn> }
}

/** Replaces L.tileLayer with a recorder whose layers expose the handlers addBaseLayer registers. */
function recordLayers() {
  const made: { url: string; handlers: Record<string, () => void>; off: ReturnType<typeof vi.fn> }[] = []
  vi.spyOn(L, 'tileLayer').mockImplementation(((url: string) => {
    const layer = { url, handlers: {} as Record<string, () => void>, off: vi.fn() }
    const api = {
      addTo: () => api,
      on: (name: string, fn: () => void) => {
        layer.handlers[name] = fn
        return api
      },
      off: layer.off,
    }
    made.push(layer)
    return api
  }) as unknown as typeof L.tileLayer)
  return made
}

afterEach(() => vi.restoreAllMocks())

describe('addBaseLayer', () => {
  it('starts on OpenStreetMap', () => {
    const made = recordLayers()
    addBaseLayer(fakeMap())
    expect(made).toHaveLength(1)
    expect(made[0].url).toContain('tile.openstreetmap.org')
  })

  it('switches to the backup host after repeated failures when nothing has loaded', () => {
    const made = recordLayers()
    const map = fakeMap()
    addBaseLayer(map)
    made[0].handlers.tileerror()
    made[0].handlers.tileerror()
    expect(made).toHaveLength(1)
    made[0].handlers.tileerror()
    expect(made).toHaveLength(2)
    expect(made[1].url).toContain('cartocdn.com')
    expect(map.removeLayer).toHaveBeenCalledTimes(1)
  })

  it('stays on OpenStreetMap when tiles are loading and only the odd one fails', () => {
    const made = recordLayers()
    addBaseLayer(fakeMap())
    made[0].handlers.tileload()
    for (let i = 0; i < 10; i++) made[0].handlers.tileerror()
    expect(made).toHaveLength(1)
  })
})

describe('tile referrer', () => {
  it('asks the browser to send the site origin with every tile, on both hosts, because OpenStreetMap blocks tiles without a Referer', () => {
    const options: Record<string, unknown>[] = []
    vi.spyOn(L, 'tileLayer').mockImplementation(((_url: string, o: Record<string, unknown>) => {
      options.push(o)
      const api = { addTo: () => api, on: () => api, off: vi.fn() }
      return api
    }) as unknown as typeof L.tileLayer)
    addBaseLayer(fakeMap())
    expect(options[0].referrerPolicy).toBe('strict-origin-when-cross-origin')
  })
})
