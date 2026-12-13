import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import WeeklyMileageChart from './WeeklyMileageChart'

// Translation keys are enough here; the real strings are tested by i18n, not the chart.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k) => k, i18n: { language: 'en' } }),
}))

const PAST = '#8494a4'
const CURRENT = '#e8702a'
const PLOT_H = 220 - 26 - 26

// 12 Mondays ending 2026-12-07; week 5 is the biggest, the current (last) week is small.
const KM = [1, 2, 3, 4, 5, 20, 7, 8, 9, 10, 11, 3]
const weekly = KM.map((km, i) => ({
  week_start: new Date(Date.UTC(2026, 8, 21 + 7 * i)).toISOString().slice(0, 10),
  distance_m: km * 1000,
  duration_s: km * 300,
  elevation_gain_m: 0,
  runs: 1,
}))

// barPath() draws "M x,baseline V … Q x,top …": pull out x, top and height.
function bars(container) {
  return [...container.querySelectorAll('path[fill]')]
    .filter(p => [PAST, CURRENT].includes(p.getAttribute('fill')))
    .map(p => {
      const d = p.getAttribute('d')
      const [x, base] = d.slice(1, d.indexOf('V')).split(',').map(Number)
      const top = Number(d.slice(d.indexOf('Q') + 1).split(' ')[0].split(',')[1])
      return { x, h: base - top, fill: p.getAttribute('fill') }
    })
}

describe('WeeklyMileageChart', () => {
  it('draws one bar and one focusable column per week (12)', () => {
    const { container } = render(<WeeklyMileageChart weekly={weekly} />)
    expect(bars(container)).toHaveLength(12)
    expect(container.querySelectorAll('rect[tabindex="0"]')).toHaveLength(12)
  })

  it('highlights only the current (last) week', () => {
    const { container } = render(<WeeklyMileageChart weekly={weekly} />)
    const b = bars(container)
    expect(b.filter(x => x.fill === CURRENT)).toHaveLength(1)
    expect(b.filter(x => x.fill === PAST)).toHaveLength(11)
    const cur = b.find(x => x.fill === CURRENT)
    expect(cur.x).toBe(Math.max(...b.map(x => x.x)))
  })

  it('scales bars in proportion, with the biggest week the tallest bar inside the plot', () => {
    const { container } = render(<WeeklyMileageChart weekly={weekly} />)
    const b = bars(container)
    const hMax = Math.max(...b.map(x => x.h))
    expect(b.findIndex(x => x.h === hMax)).toBe(KM.indexOf(20))
    expect(hMax).toBeLessThanOrEqual(PLOT_H)
    expect(hMax).toBeGreaterThan(PLOT_H * 0.5) // headroom for the value label, not a squashed chart
    b.forEach((x, i) => expect(x.h / hMax).toBeCloseTo(KM[i] / 20, 2))
  })

  it('labels the max and current bars with their values', () => {
    render(<WeeklyMileageChart weekly={weekly} />)
    expect(screen.getByText('20.0')).toBeInTheDocument()
    expect(screen.getByText('3.0')).toBeInTheDocument()
  })

  it('converts to miles', () => {
    render(<WeeklyMileageChart weekly={weekly} unit="mi" />)
    expect(screen.getByText('12.4')).toBeInTheDocument() // 20 km
  })

  it('gives each column an accessible name with the formatted distance', () => {
    render(<WeeklyMileageChart weekly={weekly} />)
    expect(screen.getByLabelText(/^Dec 7: 3 km, 1 running\.runs$/)).toBeInTheDocument()
  })

  it('switches to a table, newest week first', () => {
    render(<WeeklyMileageChart weekly={weekly} />)
    fireEvent.click(screen.getByRole('button', { name: /running\.showTable/ }))
    const rows = screen.getAllByRole('row').slice(1) // skip header
    expect(rows).toHaveLength(12)
    expect(rows[0]).toHaveTextContent('Dec 7')
    expect(rows[0]).toHaveTextContent('3 km')
  })

  it('renders a goal line when a weekly goal is set', () => {
    const { container } = render(<WeeklyMileageChart weekly={weekly} goalKm={30} />)
    expect(container.querySelector('line[stroke-dasharray]')).not.toBeNull()
  })

  it('renders nothing for an empty series and survives all-zero weeks', () => {
    const { container } = render(<WeeklyMileageChart weekly={[]} />)
    expect(container).toBeEmptyDOMElement()
    const zeros = weekly.map(w => ({ ...w, distance_m: 0 }))
    const r = render(<WeeklyMileageChart weekly={zeros} />)
    expect(bars(r.container)).toHaveLength(0)
    expect(r.container.querySelectorAll('rect[tabindex="0"]')).toHaveLength(12)
  })

  it('renders hostile text as text, not markup', () => {
    const evil = [{ ...weekly[0], week_start: '<img src=x onerror=alert(1)>' }]
    const { container } = render(<WeeklyMileageChart weekly={evil} />)
    expect(container.querySelector('img')).toBeNull()
  })

  it('labels the x-axis by month (the month holding most of each week), not by date', () => {
    const { container } = render(<WeeklyMileageChart weekly={weekly} />)
    // Weeks of Sep 21 … Dec 7: Sep 21 is SEP (1 week, too narrow to label), Sep 28–Oct 26 are OCT
    // (Thursday Oct 1 rule), Nov 2–23 are NOV, Nov 30 + Dec 7 are DEC.
    const labels = [...container.querySelectorAll('[data-month-label]')].map(n => n.textContent)
    expect(labels).toEqual(['OCT', 'NOV', 'DEC'])
    expect(screen.queryByText('running.thisWeekShort')).toBeNull()
    expect(screen.queryByText('Dec 7')).toBeNull() // no per-week dates on the axis (tooltips/table keep them)
  })
})
