// The studio's hours, stretched to fit anything booked outside them (an 8:00 session still shows).
export function getTimeRows(openingHour, closingHour, items = []) {
  let first = openingHour;
  let last = closingHour - 1;
  for (const it of items) {
    const h = new Date(it.datetime).getHours();
    if (h < first) first = h;
    if (h > last) last = h;
  }
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => i + first);
}
