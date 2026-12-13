// RouteBuilder is being built by A1. These are the agreed cases; turn each
// it.todo into a real test (and import the component) once it lands.
import { describe, it } from 'vitest'

describe('RouteBuilder (pending)', () => {
  it.todo('adds a waypoint on map click and updates the distance')
  it.todo('undo removes the last waypoint; undo on an empty route is a no-op')
  it.todo('out-and-back doubles the distance and mirrors the waypoints')
  it.todo('caps waypoints at 500 and shows a message instead of adding more')
  it.todo('falls back to straight lines when the Valhalla request fails')
  it.todo('renders route names as text (no markup injection)')
})
