import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Routes, Route, Outlet } from 'react-router-dom'
import authFetch from '../../utils/authFetch'
import LogRun from './LogRun'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k) => k, i18n: { language: 'en' } }) }))
vi.mock('../../utils/authFetch', () => ({ default: vi.fn() }))

const ok = (body) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) })
const fail = (status, body) => Promise.resolve({ ok: false, status, json: () => Promise.resolve(body) })

function renderLog({ unit = 'km' } = {}) {
  const refresh = vi.fn()
  const Shell = () => <Outlet context={{ prefs: { unit, weekly_goal_km: null }, refresh }} />
  render(
    <MemoryRouter initialEntries={['/running/log']}>
      <Routes>
        <Route path="/running" element={<Shell />}>
          <Route index element={<div>progress page</div>} />
          <Route path="log" element={<LogRun />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
  const form = screen.getByRole('heading', { name: 'running.logTitle' }).closest('form')
  const type = (id, v) => fireEvent.change(form.querySelector(`#${id}`), { target: { value: v } })
  return { refresh, form, type, submit: () => fireEvent.submit(form) }
}

const lastBody = () => JSON.parse(authFetch.mock.calls.at(-1)[1].body)

beforeEach(() => { authFetch.mockReset() })

describe('LogRun', () => {
  it('updates the pace preview as distance and time are typed', () => {
    const { type } = renderLog()
    expect(screen.getByText('–')).toBeInTheDocument()
    type('run-distance', '5')
    type('run-duration', '25:00')
    expect(screen.getByText('5:00 /km')).toBeInTheDocument()
    type('run-duration', '1:00:00')
    expect(screen.getByText('12:00 /km')).toBeInTheDocument()
    type('run-duration', 'abc')
    expect(screen.getByText('–')).toBeInTheDocument()
  })

  it('shows the pace per mile in miles', () => {
    const { type } = renderLog({ unit: 'mi' })
    type('run-distance', '3')
    type('run-duration', '24:00')
    expect(screen.getByText('8:00 /mi')).toBeInTheDocument()
  })

  it('a 0 or empty distance shows an error and sends no request', () => {
    const { type, submit } = renderLog()
    type('run-duration', '25:00')
    for (const d of ['0', '', '-3']) {
      type('run-distance', d)
      submit()
      expect(screen.getByText('running.errDistance')).toBeInTheDocument()
    }
    expect(authFetch).not.toHaveBeenCalled()
  })

  it('a bad time shows an error and sends no request', () => {
    const { type, submit } = renderLog()
    type('run-distance', '5')
    for (const d of ['abc', '1:60', '', '0', '0:00']) {
      type('run-duration', d)
      submit()
      expect(screen.getByText('running.errDuration')).toBeInTheDocument()
    }
    expect(authFetch).not.toHaveBeenCalled()
  })

  it('in miles, the POST body\'s distance_m is metres', async () => {
    authFetch.mockReturnValue(ok({ activity: { id: 1 } }))
    const { type, submit } = renderLog({ unit: 'mi' })
    type('run-distance', '3.1')
    type('run-duration', '25:00')
    submit()
    await waitFor(() => expect(authFetch).toHaveBeenCalledTimes(1))
    const body = lastBody()
    expect(body.distance_m).toBe(Math.round(3.1 * 1609.344)) // 4989
    expect(body.duration_s).toBe(1500)
  })

  it('posts the expected body, including the browser tz, to /running/activities', async () => {
    authFetch.mockReturnValue(ok({ activity: { id: 1 } }))
    const { type, submit } = renderLog()
    type('run-distance', '10')
    type('run-duration', '50:00')
    type('run-elev', '120')
    type('run-title', '  Long run  ')
    type('run-notes', '  felt good ')
    type('run-start', '2026-11-01T07:30')
    submit()
    await waitFor(() => expect(authFetch).toHaveBeenCalledTimes(1))
    const [url, init] = authFetch.mock.calls[0]
    expect(url).toMatch(/\/running\/activities$/)
    expect(init.method).toBe('POST')
    expect(init.headers['Content-Type']).toBe('application/json')
    expect(lastBody()).toEqual({
      title: 'Long run',
      started_at: new Date('2026-11-01T07:30').toISOString(),
      distance_m: 10000,
      duration_s: 3000,
      elevation_gain_m: 120,
      notes: 'felt good',
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
    })
  })

  it('leaves optional fields out instead of sending empty strings', async () => {
    authFetch.mockReturnValue(ok({ activity: { id: 1 } }))
    const { type, submit } = renderLog()
    type('run-distance', '5')
    type('run-duration', '25:00')
    submit()
    await waitFor(() => expect(authFetch).toHaveBeenCalledTimes(1))
    const body = lastBody()
    for (const k of ['title', 'notes', 'elevation_gain_m']) expect(body).not.toHaveProperty(k)
    expect(typeof body.tz).toBe('string')
  })

  it('success calls refresh() once and returns to /running', async () => {
    authFetch.mockReturnValue(ok({ activity: { id: 1 } }))
    const { type, submit, refresh } = renderLog()
    type('run-distance', '5')
    type('run-duration', '25:00')
    submit()
    expect(await screen.findByText('progress page')).toBeInTheDocument()
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('a server error is shown as text, refresh() is not called, and the form stays', async () => {
    authFetch.mockReturnValue(fail(400, { error: '<img src=x onerror=alert(1)> Start time is in the future' }))
    const { type, submit, refresh, form } = renderLog()
    type('run-distance', '5')
    type('run-duration', '25:00')
    submit()
    expect(await screen.findByText(/Start time is in the future/)).toBeInTheDocument()
    expect(form.querySelector('img')).toBeNull()
    expect(refresh).not.toHaveBeenCalled()
    expect(screen.queryByText('progress page')).toBeNull()
  })
})
