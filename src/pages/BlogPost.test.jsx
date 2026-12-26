// Blog posts and lists: addresses, language rules, translation link, studio card.
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import i18n from '../i18n'
import BlogPost from './BlogPost'
import Blog from './Blog'
import StudioBlogPosts from '../components/StudioBlogPosts'

vi.mock('../components/NavBar', async () => {
  const { useTranslation } = await import('react-i18next')
  return {
    default: function FakeNav() {
      const { i18n: inst } = useTranslation()
      const next = inst.language === 'he' ? 'en' : 'he'
      return <button onClick={() => inst.changeLanguage(next)}>switch-language</button>
    },
  }
})

const STUDIO = { slug: 'laurence-berman', name: 'Laurence Berman', name_he: 'לורנס ברמן' }
const EN = {
  id: 1, slug: 'what-is-shiatsu', lang: 'en', title: 'What is shiatsu?', excerpt: 'Intro', content: '<p>Shiatsu text</p>',
  author_name: 'FitFlex', published_at: '2026-12-10T08:00:00Z', translation_of: null,
  translation: { slug: 'what-is-shiatsu-he', lang: 'he', title: 'מה זה שיאצו?' }, studio: STUDIO, tags: [],
}
const HE = {
  ...EN, id: 2, slug: 'what-is-shiatsu-he', lang: 'he', title: 'מה זה שיאצו?', content: '<p>טקסט</p>', translation_of: 1,
  translation: { slug: 'what-is-shiatsu', lang: 'en', title: 'What is shiatsu?' },
}
const SOLO = { ...EN, id: 3, slug: 'solo-post', translation: null, studio: null }

let fetchMock
function mockApi({ posts = { 'what-is-shiatsu': EN, 'what-is-shiatsu-he': HE, 'solo-post': SOLO }, lists = {} } = {}) {
  fetchMock = vi.fn(async (url) => {
    const u = new URL(url, 'http://x')
    const m = /\/blog\/([^/?]+)$/.exec(u.pathname)
    if (m) {
      const p = posts[decodeURIComponent(m[1]).toLowerCase()]
      return { ok: !!p, status: p ? 200 : 404, json: async () => (p ? { post: p } : { error: 'Post not found' }) }
    }
    const sp = /\/studio-pages\/([^/?]+)$/.exec(u.pathname)
    if (sp) {
      const k = decodeURIComponent(sp[1])
      const st = k === 'laurence-berman' || k === '2' ? { ...STUDIO, id: 2 } : null
      return { ok: !!st, status: st ? 200 : 404, json: async () => (st ? { studio: st } : { error: 'Studio not found' }) }
    }
    if (u.pathname.endsWith('/blog')) {
      const key = `${u.searchParams.get('lang') || ''}|${u.searchParams.get('studio') || ''}`
      return { ok: true, status: 200, json: async () => ({ posts: lists[key] || [] }) }
    }
    return { ok: false, status: 404, json: async () => ({}) }
  })
  vi.stubGlobal('fetch', fetchMock)
}

function Where() {
  const loc = useLocation()
  return <output data-testid="where">{loc.pathname}</output>
}
function visit(path) {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/blog" element={<><Blog /><Where /></>} />
          <Route path="/he/blog" element={<><Blog /><Where /></>} />
          <Route path="/blog/:slug" element={<><BlogPost /><Where /></>} />
          <Route path="/he/blog/:slug" element={<><BlogPost /><Where /></>} />
          <Route path="/studios/:key/blog" element={<><Blog /><Where /></>} />
          <Route path="/he/studios/:key/blog" element={<><Blog /><Where /></>} />
        </Routes>
      </MemoryRouter>
    </HelmetProvider>
  )
}
const where = () => screen.getByTestId('where').textContent

