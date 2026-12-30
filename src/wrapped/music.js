// music.js — an original tune for a film, composed from a few chords and played by the browser itself. No samples
// and nobody else's music, so there's no licence to worry about. The sport's file picks the chords per look, and a
// tempo that matches what's on screen (for running: one step, one eighth note).
//   score(film, tune) → the notes, as plain data;  renderMusic(film, tune) → an AudioBuffer as long as the film
export const RATE = 48000;

// tune = { beat: seconds, chords: [[midi notes, bass first], ...] }, one chord a bar of 4 beats.
export function score(film, { beat, chords }) {
  const notes = [], end = film.duration;
  const add = (kind, at, length, more) => { if (at < end - 0.05) notes.push({ kind, at, length: Math.min(length, end - at), ...more }); };
  const first = film.parts[1]?.at ?? 0;                                  // the drums come in with the second scene
  const last = film.parts.length > 1 ? film.parts[film.parts.length - 1].at : end;   // and leave with the last one
  for (let bar = 0; bar * beat * 4 < end; bar++) {
    const chord = chords[bar % chords.length], at = bar * beat * 4;
    chord.slice(1).forEach(midi => add('pad', at, beat * 4.1, { midi }));
    // An arpeggio in 16ths, going up and down
    const up = chord.slice(1), run = [...up, up[0] + 12, ...up.slice(1).reverse()];
    for (let i = 0; i < 16; i++) if (i % 8 !== 7) add('pluck', at + i * beat / 4, beat * 0.6, { midi: run[i % run.length] + 12, loud: i % 4 ? 0.6 : 1 });
    for (let i = 0; i < 8; i++) {
      const t = at + i * beat / 2, drums = t >= first - 0.01 && t < last;
      if (t >= first - 0.01 && (i % 2 || i % 4 === 0)) add('bass', t, beat * 0.45, { midi: chord[0] + (i === 7 ? 12 : 0) });
      if (!drums) continue;
      add('hat', t, i % 2 ? 0.09 : 0.04, { loud: i % 2 ? 1 : 0.55 });
      if (i % 4 === 0 || i === 5) add('kick', t, 0.3, { loud: i === 5 ? 0.6 : 1 });
      if (i % 4 === 2) add('clap', t, 0.18, { loud: 1 });
    }
  }
  film.parts.slice(1).forEach(p => add('rise', Math.max(0, p.at - 0.35), 0.45));   // under every change of scene
  return notes;
}

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

export async function renderMusic(film, tune) {
  const ctx = new OfflineAudioContext(2, Math.ceil(film.duration * RATE), RATE);
  // Everything → a limiter → the end fades out.
  const out = ctx.createGain(), limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10; limiter.ratio.value = 8; limiter.attack.value = 0.003; limiter.release.value = 0.15;
  out.gain.setValueAtTime(0.75, 0);
  out.gain.setValueAtTime(0.75, Math.max(0, film.duration - 2));
  out.gain.linearRampToValueAtTime(0, film.duration);
  limiter.connect(out).connect(ctx.destination);

  const noise = ctx.createBuffer(1, RATE, RATE), samples = noise.getChannelData(0);
  let seed = 1;                                                   // the same noise every time
  for (let i = 0; i < samples.length; i++) { seed = (seed * 16807) % 2147483647; samples[i] = seed / 1073741823.5 - 1; }

  // One voice: a source, an optional filter, and a volume that goes up fast and dies away.
  const voice = (n, { type, freq, filter, cutoff, volume, attack = 0.004, pan = 0, hold = false }) => {
    const src = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator();
    if (type === 'noise') { src.buffer = noise; src.loop = true; } else { src.type = type; src.frequency.setValueAtTime(freq, n.at); }
    const amp = ctx.createGain(), side = ctx.createStereoPanner();
    const peak = volume * (n.loud ?? 1), rise = Math.min(attack, n.length / 2);
    amp.gain.setValueAtTime(0.0001, n.at);
    amp.gain.linearRampToValueAtTime(peak, n.at + rise);
    if (hold) amp.gain.setValueAtTime(peak, n.at + Math.max(rise, n.length - 0.25));
    amp.gain.exponentialRampToValueAtTime(0.0001, n.at + n.length);
    side.pan.value = pan;
    let node = src;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = filter; f.frequency.setValueAtTime(cutoff, n.at);
      node = node.connect(f);
    }
    node.connect(amp).connect(side).connect(limiter);
    src.start(n.at); src.stop(n.at + n.length);
    return src;
  };
  const play = {
    pad: (n) => [-6, 6].forEach(cents => { voice(n, { type: 'sawtooth', freq: hz(n.midi), filter: 'lowpass', cutoff: 900, volume: 0.09, attack: 0.25, pan: cents / 10, hold: true }).detune.value = cents; }),
    pluck: (n) => voice(n, { type: 'triangle', freq: hz(n.midi), volume: 0.34, pan: n.midi % 2 ? 0.3 : -0.3 }),
    bass: (n) => { voice(n, { type: 'sawtooth', freq: hz(n.midi), filter: 'lowpass', cutoff: 420, volume: 0.42 }); voice(n, { type: 'sine', freq: hz(n.midi), volume: 0.42 }); },
    kick: (n) => voice(n, { type: 'sine', freq: 150, volume: 0.9 }).frequency.exponentialRampToValueAtTime(45, n.at + 0.11),
    clap: (n) => voice(n, { type: 'noise', filter: 'bandpass', cutoff: 1700, volume: 0.5 }),
    hat: (n) => voice(n, { type: 'noise', filter: 'highpass', cutoff: 8000, volume: 0.16, pan: 0.15 }),
    rise: (n) => voice(n, { type: 'noise', filter: 'bandpass', cutoff: 3200, volume: 0.09, attack: 0.35 }),
  };
  score(film, tune).forEach(n => play[n.kind](n));
  return ctx.startRendering();
}
