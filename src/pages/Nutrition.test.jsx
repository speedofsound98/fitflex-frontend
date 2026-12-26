import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Nutrition from './Nutrition'
import authFetch from '../utils/authFetch'

const t = (k, o) => (o?.count != null ? `${k}:${o.count}` : k)
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t, i18n: { language: 'en' } }) }))
vi.mock('../components/NavBar', () => ({ default: () => <nav data-testid="navbar" /> }))
vi.mock('../utils/authFetch', () => ({ default: vi.fn() }))

const json = data => Promise.resolve({ ok: true, json: () => Promise.resolve(data) })
const GOAL = { protein: 100, carbs: 200, fat: 60, calories: 2000, water: 2000 }

function setup(day) {
  authFetch.mockImplementation(() => json(day))
  render(<MemoryRouter><Nutrition /></MemoryRouter>)
}

describe('nutrition', () => {
  beforeEach(() => authFetch.mockReset())

  it('an empty day shows the poster title and an empty scene', async () => {
    setup({ entries: [], totals: { protein: 0, carbs: 0, fat: 0, calories: 0 }, water: 0, goal: GOAL })
    expect(screen.getByRole('heading', { level: 1, name: 'nutrition.title' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'nutrition.emptyToday' })).toBeInTheDocument()
    expect(screen.queryByText('nutrition.overGoal')).not.toBeInTheDocument()
  })

  it('lists entries with a mode tag and flags a macro over its goal in words', async () => {
    setup({
      entries: [
        { id: 1, name: 'Oats × 1 (40g dry)', protein: 5, carbs: 27, fat: 3, calories: 150, mode: 'estimate' },
        { id: 2, name: 'Shakshuka', protein: 130, carbs: 20, fat: 30, calories: 700, mode: 'exact' },
      ],
      totals: { protein: 135, carbs: 47, fat: 33, calories: 850 },
      water: 500,
      goal: GOAL,
    })
    expect(await screen.findByText('Shakshuka')).toHaveAttribute('dir', 'auto')
    expect(screen.getByText('nutrition.estTag')).toBeInTheDocument()
    expect(screen.getByText('nutrition.exactTag')).toBeInTheDocument()
    expect(screen.getAllByText('nutrition.overGoal')).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'nutrition.deleteEntry' })).toHaveLength(2)
    expect(screen.getByText(/nutrition\.items:2/)).toBeInTheDocument()
  })
})
