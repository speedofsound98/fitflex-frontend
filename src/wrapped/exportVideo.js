// exportVideo.js — a film → an .mp4 (H.264, 1080×1920, 30 fps), made on the member's own device: nothing is
// uploaded. Loaded only when someone makes a video. `tune` (from the sport's file) adds music; null leaves it silent.
// A browser that can't write AAC sound still makes the video: the answer says `silent`.
import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeAudio, canEncodeVideo } from 'mediabunny';
import { FPS, H, W } from './engine';
import { RATE, renderMusic } from './music';

const BITRATE = 8e6;
const SOUND = { codec: 'aac', bitrate: 160e3 };

export const canExport = () => canEncodeVideo('avc', { width: W, height: H, bitrate: BITRATE }).catch(() => false);

export async function exportVideo(film, { tune, onProgress, signal }) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate: BITRATE, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS });
  let music = null;
  if (tune && await canEncodeAudio(SOUND.codec, { numberOfChannels: 2, sampleRate: RATE, bitrate: SOUND.bitrate }).catch(() => false)) {
    music = { buffer: await renderMusic(film, tune), source: new AudioBufferSource(SOUND) };
    output.addAudioTrack(music.source);
  }
  try {
    await output.start();
    // Alongside the pictures, not before them: the file is written in order of time.
    const sound = music?.source.add(music.buffer).then(() => music.source.close());
    sound?.catch(() => {});       // a failure is thrown at the await below
    const frames = Math.round(film.duration * FPS);
    let rested = performance.now();
    for (let i = 0; i < frames; i++) {
      if (signal.aborted) throw new DOMException('Stopped', 'AbortError');
      film.draw(ctx, i / FPS);
      await source.add(i / FPS, 1 / FPS);
      // A short rest now and then keeps the page alive (progress, the stop button). Not requestAnimationFrame:
      // that pauses when the tab is hidden.
      if (performance.now() - rested > 60) {
        onProgress(i / frames);
        await new Promise(r => setTimeout(r));
        rested = performance.now();
      }
    }
    source.close();
    await sound;
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  }
  return { blob: new Blob([output.target.buffer], { type: 'video/mp4' }), silent: !!tune && !music };
}
