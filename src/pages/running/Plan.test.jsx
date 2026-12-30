import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import authFetch from '../../utils/authFetch'
import Plan from './Plan'

const t = (k, o) => (o ? `${k} ${Object.values(o).join(' ')}` : k)
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t, i18n: { language: 'en' } }) }))
vi.mock('../../utils/authFetch', () => ({ default: vi.fn() }))

const s = (id, over) => ({ id, type: 'easy', km: null, min: null, slot: null, day: null, note: '', result: null, ...over })
// Week 1 starts Mon 23 Nov 2026; "today" is Tue 29 Dec, in week 6.
const PLAN = {
  id: 1, rev: 3, name: 'Half marathon', start_date: '2026-11-23', days: [0, 2, 5],
  weeks: Array.from({ length: 10 }, (_, i) => ({ phase: 'Build', note: '', sessions: [
    s(`e${i}`, { slot: 0, km: 8, ...(i === 5 ? { result: { by: 'run', run: { id: 77, distance_m: 8200 } } } : {}) }),
    s(`t${i}`, { slot: 1, km: 10, type: 'tempo' }),
    s(`g${i}`, { day: 3, type: 'strength', min: 40, note: 'Legs' }),
  ] })),
}
let plans, calls
const reply = (body, status = 200) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) })

function serve(overrides = {}) {
  authFetch.mockImplementation((url, init = {}) => {
    const method = init.method || 'GET', path = url.replace(/^.*\/running\/plans/, '').replace(/\?.*/, '')
    calls.push({ method, path, body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body })
    const special = overrides[`${method} ${path}`]
    if (special) return special(init)
    if (path === '') return method === 'GET' ? reply({ plans, main_id: plans[0]?.id ?? null }) : reply({ plan: { ...PLAN, ...JSON.parse(init.body), id: 9, rev: 1 } }, 201)
    if (method === 'PUT') return reply({ plan: { ...JSON.parse(init.body), rev: 4 } })
    return reply({ plan: { ...PLAN, id: Number(path.split('/')[1]) } })
  })
}
function open() {
  const Shell = () => <Outlet context={{ prefs: { unit: 'km' } }} />
  render(<MemoryRouter initialEntries={['/running/plan']}><Routes><Route path="/running" element={<Shell />}><Route path="plan" element={<Plan />} /></Route></Routes></MemoryRouter>)
}
const sent = (method) => calls.filter(c => c.method === method)
const editWhole = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'running.plan.options' }))
  fireEvent.click(screen.getByRole('button', { name: 'running.plan.editWhole' }))
}
const button = (name) => screen.getByRole('button', { name })

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(2026, 11, 29, 12), toFake: ['Date'] })
  plans = [{ id: 1, name: 'Half marathon' }, { id: 2, name: 'Spring 10K' }]
  calls = []
  authFetch.mockReset()
  // jsdom has no modal dialogs
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true }
  Element.prototype.scrollIntoView = () => {}
  serve()
})
afterEach(() => { vi.useRealTimers() })

