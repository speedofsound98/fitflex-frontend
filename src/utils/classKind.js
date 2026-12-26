// classKind.js — the kind of mover a class (or a booking) belongs to, for its colour band:
// from its sport type, else from its studio's services (studio_services, when the class
// carries them), else the neutral look. Kinds and colours live in kinds.js.
import { KINDS, NO_KIND, kindsOf } from './kinds';

export function classKind(cls) {
  const sport = (cls?.sport_type || '').trim().toLowerCase().replace(/\s+/g, '-');
  const bySport = sport && KINDS.find(k => k.services.includes(sport) || k.aliases.includes(sport));
  return bySport || kindsOf({ services: cls?.studio_services })[0] || NO_KIND;
}