beforeEach(async () => { await i18n.changeLanguage('en'); mockApi() })
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('BlogPost', () => {
  it('English post: article in English, "Read in Hebrew" link, studio card to the English studio page', async () => {
    visit('/blog/what-is-shiatsu')
    expect(await screen.findByRole('heading', { level: 1, name: 'What is shiatsu?' })).toBeInTheDocument()
    expect(where()).toBe('/blog/what-is-shiatsu')
    const article = screen.getByRole('article')
    expect(article).toHaveAttribute('lang', 'en')
    expect(article).toHaveAttribute('dir', 'ltr')
    expect(screen.getByRole('link', { name: /Read in Hebrew/ })).toHaveAttribute('href', '/he/blog/what-is-shiatsu-he')
    expect(screen.getByRole('link', { name: 'Laurence Berman' })).toHaveAttribute('href', '/studios/laurence-berman')
  })

  it('/he/blog/... switches the app to Hebrew; the studio card goes to the Hebrew studio page', async () => {
    visit('/he/blog/what-is-shiatsu-he')
    expect(await screen.findByRole('heading', { level: 1, name: 'מה זה שיאצו?' })).toBeInTheDocument()
    await waitFor(() => expect(i18n.language).toBe('he'))
    expect(screen.getByRole('article')).toHaveAttribute('dir', 'rtl')
    expect(screen.getByRole('link', { name: 'לורנס ברמן' })).toHaveAttribute('href', '/he/studios/laurence-berman')
    expect(screen.getByRole('link', { name: /Read in English/ })).toHaveAttribute('href', '/blog/what-is-shiatsu')
  })

  const loadsOf = (slug) => fetchMock.mock.calls.map(c => c[0]).filter(u => u.endsWith(`/blog/${slug}`))

  it('a Hebrew post at the English address → /he/blog/... (replace), loaded once', async () => {
    visit('/blog/what-is-shiatsu-he')
    await waitFor(() => expect(where()).toBe('/he/blog/what-is-shiatsu-he'))
    await screen.findByRole('heading', { level: 1, name: 'מה זה שיאצו?' })
    expect(loadsOf('what-is-shiatsu-he')).toHaveLength(1)
  })

  it('an English post at the Hebrew address → /blog/... (replace), loaded once', async () => {
    visit('/he/blog/what-is-shiatsu')
    await waitFor(() => expect(where()).toBe('/blog/what-is-shiatsu'))
    await screen.findByRole('heading', { level: 1, name: 'What is shiatsu?' })
    expect(loadsOf('what-is-shiatsu')).toHaveLength(1)
  })

  it('capitals in the address → the lowercase address', async () => {
    visit('/blog/What-Is-Shiatsu')
    await waitFor(() => expect(where()).toBe('/blog/what-is-shiatsu'))
  })

  it('app in Hebrew + English post with a translation → the Hebrew post', async () => {
    await i18n.changeLanguage('he')
    visit('/blog/what-is-shiatsu')
    await waitFor(() => expect(where()).toBe('/he/blog/what-is-shiatsu-he'))
  })

  it('app in Hebrew + English post without a translation → stays, article stays English', async () => {
    await i18n.changeLanguage('he')
    visit('/blog/solo-post')
    expect(await screen.findByRole('heading', { level: 1, name: 'What is shiatsu?' })).toBeInTheDocument()
    expect(where()).toBe('/blog/solo-post')
    expect(screen.getByRole('article')).toHaveAttribute('dir', 'ltr')
    expect(screen.queryByRole('link', { name: /Read in/ })).toBeNull()
    expect(screen.queryByRole('complementary')).toBeNull()
  })

  it('navbar language switch moves to the translation, and back', async () => {
    visit('/blog/what-is-shiatsu')
    await screen.findByRole('heading', { level: 1, name: 'What is shiatsu?' })
    await act(async () => screen.getByText('switch-language').click())
    await waitFor(() => expect(where()).toBe('/he/blog/what-is-shiatsu-he'))
    await screen.findByRole('heading', { level: 1, name: 'מה זה שיאצו?' })
    await act(async () => screen.getByText('switch-language').click())
    await waitFor(() => expect(where()).toBe('/blog/what-is-shiatsu'))
  })

  it('unknown post → not found', async () => {
    visit('/blog/nope')
    expect(await screen.findByText(i18n.t('blog.postNotFound'))).toBeInTheDocument()
  })
})