describe('training plan', () => {
  it('opens on this week, steps to the others, and shows the whole plan on request', async () => {
    open()
    expect(await screen.findByRole('heading', { level: 3, name: 'running.thisWeek' })).toBeInTheDocument()
    expect(screen.getByText('8.2 / 18 km')).toBeInTheDocument()
    expect(screen.getByText('Legs')).toBeInTheDocument()
    fireEvent.click(button('running.plan.nextWeek'))
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('running.plan.week 7')
    fireEvent.click(button('running.plan.backToNow'))
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('running.thisWeek')
    fireEvent.click(button('running.plan.wholePlan'))
    expect(screen.getAllByRole('listitem')).toHaveLength(10)
    fireEvent.click(button(/^running\.plan\.week 10/))
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('running.plan.week 10')
    expect(button('running.plan.nextWeek')).toBeDisabled()
  })

  it('tapping a session edits it in place and saves only that change', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: /^Wed/ }))
    expect(screen.getByRole('link', { name: 'running.plan.suggest' })).toHaveAttribute('href', '/running/routes/new?suggest=1&km=10')
    fireEvent.change(document.getElementById('amount-t5'), { target: { value: '12' } })
    fireEvent.click(button(/^Thursday/))
    fireEvent.click(button('common.save'))
    fireEvent.click(await screen.findByRole('button', { name: 'running.plan.makeUsual' }))
    await waitFor(() => expect(sent('PUT')).toHaveLength(2))
    const [one, usual] = sent('PUT').map(c => c.body)
    expect(one.weeks[5].sessions[1]).toMatchObject({ km: 12, day: 3 })
    expect(one.weeks[4]).toEqual(PLAN.weeks[4])
    expect(one.days).toEqual([0, 2, 5])
    expect(usual).toMatchObject({ rev: 4, days: [0, 3, 5] })
    expect(usual.weeks[5].sessions[1].day).toBeNull()
  })

  it('adds a session to the week, and a removed one can come back', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'running.plan.addSession' }))
    fireEvent.change(screen.getByLabelText('running.plan.activity'), { target: { value: 'yoga' } })
    fireEvent.click(button('common.save'))
    await waitFor(() => expect(sent('PUT')[0]?.body.weeks[5].sessions).toHaveLength(4))
    expect(sent('PUT')[0].body.weeks[5].sessions[3]).toMatchObject({ type: 'yoga', day: 1 })
    fireEvent.click(await screen.findByRole('button', { name: /^running\.plan\.today/ }))
    fireEvent.click(button('running.plan.remove'))
    fireEvent.click(await screen.findByRole('button', { name: 'running.plan.undo' }))
    await waitFor(() => expect(sent('PUT').map(c => c.body.weeks[5].sessions.length)).toEqual([4, 3, 4]))
  })

  it('the circle ticks a session; one ticked by a run is unlinked instead', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: /types\.strength, running\.plan\.planned/ }))
    await waitFor(() => expect(sent('PATCH')[0]).toMatchObject({ path: '/1/sessions/g5', body: { done: true } }))
    const easy = await screen.findByRole('button', { name: /types\.easy, running\.plan\.done.*unlink/ })
    await waitFor(() => expect(easy).toBeEnabled())
    fireEvent.click(easy)
    await waitFor(() => expect(sent('PATCH')[1].body).toEqual({ unlink: 77 }))
  })

  it('a moved day is an exception until it is made the usual day, and saves with the rev', async () => {
    open()
    await editWhole()
    const day = document.getElementById('day-t5')
    fireEvent.change(day, { target: { value: '3' } })
    expect(button('running.plan.backToUsual')).toBeInTheDocument()
    fireEvent.click(button('running.plan.makeUsual'))
    expect(screen.queryByRole('button', { name: 'running.plan.backToUsual' })).toBeNull()
    fireEvent.click(button('common.save'))
    await waitFor(() => expect(sent('PUT')).toHaveLength(1))
    const { body } = sent('PUT')[0]
    expect(body.rev).toBe(3)
    expect(body.days).toEqual([0, 3, 5])
    expect(body.weeks[5].sessions[1].day).toBeNull()
  })

  it('cancel drops the changes; a removed session can come back', async () => {
    open()
    await editWhole()
    fireEvent.click(screen.getAllByRole('button', { name: 'running.plan.removeSession' })[0])
    expect(screen.getAllByRole('button', { name: 'running.plan.removeSession' })).toHaveLength(2)
    fireEvent.click(button('running.plan.undo'))
    expect(screen.getAllByRole('button', { name: 'running.plan.removeSession' })).toHaveLength(3)
    fireEvent.change(document.getElementById('amount-e5'), { target: { value: '20' } })
    const ask = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    fireEvent.click(button('common.cancel'))
    expect(document.getElementById('amount-e5')).toHaveValue(20)
    fireEvent.click(button('common.cancel'))
    expect(ask).toHaveBeenCalledTimes(2)
    expect(screen.getByText('8.2 / 18 km')).toBeInTheDocument()
    expect(sent('PUT')).toHaveLength(0)
  })

  it('a failed save keeps the edits and says so', async () => {
    serve({ 'PUT /1': () => reply({ error: 'x', code: 'stale' }, 409) })
    open()
    await editWhole()
    fireEvent.change(document.getElementById('note-t5'), { target: { value: 'Hills' } })
    fireEvent.click(button('common.save'))
    expect(await screen.findByRole('alert')).toHaveTextContent('running.plan.stale')
    expect(document.getElementById('note-t5')).toHaveValue('Hills')
  })

  it('switches plans and makes one the main plan', async () => {
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'Half marathon' }))
    fireEvent.click(button('Spring 10K'))
    fireEvent.click(await screen.findByRole('button', { name: 'running.plan.makeMain' }))
    await waitFor(() => expect(sent('POST')[0]?.path).toBe('/2/main'))
  })

  it('no plans: builds one from scratch, saved only on Save', async () => {
    plans = []
    open()
    fireEvent.click(await screen.findByRole('button', { name: 'running.plan.scratch' }))
    const dialog = within(screen.getByRole('dialog'))
    fireEvent.change(dialog.getByLabelText('running.plan.name'), { target: { value: 'My 10K' } })
    fireEvent.change(dialog.getByLabelText('running.plan.howManyWeeks'), { target: { value: '4' } })
    fireEvent.click(dialog.getByRole('button', { name: 'running.plan.create' }))
    expect(sent('POST')).toHaveLength(0)
    fireEvent.click(button('common.save'))
    await waitFor(() => expect(sent('POST')).toHaveLength(1))
    const { body } = sent('POST')[0]
    expect(body).toMatchObject({ name: 'My 10K', start_date: '2027-01-04', days: [0, 2, 5] })
    expect(body.weeks).toHaveLength(4)
  })

  it('import: shows what was read, then saves it with the days that were checked', async () => {
    const draft = { sheet: 'Plan', name: 'Autumn', start_date: '2026-10-19', days: [0, 2], guessed_days: true, weeks: [{ phase: '', note: '', sessions: [{ type: 'easy', km: 5, slot: 0 }] }], stats: { weeks: 1, sessions: 1, no_amount: 0 } }
    serve({ 'POST /parse': () => reply({ drafts: [draft] }) })
    open()
    await screen.findByText('running.thisWeek')
    fireEvent.change(screen.getByLabelText('running.plan.importExcel'), { target: { files: [new File(['x'], 'a.xlsx')] } })
    const dialog = within(await screen.findByRole('dialog'))
    expect(dialog.getByText('running.plan.guessedDays')).toBeInTheDocument()
    expect(sent('POST').filter(c => c.path === '')).toHaveLength(0)
    fireEvent.change(dialog.getByLabelText('running.plan.slot 2'), { target: { value: '3' } })
    fireEvent.click(dialog.getByRole('button', { name: 'running.plan.import' }))
    await waitFor(() => expect(sent('POST').find(c => c.path === '')?.body).toMatchObject({ name: 'Autumn', days: [0, 3], weeks: draft.weeks }))
  })

  it('a file without a plan says what is missing', async () => {
    serve({ 'POST /parse': () => reply({ error: 'x', code: 'no_plan' }, 422) })
    open()
    await screen.findByText('running.thisWeek')
    fireEvent.change(screen.getByLabelText('running.plan.importExcel'), { target: { files: [new File(['x'], 'a.xlsx')] } })
    expect(await screen.findByRole('alert')).toHaveTextContent('running.plan.fileErrors.no_plan')
  })
})
