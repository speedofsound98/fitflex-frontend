# FitFlex design guidelines

How FitFlex should look, read and behave. The goal: a product that feels made by people
who run, teach and book classes here, not assembled from a landing-page template.

Read this before designing or restyling a page. It replaces the "landing / marketing"
direction in `REDESIGN.md` (which is kept as history of the first overhaul). Tokens still
live in `src/index.css`.

---

## 1. Principles

1. **Real content leads.** Show actual studios, actual classes this week, actual runs. A
   page that would look the same with any product's name on it is not done.
2. **Say less, say it specifically.** One concrete sentence beats three generic ones.
   "Book a yoga class in Jerusalem tonight" beats "Everything you need for your next workout".
3. **Never decorate with fake evidence.** No invented members, ratings, counts or quotes.
   If we don't have the number, we don't show a number.
4. **Hierarchy from size, weight and space, not from ornaments.** If a heading needs a
   label above it, a coloured chip beside it and an icon on top, the heading is wrong.
5. **Orange means "you can act here".** It's the brand, so it has to stay rare to mean
   anything.
6. **Hebrew is a first language, not a translation.** Every layout is designed in both
   directions and checked in both.

---

## 2. The template look: what to stop doing

These are the patterns that make FitFlex read as generated. Each has a replacement.

| Pattern | Where it is today | Do instead |
|---|---|---|
| All-caps slogan hero ("STRONGER EVERY DAY") | `Home.jsx` | A plain sentence-case headline that says what FitFlex does and where (see §8). |
| Fake social proof: gradient avatar circles + "Loved by our members" | `Home.jsx` (`AVATAR_GRADIENTS`) | Remove. When we have real reviews (planned: verified reviews), quote one real person by first name and studio. |
| Abstract decorative illustration (dumbbell on a wave, concentric rings, dot grid) | `assets/hero-band.svg` | Real photos of real studios, with permission. No photo → no image; let the content (class list, map) be the visual. |
| Eyebrow label over every heading (`WHY FITFLEX`, `GETTING STARTED`, `DIRECTORY`, `PRICING`) | 15 uses in 12 files | Delete. The heading carries the meaning. Keep the `.eyebrow` class only inside studio themes that choose it. |
| Three equal feature cards, each with an icon in a soft rounded square | Home "Why FitFlex", Pricing "How credits work"; the icon chip appears in 19 files | Write the point as a sentence or a short list. Use a card only for a thing the user can open or act on. |
| "01 / 02 / 03" how-it-works steps | `Home.jsx` | Usually unnecessary (sign up, browse, book is obvious). If a flow really needs steps, show it on the page where it happens. |
| Dark rounded banner CTA ("Own a fitness studio?") | `Home.jsx` | A normal section with a heading, one sentence and a link. Contrast comes from placement, not a slab of navy. |
| Floating pill navbar with a large soft shadow | `NavBar.jsx` | A full-width bar with a hairline bottom border, sitting on the page. |
| Everything rounded: `rounded-full` (265 uses), `rounded-3xl` / `rounded-[2.5rem]` (107) | everywhere | The radius scale in §4. |
| Soft drop shadows on cards (`shadow-card` / `shadow-pill`, 224 uses) | everywhere | 1px borders for cards; shadows only on things that float above the page (menus, dialogs, map popups). |
| Hover lift (`hover:-translate-y-1`) | 8 files | A colour or border change on hover. Things don't jump. |
| Unverifiable marketing claims ("hundreds of classes at top studios", "thousands of fitness enthusiasts") | `home.*` copy | State what's true and checkable, or nothing. |
| Em dashes and stacked clauses in UI copy ("Get Started — It's Free") | `home.*`, some others | Short sentences. A period or a comma. |
| Gradients as decoration (avatar fills, "Most popular" card, cover heroes) | 8 files | Flat colour. A gradient is allowed only where it does a job (the map heat layer, a photo scrim for legible text). |

A quick self-test: **cover the logo. Could this page belong to a SaaS for invoices?** If yes,
it's template, not FitFlex.

---

## 3. Colour

Keep the existing palette; change how much of it we use.

- **Background:** `cream` (`#f7f4ee`) for public pages, `paper` for the logged-in app. Good as is.
- **Text:** `ink-900` headings, `ink-700` body, `ink-500` secondary. Don't go lighter than
  `ink-500` for anything someone needs to read (contrast).
- **Brand orange (`brand-500/600`)** is for: the primary button, links, the active nav item,
  selected states, and data that *is* the user's (their run line on a map, their bar in a chart).
  Rough budget: **one orange focal point per screen**, plus links.