describe('Blog list', () => {
  it('/blog asks for English posts and links them; /he/blog asks for Hebrew posts and switches the app', async () => {
    mockApi({ lists: { 'en|': [EN], 'he|': [HE] } })
    visit('/blog')
    expect(await screen.findByRole('link', { name: /What is shiatsu\?/ })).toHaveAttribute('href', '/blog/what-is-shiatsu')
    expect(fetchMock.mock.calls.map(c => c[0])).toContain(`${import.meta.env.VITE_API_URL}/blog?lang=en`)
  })
  it('/he/blog lists Hebrew posts at their Hebrew addresses', async () => {
    mockApi({ lists: { 'en|': [EN], 'he|': [HE] } })
    visit('/he/blog')
    expect(await screen.findByRole('link', { name: /מה זה שיאצו\?/ })).toHaveAttribute('href', '/he/blog/what-is-shiatsu-he')
    await waitFor(() => expect(i18n.language).toBe('he'))
  })
  it('app in Hebrew on /blog → /he/blog; navbar switch → /blog', async () => {
    await i18n.changeLanguage('he')
    visit('/blog')
    await waitFor(() => expect(where()).toBe('/he/blog'))
    await act(async () => screen.getByText('switch-language').click())
    await waitFor(() => expect(where()).toBe('/blog'))
  })
})

describe('StudioBlogPosts (studio page "From the blog")', () => {
  const show = (lang) => render(<MemoryRouter><StudioBlogPosts studioSlug="laurence-berman" lang={lang} /></MemoryRouter>)
  it('lists the studio\'s posts in the page language', async () => {
    mockApi({ lists: { 'he|laurence-berman': [HE], 'en|laurence-berman': [EN] } })
    show('he')
    expect(await screen.findByRole('link', { name: /מה זה שיאצו\?/ })).toHaveAttribute('href', '/he/blog/what-is-shiatsu-he')
    expect(fetchMock.mock.calls[0][0]).toBe(`${import.meta.env.VITE_API_URL}/blog?studio=laurence-berman&lang=he`)
  })
  it('renders nothing without posts or when the API fails', async () => {
    mockApi()
    const { container } = show('en')
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(container).toBeEmptyDOMElement()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('down') }))
    const r2 = show('en')
    await new Promise(r => setTimeout(r, 20))
    expect(r2.container).toBeEmptyDOMElement()
  })
})

describe('A studio\'s blog page', () => {
  const STUDIO_POST = { ...EN, author_type: 'studio', author_name: 'Laurence Berman' }
  const STUDIO_POST_HE = { ...HE, author_type: 'studio', author_name: 'Laurence Berman' }

  it('/studios/:slug/blog: "Laurence Berman\'s blog", only her English posts, link back to her page', async () => {
    mockApi({ lists: { 'en|laurence-berman': [STUDIO_POST] } })
    visit('/studios/laurence-berman/blog')
    expect(await screen.findByRole('heading', { level: 1, name: "Laurence Berman's blog" })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /What is shiatsu\?/ })).toHaveAttribute('href', '/blog/what-is-shiatsu')
    expect(screen.getByRole('link', { name: /Back to Laurence Berman/ })).toHaveAttribute('href', '/studios/laurence-berman')
    await waitFor(() => expect(document.title).toBe("Laurence Berman's blog | FitFlex"))
    expect(fetchMock.mock.calls.map(c => String(c[0])).some(u => u.includes('/blog?lang=en&studio=laurence-berman'))).toBe(true)
  })

  it('/he/studios/:slug/blog: "הבלוג של לורנס ברמן", Hebrew posts signed with her Hebrew name', async () => {
    mockApi({ lists: { 'he|laurence-berman': [STUDIO_POST_HE] } })
    visit('/he/studios/laurence-berman/blog')
    expect(await screen.findByRole('heading', { level: 1, name: 'הבלוג של לורנס ברמן' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /מה זה שיאצו/ })).toHaveAttribute('href', '/he/blog/what-is-shiatsu-he')
    expect(screen.getAllByText('לורנס ברמן').length).toBeGreaterThan(0)
    expect(document.documentElement.getAttribute('dir')).toBe('rtl')
  })

  it('an old address forwards to the current one', async () => {
    visit('/studios/2/blog')
    await waitFor(() => expect(where()).toBe('/studios/laurence-berman/blog'))
  })

  it('unknown studio → "Studio not found", noindex', async () => {
    visit('/studios/nobody/blog')
    expect(await screen.findByRole('heading', { level: 1, name: 'Studio not found' })).toBeInTheDocument()
    await waitFor(() => expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex'))
  })

  it('the general Hebrew list is "הבלוג של FitFlex"', async () => {
    visit('/he/blog')
    expect(await screen.findByRole('heading', { level: 1, name: 'הבלוג של FitFlex' })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe('הבלוג של FitFlex | FitFlex'))
  })

  it('"From the blog" on the studio page links to all her posts', async () => {
    mockApi({ lists: { 'he|laurence-berman': [STUDIO_POST_HE] } })
    render(<MemoryRouter><StudioBlogPosts studioSlug="laurence-berman" lang="he" /></MemoryRouter>)
    await act(async () => { await i18n.changeLanguage('he') })
    expect(await screen.findByRole('link', { name: 'לכל הפוסטים' })).toHaveAttribute('href', '/he/studios/laurence-berman/blog')
  })
})

