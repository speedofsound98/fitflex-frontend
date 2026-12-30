// story.js — the part a member's own Claude writes: one short line per scene, the colours and which scenes to use.
// They run it in their own Claude (their plan, their usage) and paste the answer back. FitFlex never sees their
// Claude account: Anthropic doesn't let other apps sign in with a Claude plan or send requests through it.
// Every number in the video comes from FitFlex's data. A line with a digit in it is dropped, so a made-up number can't get in.
export const MAX_LINE = 60;

export function buildPrompt({ facts, scenes, looks, lang, year, sport }) {
  const example = { look: looks[0], scenes, lines: Object.fromEntries(scenes.map(s => [s, '...'])) };
  return [
    `Write the words for a short vertical video about my ${year} in ${sport}. It is my own year, for my Instagram story, so write as me.`,
    `My numbers:\n${facts.map(f => `- ${f}`).join('\n')}`,
    `The video already shows these numbers. You add one short line under each scene: ${scenes.join(', ')}.`,
    [
      'Rules:',
      `- ${lang === 'he' ? 'Hebrew as people speak it in Israel, not translated English.' : 'English.'} Up to ${MAX_LINE} characters a line.`,
      '- No digits, and no facts that are not in my numbers. No hashtags, emoji, links or names.',
      '- Specific and a bit funny beats inspirational. No slogans.',
      `- look: one of ${looks.join(', ')}, whichever fits my year.`,
      '- scenes: the same scenes, in the order that tells it best. Leave out any that are not interesting. Keep "open" first and "close" last.',
    ].join('\n'),
    `Answer with only this JSON:\n${JSON.stringify(example, null, 1)}`,
  ].join('\n\n');
}

export const claudeLink = (prompt) => `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;

const cleanLine = (v) => {
  if (typeof v !== 'string') return null;
  // eslint-disable-next-line no-control-regex -- control and direction characters have no place in a caption
  const s = v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
  return s && s !== '...' && s.length <= MAX_LINE && !/\p{N}|https?:|www\./iu.test(s) ? s : null;
};

// The pasted answer → { story, dropped } (dropped = lines that broke a rule), or null if there's nothing usable in it.
export function readStory(text, { scenes, looks }) {
  const from = String(text).indexOf('{'), to = String(text).lastIndexOf('}');
  if (from < 0 || to < from) return null;
  let raw;
  try { raw = JSON.parse(String(text).slice(from, to + 1).replace(/[\u201c\u201d]/g, '"')); } catch {
    try { raw = JSON.parse(String(text).slice(from, to + 1)); } catch { return null; }
  }
  if (!raw || typeof raw !== 'object') return null;
  const lines = {};
  let dropped = 0;
  for (const id of scenes) {
    if (!raw.lines || !Object.hasOwn(raw.lines, id)) continue;
    const line = cleanLine(raw.lines[id]);
    if (line) lines[id] = line; else dropped++;
  }
  const picked = Array.isArray(raw.scenes) ? [...new Set(raw.scenes)].filter(s => scenes.includes(s) && s !== 'open' && s !== 'close') : [];
  const order = picked.length ? ['open', ...picked, 'close'].filter(s => scenes.includes(s)) : null;
  const look = looks.includes(raw.look) ? raw.look : null;
  if (!Object.keys(lines).length && !order && !look) return null;
  return { story: { lines, order, look }, dropped };
}