- Not for: headings, decorative numbers, icon backgrounds, section labels, illustration.
- **Contrast fix (measured):** today's white text on `brand-500` is 3.1:1 and `brand-600` links
  on cream are 3.5:1. Both fail AA for normal-size text (4.5:1). Use instead:
  - primary button: `bg-brand-700 text-white` (5.3:1), hover `bg-brand-800`
  - links and orange text: `text-brand-700` (4.9:1 on cream)
  - `brand-500` stays for non-text marks: map lines, chart bars, focus rings, the logo dot.
- **Surfaces:** cards are `surface` with `border border-ink-100`. Tinted panels (`brand-50`)
  only to mark something genuinely different (a warning, the user's own booking).
- **Status colours** (red, amber, green) only for status, always with a word or an icon,
  never colour alone.
- **Dark mode** stays token-driven (`[data-theme="dark"]`). Check every new screen in it.

## 4. Shape and depth

| Element | Radius | Tailwind |
|---|---|---|
| Buttons, inputs, selects | 8px | `rounded-lg` |
| Cards, panels, images | 12px | `rounded-xl` |
| Dialogs, sheets | 16px | `rounded-2xl` |
| Avatars, toggles, status dots, filter chips | full | `rounded-full` |

- Nothing bigger than `rounded-2xl`. No `rounded-3xl`, no arbitrary `rounded-[2.5rem]`.
- Cards: `border border-ink-100`, no shadow. Floating layers: `shadow-card`, nothing heavier.
- Prefer dividers and whitespace over boxes. A list of classes is a list (rows with
  dividers), not a grid of shadowed cards.

## 5. Typography

- **Sentence case everywhere**, including headings and buttons. No all-caps except tiny
  table headers, and never in Hebrew.
- **Scale** (keep it short):
  - Page title: `text-3xl sm:text-4xl font-bold`
  - Section: `text-xl sm:text-2xl font-semibold`
  - Card title / row title: `text-base font-semibold`
  - Body: `text-base`, secondary `text-sm text-ink-500`
- `font-black` and `clamp()` display sizes are retired from the public pages.
- **Reading width:** paragraphs `max-w-prose` (~65ch). Long lines are a template tell too.
- **Numbers** (times, paces, prices, credits): `tabular-nums`; durations and paces always
  render LTR, also inside Hebrew text.
- **Letter-spacing:** none on Hebrew, ever (it breaks the words apart). Latin headings can use
  `tracking-tight`; nothing wider.
- **Fonts: one decision for you.** Inter + Archivo is the most common pairing in generated
  sites. Options:
  1. Keep Inter for the UI and drop Archivo, so headings are Inter semibold. It costs nothing
     and is already calmer.
  2. Choose one family with real character that covers Hebrew and Latin (for example Rubik,
     Assistant or IBM Plex Sans Hebrew) for both UI and headings.

  Until that's decided, follow option 1. Whichever we pick, Heebo stays as the Hebrew fallback.

## 6. Layout

- **Start from the content, not a section template.** Decide what the user came to do, put
  that first, and stop when it's done. Short pages are fine.
- **Left-aligned** (start-aligned in Hebrew) by default. Centred text only for very short
  empty states.
- **Vary the rhythm.** Not every section is heading + 3 columns at `py-24`. A dense list can
  sit right under a title; a single sentence can have room around it.
- **Widths:** app pages `max-w-6xl`, reading pages `max-w-3xl`. One container per page,
  not a new `max-w-7xl` box per section.
- **Grids** only for things of the same kind the user compares (studios, classes, runs). The
  card shows real data: name, neighbourhood, next class time, a photo if we have one.
- **Empty states** say what to do next, with one action ("No studios match 'pilates'.
  Clear the search").

## 7. Imagery and icons

- **Photos:** real studios and real classes, with the studio's permission, credited where
  appropriate. Prefer natural light and real people over posed stock. Crop with intent
  (faces, hands, the room), not just centre.
- **No AI-generated or stock "athlete in motion" images**, and no abstract SVG art standing
  in for a photo.
- **Without a photo**, show the studio's initial on a flat tint, or no image at all.
- **Icons** (`lucide-react`) only where they help someone scan or act: navigation, inside
  buttons next to a label, beside a data label (distance, time, elevation). Never as
  decoration above a heading, never in a coloured chip just to fill space.
- One stroke width (`strokeWidth={1.75}`), sized to the text next to it (`w-4 h-4` with
  `text-sm`).

## 8. Words

The voice is a friendly person at the front desk: direct, specific, a bit warm, never salesy.

- **Write like you talk.** "Book a class", not "Reserve your spot and enjoy the class".
- **Be specific and true.** Name places, sports, times. Drop superlatives ("best",
  "top", "seamless", "everything you need", "unlock", "elevate", "journey").
- **No claims we can't back up.** No counts, ratings or "loved by" until they come from real
  data on the page.
- **Buttons are verbs** saying what happens: "Find a class", "Book", "List your studio".
  Not "Get Started", not "Learn more".
- **Short sentences, no em dashes** in interface copy.
- **Hebrew written natively**, not translated word for word. Use gender-neutral or
  plural forms where possible; where gender matters, follow the person's setting (as the
  emails already do with `gender_he`).
- Examples of direction (not final copy):
  - Hero: "Classes at independent studios near you. One credit balance for all of them."
  - Studio pitch: "Run a studio? Put your schedule on FitFlex. Free while we're starting."
  - Credits: "Each class costs a set number of credits. Cancel in time and they come back."

## 9. Motion

- Transitions: colour, background, border and opacity, 150ms. No movement on hover.
- Things that appear (menus, toasts) can fade or slide a few pixels; nothing bounces.
- Respect `prefers-reduced-motion`: turn non-essential animation off.

## 10. Hebrew and RTL

- Use logical properties: `ms-*`/`me-*`, `ps-*`/`pe-*`, `text-start`, `start-0`. Never
  `ml-`/`mr-`/`text-left` in new code.
- Mirror directional icons (arrows, chevrons) in RTL; don't mirror clocks, play buttons,
  checkmarks or maps.
- Numbers, times, URLs, emails and phone numbers sit in `dir="ltr"` spans.
- Check every screen in both languages before merging; Hebrew text runs about 10–20% shorter,
  so layouts should not depend on English line breaks.

## 11. Studio pages (public `/studios/:id`, including Laurence's)

A studio's page is **the studio's**, with FitFlex as quiet infrastructure.

- The studio's name, photo, words and schedule lead. FitFlex branding stays in the navbar
  and footer only.
- **Page themes** (`src/utils/pageThemes.js`, `.theme-calm`) are the supported way for a
  studio to look different. A theme re-points tokens; it doesn't fork components. New themes
  follow every rule here (no fake proof, no decorative gradients beyond a subtle background
  wash, sentence case).
- **Laurence's page keeps what makes it hers:** the calm theme (plum and sage, Bellefair
  headings), Hebrew and English versions, phone shown, no public pricing, sessions at 0
  credits, visible in search. Its structure and details may change if a rule here improves
  it, but those features stay unless she asks otherwise.
