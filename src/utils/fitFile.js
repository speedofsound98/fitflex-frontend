// fitFile.js — is this .fit file a recorded activity? A full Garmin export is about 98% daily logs (steps,
// sleep, heart rate) in the same format, and sending those to the server made a big import take hours.
// The kind is in the first message (file_id, field 0; 4 = activity), so only the first bytes are read.
// Anything unclear counts as an activity: the server decides, and no run is lost.
const ACTIVITY = 4;

export function isActivityFit(bytes) {
  const def = bytes[0];                                     // the header's length: the first message starts there
  if (!(bytes.length > def + 6) || (bytes[def] & 0xc0) !== 0x40) return true;    // not a definition message
  const big = bytes[def + 2] === 1;
  const message = big ? (bytes[def + 3] << 8) | bytes[def + 4] : bytes[def + 3] | (bytes[def + 4] << 8);
  if (message !== 0) return true;                           // not file_id
  const fields = bytes[def + 5];
  let at = def + 6 + 3 * fields;
  if (bytes[def] & 0x20) at += 1 + 3 * bytes[at];           // developer fields
  at += 1;                                                  // the data message's own header
  for (let i = 0; i < fields; i++) {
    const field = def + 6 + 3 * i;
    if (bytes[field] === 0) return at >= bytes.length || bytes[at] === ACTIVITY;
    at += bytes[field + 1];
  }
  return true;
}
