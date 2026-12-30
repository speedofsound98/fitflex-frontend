# Running — plan & spec

Living doc for the `/running` feature: a Strava-style route builder plus progress
tracking (mainly **weekly mileage**) inside FitFlex. It is for members only (role `user`), like `/nutrition`.
Update the checklist as pieces ship.

Visual language: the layout follows Strava's (map-first route builder, a weekly-mileage bar
chart, an activity feed), but it is styled with FitFlex's own tokens from `src/index.css`: `brand-500` orange,
`ink-*`, `rounded-3xl` cards, Archivo headings, lucide icons. It uses no Strava branding or assets.

## Decisions

| Topic | Choice | Why |
|-------|--------|-----|
| Map | **Leaflet + react-leaflet**, OpenStreetMap tiles | Free with no API key, light, and well known |
| Snap-to-path routing | **Valhalla** public server (`valhalla1.openstreetmap.de`), `pedestrian` costing | No key needed, and it routes on foot paths. The OSRM demo server only does car routing |
| Fallback | Straight-line segments (toggle "Snap to paths" off) | Works offline or when Valhalla is rate-limited |
| Elevation | From Valhalla `/height`, taken from the route shape (phase 3b) | Same provider, no key |
| Units | km by default, with a km/mi toggle stored per user | Weekly mileage in either unit |
| Week start | Monday | Same as Strava |
| Charts | Hand-written SVG (no chart library) | Matches the existing dashboard mini-charts and keeps the bundle small |
| Storage | 2 new tables, created at startup the same way the nutrition tables are | Follows the existing migration pattern in `server.js` |

## Data model

```sql
run_routes (id, user_id → users, name, waypoints JSONB [[lat,lng],…],
            geometry JSONB [[lat,lng],…]  -- full snapped polyline,
            distance_m INT, elevation_gain_m INT NULL, snap BOOL,
            created_at, updated_at)

run_activities (id, user_id → users, route_id → run_routes NULL ON DELETE SET NULL,
                title, started_at TIMESTAMPTZ, distance_m INT, duration_s INT,
                elevation_gain_m INT NULL, notes TEXT NULL,
                source TEXT CHECK (source IN ('manual','gpx','route')),
                geometry JSONB NULL, created_at)
```

Pace is computed from the data (`duration_s / distance_m`) and never stored.

## API (all `requireAuth` + role `user` + owner-scoped)

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/running/routes` | My saved routes (geometry is left out of the list) |
| GET | `/api/running/routes/:id` | One route with its geometry |
| POST | `/api/running/routes` | Save a route |
| PATCH | `/api/running/routes/:id` | Rename or re-save a route |
| DELETE | `/api/running/routes/:id` | Delete a route |
| GET | `/api/running/activities?limit=&before=` | Activity feed, newest first |
| POST | `/api/running/activities` | Log a run (manual or from a route) |
| PATCH / DELETE | `/api/running/activities/:id` | Edit or delete a run |
| GET | `/api/running/stats?weeks=12&tz=Asia/Jerusalem` | Weekly totals (distance, time, runs, elevation), this week, this month, year-to-date, longest run |

The weekly buckets are built in SQL with `generate_series` + `date_trunc('week', started_at AT TIME ZONE $tz)`, so empty weeks come back as zeros.

## Frontend

```
/running                 → RunningLayout (pill tabs, same pattern as the /dashboard layout)
  index  → Progress      weekly-mileage chart, this-week card, totals, recent runs
  routes → RouteList     saved routes as cards (polyline thumbnail, distance)
  routes/new, routes/:id → RouteBuilder  full-screen map + side panel
  log    → LogRun        form (it can pre-fill from a route)
