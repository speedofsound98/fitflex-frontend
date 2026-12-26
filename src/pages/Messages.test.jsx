import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Messages from './Messages'
import authFetch from '../utils/authFetch'

const t = (k, o) => (o?.count != null ? `${k}:${o.count}` : k)
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t, i18n: { language: 'en' } }) }))
vi.mock('../components/NavBar', () => ({ default: () => <nav data-testid="navbar" /> }))
vi.mock('../utils/authFetch', () => ({ default: vi.fn() }))

const json = (data, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(data) })
const now = new Date().toISOString()

function setup({ inbox = [], thread = [], url = '/messages' } = {}) {
  authFetch.mockImplementation((u, opts) => {
    if (u.endsWith('/messages/inbox')) return json({ conversations: inbox })
    if (opts?.method === 'POST') return json({ message: { id: 99, sender_type: 'user', sender_id: 7, content: JSON.parse(opts.body).content, created_at: now } })
    return json({ messages: thread })
  })
  render(<MemoryRouter initialEntries={[url]}><Messages /></MemoryRouter>)
}

describe('messages', () => {
  beforeEach(() => {
    localStorage.setItem('userId', '7')
    localStorage.setItem('userRole', 'user')
    authFetch.mockReset()
  })

  it('with no conversations shows the poster title and an empty scene with a way forward', async () => {
    setup()
    expect(screen.getByRole('heading', { level: 1, name: 'messages.title' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'messages.emptyTitle' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /messages\.findStudio/ })).toHaveAttribute('href', '/studios')
  })

  it('marks unread conversations with a "new" tag, only when they are for me', async () => {
    setup({
      inbox: [
        { partner_type: 'studio', partner_id: 1, partner_name: 'Calm Hands', content: 'See you Monday', created_at: now, read: false, recipient_type: 'user', recipient_id: 7 },
        { partner_type: 'user', partner_id: 2, partner_name: 'Dana Example', content: 'Thanks!', created_at: now, read: false, recipient_type: 'user', recipient_id: 2 },
      ],
    })
    expect(await screen.findByText('Calm Hands')).toBeInTheDocument()
    expect(screen.getAllByText('messages.unread')).toHaveLength(1)
    expect(screen.getByText('See you Monday')).toHaveAttribute('dir', 'auto')
    expect(screen.getByText('messages.pickTitle')).toBeInTheDocument()
  })

  it('an open conversation with no messages says so, and sending adds the bubble', async () => {
    setup({ url: '/messages?type=studio&id=1&name=Calm%20Hands' })
    expect(await screen.findByText('messages.threadEmpty')).toBeInTheDocument()
    expect(screen.getByText('messages.noOthers')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'messages.back' })).toBeInTheDocument()

    const send = screen.getByRole('button', { name: 'messages.send' })
    expect(send).toBeDisabled()
    fireEvent.change(screen.getByRole('textbox', { name: 'messages.inputLabel' }), { target: { value: 'Hello there' } })
    fireEvent.click(send)
    await waitFor(() => expect(screen.getAllByText('Hello there')[0]).toHaveAttribute('dir', 'auto'))
    expect(authFetch).toHaveBeenCalledWith(expect.stringContaining('/messages/studio/1'), expect.objectContaining({ method: 'POST' }))
  })
})
