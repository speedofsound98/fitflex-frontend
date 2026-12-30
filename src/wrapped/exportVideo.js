// exportVideo.js — a film → an .mp4 (H.264, 1080×1920, 30 fps), made on the member's own device: nothing is
// uploaded. Loaded only when someone makes a video. Silent on purpose: Instagram adds music under its own licence.
import { BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeVideo } from 'mediabunny';
import { FPS, H, W } from './engine';

const BITRATE = 8e6;

export const canExport = () => canEncodeVideo('avc', { width: W, height: H, bitrate: BITRATE }).catch(() => false);

export async function exportVideo(film, { onProgress, signal }) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false });
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', bitrate: BITRATE, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS });
  try {
    await output.start();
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
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  }
  return new Blob([output.target.buffer], { type: 'video/mp4' });
}