```

### Route builder (copying Strava's)
- Click the map to add a waypoint; the route snaps to paths between waypoints
- Side panel: distance (live), elevation gain, waypoint count, est. time at my average pace
- Tools: **Undo**, **Clear**, **Out & back** (mirror the route), **Loop back to start**, snap toggle
- Drag a waypoint to move it; click a waypoint to delete it
- Save (name), then "Log a run on this route"
- Locate me (browser geolocation) to center the map on first open

### Progress (weekly mileage is the hero)
- **Weekly bars**, last 12 weeks; the current week highlighted in brand orange; hover shows km, time and runs
- **This week** card: distance, time, elevation, runs, plus a day strip Mon to Sun (dots sized by distance, as in Strava)
- Optional weekly goal (km) with a progress ring
- Totals: this month, year to date, all time, longest run, best avg pace
- Recent activities feed: title, date, distance · pace · time, and a route thumbnail if it has one

## Phases

- [x] **Phase 1 (backend):** `running.js` (tables, routes/activities CRUD, keyset pagination, prefs, weekly stats); 12 tests in `test/running.test.js`. *Built on branch `feat/running`, not yet committed*
- [x] **Phase 2 (progress UI):** `/running` layout (km/mi toggle), Progress tab (this-week card + goal bar + Mon–Sun strip, 12-week chart with a table view, totals, paginated run feed with thumbnails), Log Run form, NavBar link, en + he. Run titles use the runner's timezone. Checked on desktop, light + dark
- [x] **Phase 3 (route builder):** done. Leaflet map, click/drag/remove waypoints, Valhalla foot-path snapping (from the browser, straight-line fallback), undo/clear/out-and-back/loop/locate, save/load (saved geometry seeds the leg cache), route list with thumbnails, "Log a run on this route", GPX export for the watch
- [x] **Phase 3b:** elevation gain + profile from Valhalla `/height`, smoothed over ~350 m (raw map heights over-count 3-4×)
- [x] **Run page + rich Garmin data:** `/running/runs/:id` with map, pace/HR/elevation/cadence/power charts (shared hover), splits, laps, Training Effect and running dynamics. Duplicate imports merge: one run, one row, and the copy with more data wins (`garmin/details.js` dataScore)
- [x] **Dashboard:** Running tab + compact card (this week vs goal, 8-week bars, last run)
- [x] **Save a run as a route:** run page → "Save as route": the track becomes a route (≤ 40 waypoints taken from the track itself, so it reopens exactly), and the run is linked to it
- **Smarter routing: suggestions from a start pin** (decided 2026-12-13: Familiar/Explore toggle, Familiar by default; distance only for now)
  - [x] **A. Your running profile + private heatmap** (backend `running-profile.js`): `GET /api/running/profile` (usual distances, per weekday, pace, climbing/km, loop share, recent long runs) and `GET /api/running/heat` (~28 m cells with how many of your runs crossed each, near a point). Own data only, never shown to others; rebuilt lazily when runs change
  - [x] **B. Suggest a route** (`utils/routeSuggest.js`, `RouteSuggestPanel`): start pin + distance + Familiar/Explore → ~10 candidate loops / out-and-backs snapped by Valhalla (one request each, 2 at a time), the ones off by > 8% retried rescaled, scored on distance error, self-overlap, familiarity and your loop habit → top 3 distinct with reasons (% known/new, +m, est. time) → "Use this route" loads it into the builder
  - [x] **Avoid closed areas:** suggestions keep out of campuses, schools, kindergartens, hospitals, prisons, military and private areas (OpenStreetMap often draws them open: Givat Ram has no access tag). Loop stops are nudged out, crossing routes re-routed around them (Valhalla `exclude_polygons`, public limit 100 vertices / 10 km), the rest sink and show "Passes through …". Not areas your start is in or that you've run through. Toggle on by default. Data: prebuilt tiles for Israel in `public/closed-areas/il` (≈ 8,200 areas, 2.4 MB, 0.1° tiles loaded on demand), else Overpass from the browser. **Refresh every 1–2 months:** `scripts/closed-areas/build.sh --download` (needs `brew install osmium-tool`; extract kept in `~/Projects/osm-data`, not in git). Data © OpenStreetMap contributors, ODbL
  - [ ] **"Can't pass here" spots** (backend: agent A4, `running-avoid.js`; frontend done): mark a spot on the map, your suggestions avoid it
  - [ ] **C.** Green / flat / lit styles (Valhalla costing options + edge attributes), heatmap overlay on the builder map
  - [ ] **D.** "What to run today" distance on the dashboard card (weekly goal left, recent long runs, ≤ 10% long-run jumps)
  - [ ] **E.** Learn from what you pick and run (adjust scoring weights); optional fountains/toilets from OpenStreetMap
  - Not used: Strava's global heatmap (terms don't allow it)
- [x] **Phase 5 (Garmin, agent A2):** merged. Provider layer (personal real, business stub), encrypted keys, FIT/GPX/TCX import + in-browser export unzip with batch upload, GPX route export, Devices tab, cross-instance sync claim, cookie-free OAuth. *Blocked:* the Personal API endpoint paths (from Garmin's Swagger page) are needed before sync pulls data. See `../RUNNING_AGENTS.md`
- [x] **Phase 6 (hardening, agent A3):** done. 2 rounds: 10 bugs found and fixed (5 in running.js, 5 in Garmin), backend 171 tests, frontend 54 tests + 6 RouteBuilder placeholders. CI: lint, SQL rule, Semgrep auth rule, secret scan, audit

## Training plan (`/running/plan`)
Replaces the old spreadsheet page; `/training-plan` redirects here. The backend's `/api/workout-plan/*` is unused once this is live and can then be removed.

- **Saved plans:** table `training_plans` (weeks as JSONB), up to 30 per member, one main plan (`users.main_plan_id`, else the oldest). The main plan's next session shows on the dashboard's running card. Private: other runners never see plans.
- **Minimal first:** only this week's sessions; the other weeks and the chart are behind "Show all". Tapping a session edits it in place (its own Save). "Edit whole plan" (⋯ menu) turns everything into fields, for the name, usual days, phases and weeks.
- **Days:** a plan has usual days; any session can have its own day that week (an exception). Changing a usual day moves every week except the exceptions. Weeks start on Monday or Sunday, set by the plan's first day.
- **Not only running:** strength, cycling, swimming, yoga, mobility, football, other. Those are measured in minutes and ticked by hand.
- **Ticked by your runs:** worked out on every load, never stored: same local day, distance within 35% (or 2 km), closest first, one run per session. "Wrong run?" unlinks it for good.
- **Spreadsheets only in and out:** `training-plan-excel.js` (backend) reads "Run 1 km / type" columns, weekday columns, and our own export (one row per session). Nothing is saved until the member has checked the draft. `.xlsx` and `.csv`, 2 MB.
- **API:** listed at the top of `training-plan.js`. Saving needs the `rev` the plan was loaded with; an older one gets a 409.

## Together: shared runs and plans
- **Ran with** (a run's page): invite someone, they say yes and pick which of their runs it was, or get a copy they can correct. Everyone keeps their own run, so distances can differ. Untick a name to take them off. A no is final.
- **Shared plan** (Plan → Train together): the owner invites. Only the owner changes the plan for everyone. Each member ticks their own sessions and can change the amount or skip one just for themselves.
- Invitations wait at the top of every Running page, and the bell links there.

## Wrapped (`/running/wrapped/<year>`)
The year as a story video. How to change it, and what to do for 2027: `src/wrapped/README.md`.

## Out of scope for now
Social features (kudos, segments, leaderboards), live GPS recording.

## Roadmap: more sports and a community heatmap (decided 2026-12-13)
Order: 1 → 2 → 3 → 4. **Running stays exactly as it is, as its own tab.** Every other sport goes under one collapsible **Sports** tab in the menu, which expands to Skiing, Cycling, Swimming, …; each sport has its own page there. Nothing is renamed and Running isn't merged in (decided 2026-12-13).

### 1. Foundation: every sport, not just runs
- Stop dropping non-running activities at import; store `sport` + `sub_sport` on every activity.
- Running keeps showing runs only. The Sports tab lists only sports you actually have activities for (plus Skiing once it's built); each opens its own page with its own stats.
- Then re-import the Garmin export: it already holds the ski days, rides and swims (dedupe prevents copies).

### 2. Skiing (top priority): resort + off-piste in and around the resort ("sidecountry")
- Descents vs lifts from the watch's per-run laps (Garmin resort skiing); map with descents coloured by speed, lifts grey.
- Each descent matched to OpenStreetMap pistes (`piste:type=downhill`, `piste:difficulty`, `aerialway=*`): the slope's name and difficulty, or **off-piste**.
- Day stats: runs, vertical, top speed, time on lifts vs skiing, off-piste runs and vertical. Season stats: days, vertical, best day, off-piste share.
- Later: suggest marked slopes you haven't skied, at your usual difficulty.
- **Never** suggest off-piste or touring lines (avalanche safety can't be judged from map data): off-piste is recorded and reviewed only.
- Cross-country (nordic) can reuse the running engine on `piste:type=nordic` trails if wanted.

### 3. Triathlon
- Bike: power, cadence, speed pages; route builder + suggestions get a cycling mode (Valhalla `bicycle` costing: road / gravel / mountain).
- Swim: pool (lengths, pace /100 m, strokes, SWOLF) and open water (GPS map).
- Multisport FIT files → one race with swim, T1, bike, T2, run inside.
- Weekly view across sports (hours, distance per sport), combined training load later.

### 4. Community heatmap (what Strava's global heatmap does), per sport
1. Separate opt-in, off by default, independent of profile visibility (a private profile can still contribute anonymously).
2. Privacy zones per member (home, work; 200 m–1 km): nothing inside is ever shared, on the community map or a public profile.
3. Random trim of 200–500 m from each activity's start and end (a fixed cut points at the home).
4. A cell shows only with ≥ 5 different people on ≥ 10 different days.
5. Levels (low / medium / high / very high, relative to the area), never counts.
6. Rebuilt weekly from activities ≥ 7 days old, so a change can't be tied to one activity.
7. Never shown in sensitive areas (OpenStreetMap military, prisons, …): Strava's 2018 lesson.
8. Old data fades over 12–24 months; one map per sport.
9. Input cleaned: driving speeds and GPS glitches dropped.
10. Activities synced through Garmin's API stay out unless Garmin's terms allow it; imported files are fine with consent.
11. Opt-out or account deletion removes the member's data at the next rebuild.
12. Areas with too few contributors stay hidden; suggestions there fall back to your own heatmap.
- Uses: a "Popular" style in suggestions and a map layer.
- Before many members: our own Valhalla server (the public one has fair-use limits).