describe('Blog restyle: empty states, filters, stickers, footer', () => {
  const footer = () => screen.getByRole('contentinfo')

  it('an empty /blog shows the empty scene with a way to the studios, and the footer', async () => {
    visit('/blog')
    expect(await screen.findByRole('heading', { name: 'No posts yet' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Find a studio/ })).toHaveAttribute('href', '/studios')
    expect(footer()).toBeInTheDocument()
  })

  it('an empty studio blog points to the whole blog in its language', async () => {
    await i18n.changeLanguage('he')
    visit('/he/studios/laurence-berman/blog')
    expect(await screen.findByRole('link', { name: /לבלוג של FitFlex/ })).toHaveAttribute('href', '/he/blog')
  })

  it('an unknown studio offers a way back to the blog', async () => {
    visit('/studios/nobody/blog')
    expect(await screen.findByRole('link', { name: 'Back to Blog' })).toHaveAttribute('href', '/blog')
  })

  it('topic filter buttons say which is on, and filter the list', async () => {
    const run = { ...SOLO, id: 10, slug: 'easy-runs', title: 'Easy runs', tags: ['running'] }
    const yoga = { ...SOLO, id: 11, slug: 'morning-yoga', title: 'Morning yoga', tags: ['yoga'] }
    mockApi({ lists: { 'en|': [run, yoga] } })
    visit('/blog')
    const group = await screen.findByRole('group', { name: 'Filter posts by topic' })
    expect(group).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true')
    await act(async () => screen.getByRole('button', { name: 'yoga' }).click())
    expect(screen.getByRole('button', { name: 'yoga' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('link', { name: /Easy runs/ })).toBeNull()
    expect(screen.getByRole('link', { name: /Morning yoga/ })).toBeInTheDocument()
    await act(async () => screen.getByRole('button', { name: 'yoga' }).click())
    expect(screen.getByRole('link', { name: /Easy runs/ })).toBeInTheDocument()
  })

  it('a post without a cover gets a band in its kind\'s colour', async () => {
    const run = { ...SOLO, id: 10, slug: 'easy-runs', title: 'Easy runs', tags: ['running'] }
    mockApi({ lists: { 'en|': [run] } })
    visit('/blog')
    await screen.findByRole('link', { name: /Easy runs/ })
    const band = screen.getByTestId('post-band')
    expect(band).toHaveStyle({ background: '#f2a65a' })
    expect(band).toHaveTextContent('Running')
  })

  it('a post shows its date and tags as stickers, a readable body and the footer', async () => {
    mockApi({ posts: { 'solo-post': { ...SOLO, tags: ['running', 'beginners'] } } })
    visit('/blog/solo-post')
    await screen.findByRole('heading', { level: 1, name: 'What is shiatsu?' })
    const time = screen.getByText('10 December 2026')
    expect(time.tagName).toBe('TIME')
    expect(time).toHaveAttribute('datetime', SOLO.published_at)
    expect(screen.getByText('running')).toBeInTheDocument()
    expect(screen.getByText('beginners')).toBeInTheDocument()
    expect(screen.getByText('Shiatsu text').closest('.prose')).toHaveClass('max-w-prose')
    expect(footer()).toBeInTheDocument()
  })

  it('unknown post: a line, a way back to the blog, the footer', async () => {
    visit('/he/blog/nope')
    expect(await screen.findByRole('link', { name: i18n.t('blog.backToBlog') })).toHaveAttribute('href', '/he/blog')
    expect(footer()).toBeInTheDocument()
  })
})
