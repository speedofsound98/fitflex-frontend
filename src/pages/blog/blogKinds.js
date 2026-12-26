// blogKinds.js — a blog post's kind of mover, read from its tags (src/utils/kinds.js), and the
// colours that follow from it: tag stickers and the poster title's shadow.
import { KINDS } from '../../utils/kinds';

// The kind a tag names ("running", "Yoga", "hiit"), or null.
export function tagKind(tag) {
  const k = String(tag || '').trim().toLowerCase();
  if (!k) return null;
  return KINDS.find(kind => kind.aliases.includes(k) || kind.services.includes(k)) || null;
}

// A post's kind: the first of its tags that names one.
export function postKind(post) {
  for (const tag of post?.tags || []) {
    const kind = tagKind(tag);
    if (kind) return kind;
  }
  return null;
}

// The sticker colour for a tag, by its kind; other topics are sky.
const KIND_TONE = { run: 'orange', yoga: 'sage', shiatsu: 'cream', pilates: 'blush', lift: 'ink' };
export const tagTone = (tag) => KIND_TONE[tagKind(tag)?.id] || 'sky';

// The poster title's offset shadow in a kind's colour (strength is near-black, so its orange).
export const titleShadow = (kind) => (kind ? (kind.id === 'lift' ? kind.shadow : kind.bg) : undefined);
