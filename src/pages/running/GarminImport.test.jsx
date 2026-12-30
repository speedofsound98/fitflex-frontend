import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { zipSync, strToU8 } from 'fflate'
import authFetch from '../../utils/authFetch'
import GarminImport from './GarminImport'
import { isActivityFit } from '../../utils/fitFile'

// t(key, default, opts): use the English default with {{x}} filled in, like i18next would.
const fill = (s, o = {}) => String(s).replace(/\{\{(\w+)\}\}/g, (_, k) => (o[k] ?? ''))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k, d, o) => (typeof d === 'string' ? fill(d, o) : k), i18n: { language: 'en' } }),
}))
vi.mock('../../utils/authFetch', () => ({ default: vi.fn() }))

const MB = 1024 * 1024
const SERVER_CAP = 10 * MB + 64 * 1024 // garmin/index.js: UPLOAD_MAX + MULTIPART_OVERHEAD

const gpx = (i = 0) => strToU8(`<?xml version="1.0"?><gpx><trk><trkseg><trkpt lat="32.${i}" lon="34.7"/><trkpt lat="32.${i}1" lon="34.7"/></trkseg></trk></gpx>`)
const file = (name, bytes) => new File([bytes], name)
const sized = (name, size) => file(name, new Uint8Array(size))
const okBody = (n, extra = {}) => ({ files: n, failed_files: 0, found: n, inserted: n, duplicates: 0, skipped: 0, distance_m: 1000 * n, truncated: false, results: [], ...extra })
const respond = (status, body) => Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) })

function setup(props = {}) {
  const onImported = vi.fn()
  const utils = render(<GarminImport unit="km" onImported={onImported} {...props} />)
  const input = utils.container.querySelector('input[type="file"]')
  const pick = (files) => act(async () => { fireEvent.change(input, { target: { files } }) })
  return { ...utils, onImported, pick }
}

// What each upload carried: [{ names, bytes }]
const uploads = () => authFetch.mock.calls.map(([url, init]) => {
  const files = init.body.getAll('files')
  return { url, names: files.map((f) => f.name), bytes: files.reduce((s, f) => s + f.size, 0), tz: init.body.get('tz'), method: init.method }
})

beforeEach(() => {
  authFetch.mockReset()
  authFetch.mockImplementation((url, init) => respond(200, okBody(init.body.getAll('files').length)))
})

describe('GarminImport: batching', () => {
  it('sends at most 50 files per request', async () => {
    const { pick } = setup()
    await pick(Array.from({ length: 120 }, (_, i) => file(`run${i}.gpx`, gpx(i))))
    await screen.findByText('Import finished.')
    expect(uploads().map((u) => u.names.length)).toEqual([50, 50, 20])
    expect(new Set(uploads().flatMap((u) => u.names)).size).toBe(120)
    for (const u of uploads()) {
      expect(u.url).toMatch(/\/running\/import\/batch$/)
      expect(u.method).toBe('POST')
      expect(u.tz).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone)
    }
    expect(screen.getByText(/120 of 120 files/)).toBeInTheDocument()
  })

  it('keeps every request under the server\'s 10 MB cap; files over 10 MB are never sent', async () => {
    const { pick } = setup()
    await pick([
      sized('a.fit', 3 * MB), sized('b.fit', 3 * MB), sized('c.fit', 3 * MB), sized('d.fit', 3 * MB),
      sized('big.fit', 9.9 * MB), sized('huge.fit', 10 * MB + 1), sized('e.gpx', 200 * 1024),
    ])
    await screen.findByText('Import finished.')
    const u = uploads()
    for (const x of u) expect(x.bytes).toBeLessThanOrEqual(SERVER_CAP - 64 * 1024)
    expect(u.flatMap((x) => x.names)).not.toContain('huge.fit')
    expect(u.flatMap((x) => x.names).sort()).toEqual(['a.fit', 'b.fit', 'big.fit', 'c.fit', 'd.fit', 'e.gpx'])
    // the oversize file is counted as unreadable, not silently dropped
    expect(screen.getByText(/1 unreadable/)).toBeInTheDocument()
  })

  it('ignores files that are not tracks or zips, and counts them', async () => {
    const { pick } = setup()
    await pick([file('photo.jpg', new Uint8Array(10)), file('run.gpx', gpx())])
    await screen.findByText('Import finished.')
    expect(uploads().flatMap((x) => x.names)).toEqual(['run.gpx'])
    expect(screen.getByText(/1 unreadable/)).toBeInTheDocument()
  })
})

