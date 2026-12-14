import { describe, it, expect } from 'vitest'
import { studioInitials, studioIconSvg, studioIconDataUri, ICON_COLORS } from './studioIcon'

describe('studio tab icon', () => {
  it('uses up to two initials, letters only', () => {
    expect(studioInitials('Laurence Berman')).toBe('LB')
    expect(studioInitials("Naomie's Studio")).toBe('NS')
    expect(studioInitials('סטודיו שקט')).toBe('סש')
    expect(studioInitials('yoga')).toBe('Y')
    expect(studioInitials('')).toBe('F')
    expect(studioInitials('<script> "x"')).toBe('SX')
  })

  it('a hostile name can never reach the SVG markup', () => {
    const svg = studioIconSvg({ name: '</text><script>alert(1)</script>', cover_color: 'rose' })
    expect(svg).not.toMatch(/script|alert|\(/)
    expect(svg.match(/<text/g)).toHaveLength(1)
    expect(svg).toContain('>T</text></svg>')
    expect(svg).toContain(ICON_COLORS.rose)
  })

  it('falls back to the default colour and encodes as a data URI', () => {
    const uri = studioIconDataUri({ name: 'Laurence Berman', cover_color: 'nonsense' })
    expect(uri.startsWith('data:image/svg+xml,')).toBe(true)
    expect(decodeURIComponent(uri)).toContain(ICON_COLORS.blue)
    expect(decodeURIComponent(uri)).toContain('>LB</text>')
  })
})
