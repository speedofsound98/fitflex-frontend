import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k) => k }) }))

// mapTiles reads the key when it loads, so each case loads it fresh.
async function load(key) {
  vi.resetModules()
  vi.stubEnv('VITE_MAPTILER_KEY', key)
  const tiles = await import('../../utils/mapTiles')
  const { default: Toggle } = await import('./MapLayerToggle')
  return { tiles, Toggle }
}
function Harness({ tiles, Toggle }) {
  const [layer, setLayer] = tiles.useMapLayer()
  return <div><span data-testid="url">{layer.url}</span><Toggle layer={layer} onChange={setLayer} /></div>
}

describe('Map / Satellite', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllEnvs())

  it('without a MapTiler key: street map only, no switch', async () => {
    const { tiles, Toggle } = await load('')
    expect(tiles.SATELLITE_LAYER).toBeNull()
    expect(tiles.layerFor('satellite')).toBe(tiles.STREET_LAYER)
    const { container } = render(<Harness tiles={tiles} Toggle={Toggle} />)
    expect(container.querySelector('[role=radiogroup]')).toBeNull()
    expect(screen.getByTestId('url').textContent).toContain('tile.openstreetmap.org')
  })

  it('a key pasted with a stray line break or spaces still works', async () => {
    const { tiles } = await load('\n  fake-test-key \n')
    expect(tiles.SATELLITE_LAYER.url).toBe('https://api.maptiler.com/maps/hybrid/256/{z}/{x}/{y}.jpg?key=fake-test-key')
  })

  it('a malformed key is ignored (never put into tile URLs)', async () => {
    const { tiles } = await load('abc"/><script>')
    expect(tiles.SATELLITE_LAYER).toBeNull()
  })

  it('with a key: switches to satellite with labels, remembers it, and every map follows', async () => {
    const { tiles, Toggle } = await load('fake-test-key')
    expect(tiles.SATELLITE_LAYER.url).toBe('https://api.maptiler.com/maps/hybrid/256/{z}/{x}/{y}.jpg?key=fake-test-key')
    expect(tiles.SATELLITE_LAYER.attribution).toContain('MapTiler')
    expect(tiles.SATELLITE_LAYER.attribution).toContain('OpenStreetMap')
    render(<><Harness tiles={tiles} Toggle={Toggle} /><Harness tiles={tiles} Toggle={Toggle} /></>)
    const urls = () => screen.getAllByTestId('url').map(u => u.textContent)
    expect(urls().every(u => u.includes('openstreetmap'))).toBe(true)
    await act(async () => { fireEvent.click(screen.getAllByRole('radio', { name: 'running.map.satellite' })[0]) })
    expect(urls().every(u => u.includes('api.maptiler.com'))).toBe(true) // both maps switched
    expect(localStorage.getItem('fitflex.mapLayer')).toBe('satellite')
    expect(screen.getAllByRole('radio', { name: 'running.map.satellite' })[1]).toHaveAttribute('aria-checked', 'true')
  })
})