describe('GarminImport: zips', () => {
  it('opens Garmin\'s nested zips one level deep and uploads only the track files', async () => {
    const deepest = zipSync({ 'too-deep.gpx': gpx(9) })
    const inner = zipSync({ 'UploadedFiles_0/b.fit': gpx(2), 'c.tcx': gpx(3), 'level2.zip': deepest, 'notes.txt': strToU8('x') })
    const outer = zipSync({ 'a.gpx': gpx(1), 'DI_CONNECT/DI-Connect-Uploaded-Files/UploadedFiles_0.zip': inner, 'README.html': strToU8('<p/>') })
    const { pick } = setup()
    await pick([file('garmin-export.zip', outer)])
    await screen.findByText('Import finished.')
    const names = uploads().flatMap((x) => x.names).sort()
    // folder paths are stripped from the uploaded names
    expect(names).toEqual(['a.gpx', 'b.fit', 'c.tcx'])
  })

  it('a corrupt zip is counted as unreadable and nothing is sent', async () => {
    const { pick } = setup()
    await pick([file('broken.zip', strToU8('PK\x03\x04 not really a zip'))])
    await waitFor(() => expect(screen.getByText(/1 unreadable/)).toBeInTheDocument())
    expect(authFetch).not.toHaveBeenCalled()
  })
})

// The start of a .fit file: header, then file_id with its type (4 = activity, 32 = daily log).
const fit = (type) => {
  const b = new Uint8Array(60)
  b.set([14, 0x20, 0, 0, 0, 0, 0, 0, 0x2e, 0x46, 0x49, 0x54, 0, 0, 0x40, 0, 0, 0, 0, 2, 3, 4, 0x8c, 0, 1, 0, 0x00, 1, 2, 3, 4, type])
  return b
}

describe('GarminImport: daily logs in an export', () => {
  it('sends only recorded activities, together, and counts the rest as not runs', async () => {
    const entries = {}
    for (let i = 0; i < 1200; i++) entries[`d/${i}.fit`] = fit(i % 100 === 0 ? 4 : 32)
    const { pick } = setup()
    await pick([file('Part1.zip', zipSync(entries))])
    await screen.findByText('Import finished.')
    expect(uploads()).toHaveLength(1)
    expect(uploads()[0].names).toEqual(Array.from({ length: 12 }, (_, i) => `${i * 100}.fit`))
    expect(screen.getByText(/1200 of 1200 files/)).toBeInTheDocument()
    expect(screen.getByText(/1188 not runs/)).toBeInTheDocument()
  })

  it('sends a .fit it cannot make sense of, so the server decides', () => {
    expect(isActivityFit(fit(4))).toBe(true)
    expect(isActivityFit(fit(32))).toBe(false)
    for (const odd of [new Uint8Array(0), new Uint8Array(5), strToU8('not a fit file at all'), fit(32).slice(0, 28)]) expect(isActivityFit(odd)).toBe(true)
  })
})

