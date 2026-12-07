<p align="center">
  <img src="extension/icons/128.png" width="96" height="96" alt="Narrate icon">
</p>

<h1 align="center">Narrate</h1>

<p align="center">
  Read articles, blog posts, Notion pages and Google Docs aloud, with a natural voice that runs entirely in your browser.
</p>

<p align="center">
  <a href="https://github.com/OmarFaruk-0x01/narrate/releases/latest"><strong>Download the latest release</strong></a>
</p>

![Narrate reading an article, with the current sentence shaded and the spoken word highlighted](docs/screenshot-article.png)

Narrate uses the [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) text-to-speech model. The model runs on your own machine (WebGPU, with a WebAssembly fallback), so nothing you read is sent to a server and there is no account or API key.

## Features

- **Reads the article, not the page.** Navigation, sidebars, comments, footers and ads are left out.
- **Follow along.** The word being spoken is highlighted, its sentence is shaded, and the page scrolls with the voice.
- **Skips code and links.** Code blocks and code snippets are not spelled out, and web addresses and link lists are skipped.
- **Works in Notion and Google Docs**, as well as on ordinary websites.
- **27 voices**, American and British, at speeds from 0.8× to 2×. Your choice is remembered.
- **Works offline** after the first run.

![Narrate skipping a code block and carrying on with the next paragraph](docs/screenshot-code.png)

## Install

1. Download `narrate-extension.zip` from the [latest release](https://github.com/OmarFaruk-0x01/narrate/releases/latest) and unzip it.
2. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose the unzipped folder.
5. Pin **Narrate** to the toolbar.

Needs Chrome, Edge, Brave or another Chromium browser, version 116 or newer.

## Use

- Click the toolbar icon (or press `Alt+Shift+R`) on an article. Click again to close.
- The first run downloads the voice model once (about 330 MB with WebGPU, about 160 MB without).
- `Alt+Shift+P` pauses and resumes.
- Select some text before starting, or right-click a selection and choose **Read aloud from here**, to start there.
- Hold `Alt` and click a word to jump to its sentence.
- The player bar at the bottom has previous and next paragraph, play and pause, time left, speed and voice.

In Google Docs the whole document is read from the start, without on-page highlighting, because Docs draws its text on a canvas.

## Develop

    npm install
    npm run build      # bundles src/tts-worker.js and copies the ONNX runtime into extension/
    npm test           # end-to-end run in Chrome for Testing
    npm run package    # builds narrate-extension.zip

After `npm run build`, load the `extension` folder with **Load unpacked**.
