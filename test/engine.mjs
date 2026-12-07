import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import puppeteer from 'puppeteer-core';

const CHROME =
  process.env.CHROME ||
  `${homedir()}/.cache/puppeteer/chrome/mac_arm-148.0.7778.97/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const OUT = process.argv[2];
const TEXTS = [
  'The quick brown fox jumps over the lazy dog.',
  'In a study of 2,400 readers, the largest of its kind, only 16% reached the end of the article. "It still works," Dr. Moreno said of the U.S. trial.',
  'Reading long articles aloud works best when each chunk is a complete sentence, because the model shapes its intonation around the punctuation it sees, and that is what makes it sound human rather than robotic.',
];

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  pipe: true,
  enableExtensions: [resolve('extension')],
  args: ['--enable-unsafe-extension-debugging', '--enable-unsafe-webgpu'],
});

try {
  await browser.waitForTarget((t) => t.type() === 'service_worker');
  const [extension] = (await browser.extensions()).values();
  const page = await browser.newPage();
  await page.goto(`chrome-extension://${extension.id}/offscreen.html`);
  for (const device of (process.env.DEVICES || 'webgpu,wasm').split(',')) {
    const results = await page.evaluate(
      async (device, texts) => {
        const worker = new Worker(`tts-worker.js?device=${device}`, { type: 'module' });
        const ask = (id, text) =>
          new Promise((done, fail) => {
            const listen = ({ data }) => {
              if (data.id !== id) return;
              worker.removeEventListener('message', listen);
              data.type === 'audio' ? done(data) : fail(new Error(data.message));
            };
            worker.addEventListener('message', listen);
            worker.postMessage({ id, text, voice: 'af_heart', speed: 1 });
          });
        let used = '';
        worker.addEventListener('message', ({ data }) => data.type === 'ready' && (used = data.device));
        const out = [];
        const loadStart = performance.now();
        await ask(0, 'Warm up.');
        const load = (performance.now() - loadStart) / 1000;
        for (const [i, text] of texts.entries()) {
          const t = performance.now();
          const { samples, rate, times } = await ask(i + 1, text);
          const took = (performance.now() - t) / 1000;
          let sum = 0, peak = 0, bad = 0;
          for (const v of samples) { sum += v * v; peak = Math.max(peak, Math.abs(v)); if (!Number.isFinite(v)) bad++; }
          out.push({ words: text.split(' ').map((w, k) => `${w}@${times[k]?.toFixed(2)}`).join(' '), count: [text.split(' ').length, times.length], used, load: +load.toFixed(1), chars: text.length, audio: +(samples.length / rate).toFixed(2), took: +took.toFixed(2), rms: +Math.sqrt(sum / samples.length).toFixed(3), peak: +peak.toFixed(2), bad, pcm: Array.from(new Int16Array(samples.map((v) => Math.max(-1, Math.min(1, v)) * 32767))) });
        }
        worker.terminate();
        return out;
      },
      device,
      TEXTS,
    );
    for (const [i, r] of results.entries()) {
      const { pcm, ...stats } = r;
      console.log(device, JSON.stringify(stats));
      if (OUT) {
        const data = Buffer.from(new Int16Array(pcm).buffer);
        const head = Buffer.alloc(44);
        head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16);
        head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22); head.writeUInt32LE(24000, 24); head.writeUInt32LE(48000, 28);
        head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
        await writeFile(`${OUT}/${device}-${i}.wav`, Buffer.concat([head, data]));
      }
    }
  }
} finally {
  await browser.close();
}
