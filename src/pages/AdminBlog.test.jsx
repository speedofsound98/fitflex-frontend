// Admin blog editor: language, "translation of" and studio pickers, Hebrew editing rtl.
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { PostForm } from './AdminBlog'
import { translationCandidates } from '../utils/blogPage'

const POSTS = [
  { id: 1, slug: 'what-is-shiatsu', title: 'What is shiatsu?', lang: 'en', translation_of: null },
  { id: 2, slug: 'what-is-shiatsu-he', title: 'מה זה שיאצו?', lang: 'he', translation_of: 1 },
  { id: 3, slug: 'reflexology', title: 'Reflexology', lang: 'en', translation_of: null },
  { id: 4, slug: 'hebrew-only', title: 'רק בעברית', lang: 'he', translation_of: null },
]
const STUDIOS = [{ id: 7, name: 'Laurence Berman', name_he: 'לורנס ברמן' }, { id: 8, name: 'Other' }]

const form = (props) => render(<MemoryRouter><PostForm posts={POSTS} studios={STUDIOS} onCancel={() => {}} {...props} /></MemoryRouter>)

beforeEach(() => { vi.spyOn(console, 'warn').mockImplementation(() => {}) })
afterEach(() => { vi.restoreAllMocks() })

describe('translationCandidates', () => {
  it('only untranslated originals in the other language (plus this post\'s own original)', () => {
    expect(translationCandidates(POSTS, null, 'he').map(p => p.id)).toEqual([3])       // 1 already translated
    expect(translationCandidates(POSTS, null, 'en').map(p => p.id)).toEqual([4])       // 2 is a translation
    expect(translationCandidates(POSTS, POSTS[1], 'he').map(p => p.id)).toEqual([1, 3]) // editing 2 keeps its original
  })
})

describe('PostForm', () => {
  it('a new Hebrew translation of an English post, about a studio: rtl fields and the exact body sent', async () => {
    const onSave = vi.fn(async () => {})
    form({ onSave })
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'he' } })
    expect(screen.getByLabelText('Title *')).toHaveAttribute('dir', 'rtl')
    expect(screen.getByLabelText(/^Excerpt/)).toHaveAttribute('dir', 'rtl')
    expect(screen.getByLabelText(/^Slug/)).toHaveAttribute('dir', 'ltr')
    await waitFor(() => expect(document.querySelector('.ProseMirror')).toHaveAttribute('dir', 'rtl'))

    const picker = screen.getByLabelText('Translation of')
    expect([...picker.options].map(o => o.value)).toEqual(['', '3'])
    fireEvent.change(picker, { target: { value: '3' } })
    expect(screen.getByLabelText(/^Slug/)).toHaveValue('reflexology-he') // suggested from the original
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'רפלקסולוגיה' } })
    expect(screen.getByLabelText(/^Slug/)).toHaveValue('reflexology-he') // a Hebrew title doesn't wipe it
    fireEvent.change(screen.getByLabelText('About / by studio'), { target: { value: '7' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create post' }))
    await waitFor(() => expect(onSave).toHaveBeenCalled())
    expect(onSave.mock.calls[0][0]).toMatchObject({
      lang: 'he', translation_of: 3, studio_id: 7, title: 'רפלקסולוגיה', slug: 'reflexology-he', status: 'draft',
    })
  })

  it('English by default; no translation or studio sends nulls', async () => {
    const onSave = vi.fn(async () => {})
    form({ onSave })
    expect(screen.getByLabelText('Title *')).toHaveAttribute('dir', 'ltr')
    fireEvent.change(screen.getByLabelText('Title *'), { target: { value: 'Hello world' } })
    expect(screen.getByLabelText(/^Slug/)).toHaveValue('hello-world')
    fireEvent.click(screen.getByRole('button', { name: 'Create post' }))
    await waitFor(() => expect(onSave).toHaveBeenCalled())
    expect(onSave.mock.calls[0][0]).toMatchObject({ lang: 'en', translation_of: null, studio_id: null })
  })

  it('changing the language clears a chosen original', () => {
    form({ onSave: vi.fn() })
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'he' } })
    fireEvent.change(screen.getByLabelText('Translation of'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'en' } })
    expect(screen.getByLabelText('Translation of')).toHaveValue('')
  })

  it('an original that has a translation shows it instead of a picker', () => {
    form({ initial: { ...POSTS[0], content: '<p>x</p>', tags: [] }, onSave: vi.fn() })
    expect(screen.queryByLabelText('Translation of')).toBeNull()
    expect(screen.getByText('מה זה שיאצו?')).toBeInTheDocument()
  })

  it('editing a Hebrew post keeps its original and studio, and shows a backend error', async () => {
    const onSave = vi.fn(async () => { throw new Error('That post already has a translation') })
    form({ initial: { ...POSTS[1], studio_id: 7, content: '<p>טקסט</p>', tags: [] }, onSave })
    expect(screen.getByLabelText('Language')).toHaveValue('he')
    expect(screen.getByLabelText('Translation of')).toHaveValue('1')
    expect(screen.getByLabelText('About / by studio')).toHaveValue('7')
    fireEvent.click(screen.getByRole('button', { name: 'Update post' }))
    expect(await screen.findByText('That post already has a translation')).toBeInTheDocument()
    expect(onSave.mock.calls[0][0]).toMatchObject({ lang: 'he', translation_of: 1, studio_id: 7 })
  })
})