- Contact details appear only when the studio chose to show them.
- When we have her description and photo, they replace any placeholder copy or image.

## 12. Accessibility (non-negotiable)

- Text contrast AA (4.5:1 body, 3:1 large). `ink-500` on `cream` (5.0:1) is the lightest
  allowed; `ink-400` (2.8:1) is for disabled text and borders only. Orange text and buttons:
  see §3.
- Visible focus ring for keyboard users (already global in `index.css`; don't remove it).
- Tap targets at least 44×44px on touch layouts.
- Every image has a real `alt` (what's in it), or `alt=""` if decorative (which should be rare).
- Information never by colour alone.

---

## 13. Before you merge a UI change

- [ ] Real content, or an honest empty state; no fake numbers, people or quotes
- [ ] No eyebrow labels, icon chips, hover lifts, decorative gradients or all-caps headings
- [ ] Radii and shadows follow §4
- [ ] At most one orange focal point per screen (plus links)
- [ ] Copy: specific, short, verb buttons, no em dashes, no superlatives
- [ ] Checked in Hebrew (RTL) and English, light and dark, at 390px and 1440px wide
- [ ] Keyboard-navigable; contrast passes (orange text is `brand-700`, not 500/600)

## 14. Rolling it out

Do it page by page, starting where first impressions happen. Each step is its own PR.

1. **Primitives:** `Button`, `Card`, `Input`, `Section` components encoding §3–5, so pages
   stop hand-writing `rounded-full … shadow-pill` strings.
2. **Navbar and footer.**
3. **Home:** new headline and copy (§8), real studios and upcoming classes instead of feature
   cards and steps, studio pitch as a plain section, remove the fake avatars and the
   illustration.
4. **Studios list** and **studio page** (Laurence's page checked against §11).
5. **Pricing**, **auth pages**.
6. **Logged-in app** (dashboards, running, groups, settings): mostly radius, shadow and eyebrow
   cleanup; the running pages already lean on real data and are closest to the target.
