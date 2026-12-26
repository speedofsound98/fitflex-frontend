import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import NutritionProfileForm from './NutritionProfileForm'
import authFetch from '../utils/authFetch'
import { computeTargets } from '../utils/nutritionCalc'

const t = k => k
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t, i18n: { language: 'en' } }) }))
vi.mock('../utils/authFetch', () => ({ default: vi.fn() }))

const PROFILE = { sex: 'female', goalDir: 'maintain', age: 30, weight: 60, height: 165, runsPerWeek: 3, runMin: 40, strengthPerWeek: 0, strengthMin: 0 }

describe('nutrition profile form', () => {
  beforeEach(() => authFetch.mockReset())

  it('asks for the basics before it can calculate', async () => {
    authFetch.mockImplementation(() => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }))
    render(<NutritionProfileForm />)
    expect(screen.getByText('nutrition.profile.enterBasics')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'nutrition.profile.submit' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'nutrition.profile.otherSex', pressed: true })).toBeInTheDocument()
  })

  it('previews the same targets as computeTargets and saves them', async () => {
    const onSaved = vi.fn()
    const goal = computeTargets(PROFILE)
    authFetch.mockImplementation((u, opts) => Promise.resolve({ ok: true, json: () => Promise.resolve(opts?.method === 'PATCH' ? { goal } : { profile: PROFILE }) }))
    render(<NutritionProfileForm onSaved={onSaved} />)
    expect(await screen.findByText(String(goal.calories))).toBeInTheDocument()
    expect(screen.getByText(String(goal.protein))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'nutrition.profile.female', pressed: true })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'nutrition.profile.submit' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(goal))
    const body = JSON.parse(authFetch.mock.calls.find(c => c[1]?.method === 'PATCH')[1].body)
    expect(body.goal).toEqual(goal)
  })
})
