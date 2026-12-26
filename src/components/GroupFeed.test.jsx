import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import GroupFeed from './GroupFeed'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k, o) => (o?.count != null ? `${k}:${o.count}` : o?.n != null ? `${k}:${o.n}` : k), i18n: { language: 'en' } }),
}))
vi.mock('../utils/authFetch', () => ({ default: (...a) => globalThis.fetch(...a) }))

const POSTS = [{ id: 7, user_id: 2, user_name: 'Ben Sample', content: 'שבת בבוקר?', comment_count: 2, created_at: new Date(Date.now() - 5 * 60000).toISOString() }]
function respond(body, comments = []) {
  globalThis.fetch = vi.fn((url) => Promise.resolve({
    ok: true,
    json: () => Promise.resolve(/comments$/.test(url) ? { comments } : body),
  }))
}

describe('group feed', () => {
  beforeEach(() => localStorage.setItem('userId', '1'))
  afterEach(() => localStorage.clear())

  it('a members-only feed shows the locked empty state', async () => {
    respond({ feedPrivate: true })
    render(<GroupFeed groupId={3} isMember={false} isAdmin={false} />)
    expect(await screen.findByRole('heading', { name: 'groups.feed.lockedTitle' })).toBeInTheDocument()
  })

  it('no posts: an empty state that invites members to post', async () => {
    respond({ posts: [] })
    render(<GroupFeed groupId={3} isMember isAdmin={false} />)
    expect(await screen.findByRole('heading', { name: 'groups.feed.emptyTitle' })).toBeInTheDocument()
    expect(screen.getByText('groups.feed.emptyBody')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'groups.feed.postPlaceholder' })).toBeInTheDocument()
  })

  it('posts and comments keep the writer\'s direction; the toggle says how many comments', async () => {
    respond({ posts: POSTS }, [{ id: 1, user_id: 1, user_name: 'Ada Example', content: 'In!', created_at: new Date().toISOString() }])
    render(<GroupFeed groupId={3} isMember isAdmin={false} />)
    expect(await screen.findByText('שבת בבוקר?')).toHaveAttribute('dir', 'auto')
    expect(screen.getByText('groups.feed.minutesAgo:5')).toBeInTheDocument()
    const toggle = screen.getByRole('button', { name: 'groups.feed.comments:2' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    await waitFor(() => expect(screen.getByText('In!')).toHaveAttribute('dir', 'auto'))
    expect(screen.getByRole('button', { name: 'groups.feed.deleteComment' })).toBeInTheDocument() // own comment
    expect(screen.queryByRole('button', { name: 'groups.feed.deletePost' })).not.toBeInTheDocument() // someone else's post
  })

  it('the admin gets the broadcast box', async () => {
    respond({ posts: [] })
    render(<GroupFeed groupId={3} isMember isAdmin />)
    expect(await screen.findByText('groups.feed.broadcastTitle')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'groups.feed.compose' }))
    expect(screen.getByRole('button', { name: 'groups.feed.sendAll' })).toBeDisabled()
  })
})
