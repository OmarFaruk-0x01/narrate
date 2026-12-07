import { createServer } from 'node:http';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';

const CHROME =
  process.env.CHROME ||
  `${homedir()}/.cache/puppeteer/chrome/mac_arm-148.0.7778.97/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const SECONDS = Number(process.env.SECONDS || 45);

const PAGE = `<!doctype html><html lang="en"><head><title>Test article</title></head><body>
<nav><a href="#">Home</a> <a href="#">Blog</a> <p>Navigation paragraph that is long enough to be counted if navigation were not skipped by the reader.</p></nav>
<header><h1>Why slow reading still matters</h1></header>
<div class="layout"><main><div class="post-body">
<p>Dr. Ada Moreno spent
   eleven years studying how people read on screens, and her conclusion surprised even her own team.<sup>[1]</sup> Most of us skim. We
   rarely finish what we start.</p>
<h2>What the numbers say</h2>
<p>In a study of 2,400 readers — the largest of its kind — only 16% reached the final paragraph of a long article. The rest left within 90 seconds, e.g. after the first heading. See https://www.example.org/study/full-report for details.</p>
<ul><li>Shorter sentences help</li><li>Listening keeps attention for longer than scanning does</li></ul>
<blockquote><p>"Reading aloud is the oldest interface we have," Moreno said. "It still works."</p></blockquote>
<pre>const skipped = true;</pre>
<p>That is why listening tools matter. They turn a wall of text into something you can follow while cooking, walking or resting your eyes, and they do it without asking you to change how the article was written.</p>
</div></main>
<aside class="sidebar"><p>Sidebar promotion text that goes on for a while to make sure it would be picked up by a naive extractor.</p></aside></div>
<section id="comments"><p>First comment that is quite long and rambling, written by someone who did not read the article at all but has opinions.</p>
<p>Second comment that is also long and should never be read aloud by the extension under any circumstances whatsoever.</p></section>
<footer><p>Copyright notice and other footer text that nobody wants to hear read aloud by a text to speech engine.</p></footer>
</body></html>`;

const server = createServer((_req, res) => res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(PAGE));
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const url = process.env.URL || `http://127.0.0.1:${server.address().port}/`;

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: process.env.HEADFUL ? false : true,
  enableExtensions: [resolve('extension')],
  pipe: true,
  args: ['--enable-unsafe-extension-debugging', '--enable-unsafe-webgpu', '--autoplay-policy=no-user-gesture-required'],
});

const began = Date.now();
const stamp = () => `${((Date.now() - began) / 1000).toFixed(1).padStart(5)}s`;
const log = (...parts) => console.log(stamp(), ...parts);

try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => log('PAGE ERROR', error.message));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  const [extension] = (await browser.extensions()).values();
  await page.bringToFront();
  const swTarget = await browser.waitForTarget((t) => t.type() === 'service_worker');
  const sw = await swTarget.worker();
  sw.on('console', (m) => log('SW', m.type(), m.text().slice(0, 300)));
  await new Promise((r) => setTimeout(r, 1000));
  await page.triggerExtensionAction(extension);
  log('action triggered');

  const snapshot = () =>
    page.evaluate(() => {
      const host = document.querySelector('#kokoro-reader-widget');
      const bar = host?.shadowRoot.querySelector('.bar');
      const mark = CSS.highlights.get('kokoro-reader');
      const word = CSS.highlights.get('kokoro-reader-word');
      window.__words ??= [];
      const text = word ? [...word][0].toString() : '';
      if (text && window.__words.at(-1)?.text !== text) window.__words.push({ text, at: Math.round(performance.now()) });
      return {
        state: bar?.dataset.state ?? 'closed',
        status: bar?.querySelector('.status').textContent ?? '',
        reading: mark ? [...mark][0].toString() : '',
      };
    });
  const click = (label) =>
    page.evaluate((l) => document.querySelector('#kokoro-reader-widget').shadowRoot.querySelector(`[aria-label="${l}"]`).click(), label);

  let last = '';
  let offscreen = null;
  const spoken = [];
  const watch = async (ms) => {
    const until = Date.now() + ms;
    while (Date.now() < until) {
      const now = await snapshot();
      const line = JSON.stringify(now);
      if (line !== last) {
        last = line;
        log(now.state.padEnd(8), now.status, now.reading ? `| ${now.reading}` : '');
        if (now.reading && spoken.at(-1) !== now.reading) spoken.push(now.reading);
      }
      if (!offscreen) {
        const target = browser.targets().find((t) => t.url().endsWith('offscreen.html'));
        if (target) {
          offscreen = await target.asPage();
          offscreen.on('console', (m) => log('OFFSCREEN', m.type(), m.text().slice(0, 300)));
          offscreen.on('pageerror', (error) => log('OFFSCREEN ERROR', error.message));
        }
      }
      if (now.state === 'idle' && now.status === 'Finished') return true;
      await new Promise((r) => setTimeout(r, 60));
    }
    return false;
  };

  if (!process.env.URL) {
    await watch(20000);
    await page.evaluate(() => {
      const select = document.querySelector('#kokoro-reader-widget').shadowRoot.querySelector('.voice');
      select.value = 'bf_emma';
      select.dispatchEvent(new Event('change'));
    });
    log('voice changed to bf_emma');
    await watch(5000);
    await page.keyboard.down('Alt');
    await page.click('.post-body > p:last-of-type');
    await page.keyboard.up('Alt');
    log('alt-clicked last paragraph');
  }
  await watch(SECONDS * 1000);
  if (offscreen) {
    log('engine', await offscreen.evaluate(() => ({ device: self.device, isolated: crossOriginIsolated, audio: ctx.state, clock: ctx.currentTime })));
  }

  if ((await snapshot()).state === 'closed') throw new Error('reader never opened');
  await click('Play or pause');
  await watch(1500);
  const frozen = offscreen && (await offscreen.evaluate(() => ctx.state));
  log('after pause: audio', frozen);
  await click('Play or pause');
  await watch(2000);
  await click('Next paragraph');
  await watch(6000);
  await click('Close reader');
  await watch(800);
  const heard = await page.evaluate(() => window.__words);
  log('highlighted words:', heard.length);
  console.log('   ', heard.map((w) => `${w.text}@${(w.at / 1000).toFixed(1)}`).join(' ').slice(0, 1800));
  log('spoken chunks:', spoken.length);
  for (const text of spoken) console.log('   •', text);
} finally {
  await browser.close();
  server.close();
}
