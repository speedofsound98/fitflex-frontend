// kinds.js — the kinds of mover, shared by the home page and the rest of the site. Each kind has
// the colours of its home page scene (every bg/fg pair is at least 4.5:1) and the studio
// services that belong to it (the fixed list in fitflex-backend/studio-public.js).
// Services with no kind (cycling, dance, swimming) still show under "All".

export const KINDS = [
  { id: 'run', bg: '#f2a65a', fg: '#2a1a10', shadow: '#fff1dd', services: ['running'], aliases: ['running', 'run'] },
  { id: 'yoga', bg: '#cfe0d4', fg: '#1f3a2e', shadow: '#ffffff', services: ['yoga', 'meditation'], aliases: ['yoga'] },
  { id: 'shiatsu', bg: '#efe1c6', fg: '#3b2a1e', shadow: '#ffffff', services: ['shiatsu', 'massage', 'reflexology', 'acupuncture', 'physiotherapy'], aliases: ['shiatsu'] },
  { id: 'pilates', bg: '#f3d3d0', fg: '#4a1f2a', shadow: '#ffffff', services: ['pilates'], aliases: ['pilates'] },
  { id: 'lift', bg: '#1b1f2a', fg: '#ffffff', shadow: '#b24c17', services: ['personal-training', 'hiit', 'crossfit', 'boxing', 'martial-arts'], aliases: ['strength', 'hiit', 'lift'] },
];

export const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k]));

// A studio with none of the kinds' services gets this neutral look.
export const NO_KIND = { id: null, bg: '#e9e3d8', fg: '#1d2733', shadow: '#ffffff', services: [] };

// The kinds a studio belongs to, in KINDS order.
export function kindsOf(studio) {
  const services = Array.isArray(studio?.services) ? studio.services : [];
  return KINDS.filter((k) => k.services.some((s) => services.includes(s)));
}

// The kind a link asks for: ?kind=yoga, or the older ?q=yoga / ?q=strength links.
export function kindFromParams(params) {
  const kind = params.get('kind');
  if (kind && Object.hasOwn(KIND, kind)) return kind;
  const q = (params.get('q') || '').trim().toLowerCase();
  return KINDS.find((k) => k.aliases.includes(q))?.id || null;
}
