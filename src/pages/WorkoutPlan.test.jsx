import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import WorkoutPlan from './WorkoutPlan'

const t = k => k
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t, i18n: { language: 'en' } }) }))
vi.mock('../components/NavBar', () => ({ default: () => <nav data-testid="navbar" /> }))

describe('training plan', () => {
  it('before an upload shows the poster title and an empty scene with a file button', () => {
    render(<MemoryRouter><WorkoutPlan /></MemoryRouter>)
    expect(screen.getByRole('heading', { level: 1, name: 'trainingPlan.title' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'trainingPlan.emptyTitle' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'trainingPlan.chooseFile' })).toBeEnabled()
    expect(screen.getByText('trainingPlan.fileHint')).toBeInTheDocument()
  })
})
