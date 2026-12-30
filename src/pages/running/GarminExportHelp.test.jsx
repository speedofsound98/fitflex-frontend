import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import GarminExportHelp from './GarminExportHelp'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (_k, def) => def }) }))

describe('GarminExportHelp', () => {
  it('is collapsed by default and lists the three ways to get files out of Garmin', () => {
    const { container } = render(<GarminExportHelp />)
    expect(container.querySelector('details').open).toBe(false)
    expect(screen.getByText('Where do I find my files in Garmin?')).toBeInTheDocument()
    expect(screen.getByText('Your whole running history')).toBeInTheDocument()
    expect(screen.getByText('One run at a time')).toBeInTheDocument()
    expect(screen.getByText('Straight from your watch')).toBeInTheDocument()
  })

  it('says where the runs are in an export that was already unzipped', () => {
    render(<GarminExportHelp />)
    expect(screen.getByText('DI_CONNECT / DI-Connect-Uploaded-Files')).toBeInTheDocument()
  })

  it('links to the exact Garmin pages, opening safely in a new tab', () => {
    render(<GarminExportHelp />)
    const links = screen.getAllByRole('link', { hidden: true })
    expect(links.map(a => a.getAttribute('href'))).toEqual([
      'https://www.garmin.com/account/datamanagement/',
      'https://connect.garmin.com/modern/activities',
    ])
    for (const a of links) {
      expect(a.getAttribute('target')).toBe('_blank')
      expect(a.getAttribute('rel')).toBe('noopener noreferrer')
    }
  })
})
