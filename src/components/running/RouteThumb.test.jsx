import React from 'react'
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import RouteThumb from './RouteThumb'

describe('RouteThumb', () => {
  it('shows a placeholder icon for missing or too-short geometry', () => {
    for (const g of [null, undefined, [], [[32, 34]], 'nope']) {
      const { container, unmount } = render(<RouteThumb geometry={g} />)
      expect(container.querySelector('path[stroke="#e8702a"]')).toBeNull()
      unmount()
    }
  })

  it('draws a polyline that stays inside the 100×100 viewBox', () => {
    const line = [[32.08, 34.78], [32.085, 34.781], [32.09, 34.78]]
    const { container } = render(<RouteThumb geometry={line} />)
    const d = container.querySelector('path[stroke="#e8702a"]').getAttribute('d')
    const nums = d.match(/-?\d+(\.\d+)?/g).map(Number)
    expect(nums.length).toBe(line.length * 2)
    for (const n of nums) expect(n >= 0 && n <= 100).toBe(true)
  })

  it('handles a zero-length route (all points equal) without NaN', () => {
    const { container } = render(<RouteThumb geometry={[[32, 34], [32, 34]]} />)
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/)
  })
})
