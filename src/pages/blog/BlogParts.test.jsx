// The blog's kind of mover per post, the tag colours and the post card.
import React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import '../../i18n'
import { PostCard } from './BlogParts'
import { tagKind, postKind, tagTone, titleShadow } from './blogKinds'

describe('kinds from tags', () => {
  it('reads a kind from a tag, any case, by name or by service', () => {
    expect(tagKind('Running')?.id).toBe('run')
    expect(tagKind('hiit')?.id).toBe('lift')
    expect(tagKind('massage')?.id).toBe('shiatsu')
    expect(tagKind('nutrition')).toBeNull()
    expect(tagKind('')).toBeNull()
  })
  it('a post takes the first tag that names a kind', () => {
    expect(postKind({ tags: ['nutrition', 'yoga', 'running'] })?.id).toBe('yoga')
    expect(postKind({ tags: [] })).toBeNull()
    expect(postKind({})).toBeNull()
  })
  it('tag stickers by kind, other topics sky; strength titles get an orange shadow', () => {
    expect(tagTone('running')).toBe('orange')
    expect(tagTone('pilates')).toBe('blush')
    expect(tagTone('recipes')).toBe('sky')
    expect(titleShadow(tagKind('boxing'))).toBe('#b24c17')
    expect(titleShadow(tagKind('yoga'))).toBe('#cfe0d4')
    expect(titleShadow(null)).toBeUndefined()
  })
})

describe('PostCard', () => {
  const post = { id: 1, slug: 'first-5k', lang: 'en', title: 'Your first 5k', excerpt: 'Start slow.', tags: ['running'] }
  const show = (p, extra = {}) => render(<MemoryRouter><PostCard post={p} author="Dana Example" when="Today" {...extra} /></MemoryRouter>)

  it('links to the post, shows author and time; no cover → initial band', () => {
    show(post)
    expect(screen.getByRole('link')).toHaveAttribute('href', '/blog/first-5k')
    expect(screen.getByRole('heading', { level: 3, name: 'Your first 5k' })).toBeInTheDocument()
    expect(screen.getByText('Dana Example')).toBeInTheDocument()
    expect(screen.getByTestId('post-band')).toHaveTextContent('Y')
  })
  it('with a cover: the image, no band; featured is a level-2 heading', () => {
    show({ ...post, cover_image: 'https://example.com/c.jpg' }, { featured: true })
    expect(screen.getByRole('img', { name: 'Your first 5k' })).toHaveAttribute('src', 'https://example.com/c.jpg')
    expect(screen.queryByTestId('post-band')).toBeNull()
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument()
  })
})
