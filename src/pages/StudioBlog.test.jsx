// A studio writes its own posts: verified → live at once, otherwise sent for approval;
// it edits and deletes only its own. Also the Hebrew "verified" badge's gender.
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import i18n from '../i18n'
import StudioBlog from './StudioBlog'
import { PostForm } from './AdminBlog'
import StudioCard from '../components/StudioCard'

vi.mock('../components/NavBar', () => ({ default: () => null }))

const MINE = { id: 10, slug: 'my-post', title: 'My post', lang: 'en', status: 'published', mine: true, translation_of: null }
const BY_ADMIN = { id: 11, slug: 'admin-post', title: 'About Laurence', lang: 'en', status: 'published', mine: false, translation_of: null }

let calls
function mockApi({ verified = true, posts = [MINE, BY_ADMIN], saveStatus } = {}) {
  calls = []
  vi.stubGlobal('fetch', vi.fn(async (url, init = {}) => {
    const u = new URL(url, 'http://x')
    calls.push({ path: u.pathname, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : undefined })
    if (u.pathname.endsWith('/studio/blog') && (init.method || 'GET') === 'GET') {
      return { ok: true, status: 200, json: async () => ({ verified, posts }) }
    }
    if (/\/studio\/blog/.test(u.pathname) && init.method === 'DELETE') return { ok: true, status: 200, json: async () => ({ ok: true }) }
    if (/\/studio\/blog/.test(u.pathname)) {
      const status = saveStatus ?? (verified ? 'published' : 'pending')
      return { ok: true, status: 201, json: async () => ({ post: { ...MINE, status } }) }
    }
    if (/\/studios\/\d+$/.test(u.pathname)) return { ok: true, status: 200, json: async () => ({ studio: { slug: 'laurence-berman' } }) }
    return { ok: false, status: 404, json: async () => ({}) }
  }))
}
const page = () => render(<MemoryRouter><StudioBlog /></MemoryRouter>)

beforeEach(async () => {
  await i18n.changeLanguage('en')
  localStorage.setItem('userId', '2'); localStorage.setItem('authToken', 't'); localStorage.setItem('userRole', 'studio')
  vi.spyOn(window, 'confirm').mockReturnValue(true)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); localStorage.clear() })

describe('StudioBlog', () => {
  it('no posts yet: an illustrated empty state and the New post button', async () => {
    mockApi({ posts: [] })
    page()
    expect(await screen.findByRole('heading', { name: 'No posts yet' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Blog')
    expect(screen.getByRole('button', { name: /New post/ })).toBeInTheDocument()
  })

  it('verified: says posts go live; edit and delete only on her own posts; links to her blog pages', async () => {
    mockApi()
    page()
    expect(await screen.findByText(/posts go live as soon as you publish/)).toBeInTheDocument()
    expect(await screen.findByText('My post')).toBeInTheDocument()
    expect(screen.getByText('By FitFlex')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Edit/ })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: /Delete/ })).toHaveLength(1)
    expect(await screen.findByRole('link', { name: /^Blog page/ })).toHaveAttribute('href', '/studios/laurence-berman/blog')
    expect(screen.getByRole('link', { name: /Hebrew blog page/ })).toHaveAttribute('href', '/he/studios/laurence-berman/blog')
  })

  it('verified: "Publish" sends publish: true with no studio, author or status, and says it is live', async () => {
    mockApi()
    page()
    fireEvent.click(await screen.findByRole('button', { name: /New post/ }))
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Hello there' } })
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }))
    expect(await screen.findByText('Published: your post is live.')).toBeInTheDocument()
    const post = calls.find(c => c.method === 'POST')
    expect(post.path).toMatch(/\/studio\/blog$/)
    expect(post.body).toMatchObject({ title: 'Hello there', slug: 'hello-there', lang: 'en', publish: true })
    for (const k of ['studio_id', 'author_name', 'status']) expect(post.body).not.toHaveProperty(k)
  })

  it('not verified: "Send for approval", and the notice says it waits for FitFlex', async () => {
    mockApi({ verified: false })
    page()
    expect(await screen.findByText(/once FitFlex approves them/)).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: /New post/ }))
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Hello' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }))
    expect(await screen.findByText(/goes live once FitFlex approves it/)).toBeInTheDocument()
  })

  it('"Save as draft" sends publish: false', async () => {
    mockApi({ saveStatus: 'draft' })
    page()
    fireEvent.click(await screen.findByRole('button', { name: /New post/ }))
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Draft one' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save as draft' }))
    expect(await screen.findByText('Saved as a draft.')).toBeInTheDocument()
    expect(calls.find(c => c.method === 'POST').body.publish).toBe(false)
  })

  it('delete asks first, then calls DELETE on her post', async () => {
    mockApi()
    page()
    fireEvent.click(await screen.findByRole('button', { name: /Delete/ }))
    await waitFor(() => expect(calls.some(c => c.method === 'DELETE' && c.path.endsWith('/studio/blog/10'))).toBe(true))
    expect(window.confirm).toHaveBeenCalled()
  })
})

describe('PostForm in studio mode', () => {
  it('has no studio, author or status fields', () => {
    render(<MemoryRouter><PostForm mode="studio" verified posts={[]} onSave={vi.fn()} onCancel={() => {}} /></MemoryRouter>)
    expect(screen.queryByLabelText('About / by studio')).toBeNull()
    expect(screen.queryByText('Author Name')).toBeNull()
    expect(screen.queryByText('Status')).toBeNull()
    expect(screen.getByLabelText('Language')).toBeInTheDocument()
    expect(screen.getByLabelText('Translation of')).toBeInTheDocument()
  })
})

describe('Verified badge in Hebrew', () => {
  const card = (gender_he) => render(<MemoryRouter><StudioCard studio={{ id: 1, slug: 's', name: 'S', verified: true, gender_he }} /></MemoryRouter>)
  it('מאומתת for a studio that chose feminine, מאומת otherwise; "Verified" in English', async () => {
    await act(async () => { await i18n.changeLanguage('he') })
    card('f')
    expect(screen.getByText('מאומתת')).toBeInTheDocument()
    card(null)
    expect(screen.getByText('מאומת')).toBeInTheDocument()
    await act(async () => { await i18n.changeLanguage('en') })
    expect(screen.getAllByText('Verified')).toHaveLength(2)
  })
})