describe('GarminImport: stop and errors', () => {
  it('Stop lets the current batch finish and cancels the rest', async () => {
    let release
    authFetch.mockImplementationOnce((url, init) => new Promise((r) => { release = () => r({ ok: true, status: 200, json: async () => okBody(init.body.getAll('files').length) }) }))
    const { pick } = setup()
    await pick(Array.from({ length: 120 }, (_, i) => file(`run${i}.gpx`, gpx(i))))
    await waitFor(() => expect(authFetch).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: /Stop/ }))
    await act(async () => { release() })
    await waitFor(() => expect(screen.queryByRole('button', { name: /Stop/ })).toBeNull())
    expect(authFetch).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Import finished.')).toBeNull()
    expect(screen.getByText(/50 of 120 files/)).toBeInTheDocument()
  })

  it('a 401 or 429 stops the import and shows the server\'s message', async () => {
    for (const status of [401, 429]) {
      authFetch.mockReset()
      authFetch.mockImplementation(() => respond(status, { error: `server says ${status}` }))
      const { pick, unmount } = setup()
      await pick(Array.from({ length: 60 }, (_, i) => file(`r${i}.gpx`, gpx(i))))
      expect(await screen.findByRole('alert')).toHaveTextContent(`server says ${status}`)
      expect(authFetch).toHaveBeenCalledTimes(1)
      unmount()
    }
  })

  it('a failed batch counts its files as unreadable and the next batch still goes', async () => {
    authFetch.mockReset()
    authFetch.mockImplementationOnce(() => respond(500, { error: 'Server error' }))
    authFetch.mockImplementation((url, init) => respond(200, okBody(init.body.getAll('files').length)))
    const { pick, onImported } = setup()
    await pick(Array.from({ length: 60 }, (_, i) => file(`r${i}.gpx`, gpx(i))))
    await screen.findByText('Import finished.')
    expect(authFetch).toHaveBeenCalledTimes(2)
    expect(screen.getByText(/10 new runs/)).toBeInTheDocument()
    expect(screen.getByText(/50 unreadable/)).toBeInTheDocument()
    expect(onImported).toHaveBeenCalledTimes(1)
  })

  it('shows the server\'s per-file errors (which files, and why)',
    { todo: 'BUG: GarminImport.jsx:162-167 adds body.failed_files to a count but never shows body.results[].error, so the member can\'t tell which files failed or why ("The track has too many points", "Files with a DOCTYPE are not accepted"); list the failed names with their messages (capped, e.g. first 20)' },
    async () => {
      authFetch.mockImplementation(() => respond(200, okBody(1, {
        files: 2, failed_files: 1, inserted: 1,
        results: [{ name: 'good.gpx', found: 1 }, { name: 'evil.gpx', found: 0, error: 'Files with a DOCTYPE are not accepted' }],
      })))
      const { pick } = setup()
      await pick([file('good.gpx', gpx(1)), file('evil.gpx', gpx(2))])
      await screen.findByText('Import finished.')
      expect(screen.getByText(/evil\.gpx/)).toBeInTheDocument()
      expect(screen.getByText(/Files with a DOCTYPE are not accepted/)).toBeInTheDocument()
    })

  it('tells the member when the server stopped early (truncated) so they re-upload the rest',
    { todo: 'BUG: GarminImport.jsx:162-167 ignores body.truncated; files the server skipped at its time limit are shown as "unreadable" and the import reports "Import finished."; show the server\'s "upload the remaining files again" message instead' },
    async () => {
      authFetch.mockImplementation(() => respond(200, okBody(1, {
        files: 3, failed_files: 2, inserted: 1, truncated: true,
        results: [{ name: 'a.fit', found: 1 },
          { name: 'b.fit', found: 0, error: 'Skipped: this upload took too long. Upload the remaining files again.' },
          { name: 'c.fit', found: 0, error: 'Skipped: this upload took too long. Upload the remaining files again.' }],
      })))
      const { pick } = setup()
      await pick([file('a.fit', gpx(1)), file('b.fit', gpx(2)), file('c.fit', gpx(3))])
      await waitFor(() => expect(screen.queryByRole('button', { name: /Stop/ })).toBeNull())
      expect(screen.getByText(/Upload the remaining files again/)).toBeInTheDocument()
      expect(screen.queryByText('Import finished.')).toBeNull()
    })

  it('server-provided names and errors render as text', async () => {
    authFetch.mockImplementation(() => respond(400, { error: '<img src=x onerror=alert(1)>' }))
    authFetch.mockImplementationOnce(() => respond(401, { error: '<img src=x onerror=alert(1)>' }))
    const { pick, container } = setup()
    await pick([file('<b>x</b>.gpx', gpx(1))])
    await screen.findByRole('alert')
    expect(container.querySelector('img[src="x"]')).toBeNull()
    expect(container.querySelector('b')).toBeNull()
  })
})
