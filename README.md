# Narrate

A browser extension that reads articles and blog posts aloud with the Kokoro voice model. The model runs inside the browser (WebGPU, with a WebAssembly fallback), so there is nothing else to install.

## Install

1. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and choose the `extension` folder. On another computer, unzip `narrate-extension.zip` first and choose the unzipped folder.
4. Pin **Narrate** to the toolbar.

Needs Chrome, Edge, Brave or another Chromium browser, version 116 or newer.

## Use

- Click the toolbar icon (or press `Alt+Shift+R`) on an article. Click again to close.
- The first run downloads the voice model once (about 330 MB with WebGPU, about 160 MB without). After that it works offline.
- `Alt+Shift+P` pauses and resumes.
- Select some text before starting, or right-click a selection and choose **Read aloud from here**, to start there.
- The word being spoken is highlighted, with its sentence shaded behind it.
- Hold `Alt` and click a word to jump to its sentence.
- Speed and voice are in the player bar and are remembered.
- Works in Google Docs and Notion. In Google Docs the whole document is read from the start, without on-page highlighting, because Docs draws its text on a canvas.

## Develop

    npm install
    npm run build      # bundles src/tts-worker.js and copies the ONNX runtime into extension/
    npm test           # end-to-end run in Chrome for Testing
    npm run package    # builds narrate-extension.zip
