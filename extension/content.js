(() => {
  if (window.__kokoroReader) return;
  window.__kokoroReader = true;

  const SKIP =
    'nav,aside,footer,form,button,figure,pre,script,style,noscript,svg,iframe,select,textarea,dialog,[hidden],[aria-hidden="true"],[role="navigation"],[role="complementary"],[role="note"]';
  const SILENT = 'sup,script,style,noscript,button,svg,[aria-hidden="true"]';
  const CODE =
    'pre,div.highlight,div.codehilite,.code-block,.codeblock,.hljs,.cm-editor,.CodeMirror,.monaco-editor,.gist,.blob-code,.notion-code-block,div[class*="language-"],code[class*="language-"]';
  const INLINE_CODE = 'code,kbd,samp,tt,var';
  const TEXT_LEAVES = 'p,div:not(:has(p,div,li,ul,ol,table,h1,h2,h3,h4,h5,h6,blockquote,pre))';
  const LINK = 'a[href]:not([href^="#"])';
  const MONOSPACE = /mono|courier|consolas|menlo|monaco/i;
  const GOOGLE_DOC = /^\/document\/(?:u\/\d+\/)?d\/([\w-]+)/;
  const URL_TEXT = /^(?:[a-z][\w+.-]*:\/\/|www\.)\S+$|^[\w-]+(?:\.[\w-]+)+\/\S*$/i;
  const NESTED = 'p,h1,h2,h3,h4,h5,h6,li,blockquote,div,section,article,ul,ol,dl,table';
  const BLOCK_TAGS = new Set(['P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'BLOCKQUOTE', 'DD', 'DT']);
  const ALWAYS_NOISE = /(^|[\s_-])(comments?|disqus|sidebar|advert\w*|cookies?)([\s_-]|$)/i;
  const SMALL_NOISE =
    /(^|[\s_-])(share|sharing|social|related|promo|newsletter|subscribe|sponsor\w*|breadcrumbs?|footnotes?|toc|byline|tags|pagination)([\s_-]|$)/i;
  const UNSPOKEN = /\[(?:\d+|citation needed|edit|note \d+)\]/gi;
  const CHARS_PER_SECOND = 16;
  const SPEEDS = [0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
  const VOICES = [
    ['American', [
      ['af_heart', 'Heart'], ['af_bella', 'Bella'], ['af_nicole', 'Nicole'], ['af_sarah', 'Sarah'],
      ['af_kore', 'Kore'], ['af_aoede', 'Aoede'], ['af_nova', 'Nova'], ['af_alloy', 'Alloy'],
      ['af_sky', 'Sky'], ['af_jessica', 'Jessica'], ['af_river', 'River'], ['am_michael', 'Michael'],
      ['am_fenrir', 'Fenrir'], ['am_puck', 'Puck'], ['am_echo', 'Echo'], ['am_eric', 'Eric'],
      ['am_liam', 'Liam'], ['am_onyx', 'Onyx'], ['am_adam', 'Adam'],
    ]],
    ['British', [
      ['bf_emma', 'Emma'], ['bf_isabella', 'Isabella'], ['bf_alice', 'Alice'], ['bf_lily', 'Lily'],
      ['bm_george', 'George'], ['bm_fable', 'Fable'], ['bm_lewis', 'Lewis'], ['bm_daniel', 'Daniel'],
    ]],
  ];
  const ICONS = {
    play: 'M8 5v14l11-7z',
    pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
    prev: 'M6 6h2v12H6zm3.5 6 8.5 6V6z',
    next: 'M16 6h2v12h-2zM6 18l8.5-6L6 6z',
    close: 'M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z',
  };
  const WIDGET_CSS = `
    :host { all: initial; position: fixed; left: 50%; bottom: 20px; transform: translateX(-50%); z-index: 2147483647; color-scheme: dark; }
    .bar { position: relative; display: flex; align-items: center; gap: 4px; box-sizing: border-box; max-width: calc(100vw - 24px); padding: 8px 10px 10px; overflow: hidden; border: 1px solid rgba(255,255,255,.1); border-radius: 16px; background: #1c1c1e; box-shadow: 0 10px 30px rgba(0,0,0,.35); color: #f2f2f7; font: 13px/1.3 system-ui, -apple-system, "Segoe UI", sans-serif; }
    button, select { margin: 0; border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; }
    button { display: grid; place-items: center; flex: none; width: 32px; height: 32px; padding: 0; border-radius: 50%; }
    button:hover, select:hover { background: rgba(255,255,255,.12); }
    button:focus-visible, select:focus-visible { outline: 2px solid #ffd60a; outline-offset: 1px; }
    svg { width: 20px; height: 20px; fill: currentColor; }
    .main { position: relative; width: 38px; height: 38px; margin: 0 2px; background: #ffd60a; color: #1c1c1e; }
    .main:hover { background: #ffe14d; }
    .main::after { content: ""; position: absolute; inset: -3px; border: 2px solid transparent; border-top-color: #ffd60a; border-radius: 50%; opacity: 0; }
    [data-state="loading"] .main::after { opacity: 1; animation: spin .9s linear infinite; }
    [data-state="playing"] .play, [data-state="loading"] .play, :not([data-state="playing"]):not([data-state="loading"]) > .main .pause { display: none; }
    .status { flex: 1 1 auto; min-width: 90px; max-width: 300px; padding: 0 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-variant-numeric: tabular-nums; }
    [data-state="error"] .status { white-space: normal; color: #ff9f8a; }
    select { height: 30px; padding: 0 4px; border-radius: 8px; }
    .progress { position: absolute; left: 0; bottom: 0; height: 2px; width: 100%; background: #ffd60a; transform-origin: left; transform: scaleX(0); transition: transform .3s; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media (max-width: 480px) { .voice { display: none; } }
    @media (prefers-reduced-motion: reduce) { .main::after { animation-duration: 3s; } .progress { transition: none; } }
  `;

  let segmenter;
  try {
    segmenter = new Intl.Segmenter(document.documentElement.lang || 'en', { granularity: 'sentence' });
  } catch {
    segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
  }

  const pageSheet = new CSSStyleSheet();
  pageSheet.replaceSync(
    '::highlight(kokoro-reader) { background-color: rgba(255, 214, 10, .22); } ::highlight(kokoro-reader-word) { background-color: #ffd60a; color: #1c1c1e; }',
  );

  let blocks = [];
  let chunks = [];
  let totalChars = 0;
  let index = 0;
  let sid = 0;
  let state = 'idle';
  let voice = 'af_heart';
  let speed = 1;
  let ui = null;
  let opening = false;
  let lastUserScroll = 0;
  let words = null;

  const visible = (el) =>
    el.checkVisibility
      ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) || getComputedStyle(el).display === 'contents'
      : el.offsetParent !== null;

  function findRoot() {
    if (!document.body) return null;
    const score = new Map();
    let total = 0;
    for (const p of document.querySelectorAll(TEXT_LEAVES)) {
      const length = p.textContent.trim().length;
      if (length < 60 || p.closest(SKIP) || !visible(p)) continue;
      total += length;
      for (let a = p.parentElement; a; a = a.parentElement) score.set(a, (score.get(a) || 0) + length);
    }
    if (!total) return document.querySelector('article, main, [role="main"]') || document.body;
    let root = document.body;
    for (;;) {
      const needed = score.get(root) * 0.85;
      const child = [...root.children].find((c) => (score.get(c) || 0) >= needed);
      if (!child) return root;
      root = child;
    }
  }

  function codeLike(el) {
    if (el.closest(CODE)) return true;
    const inline = el.closest(INLINE_CODE);
    if (inline) {
      const text = inline.textContent.trim();
      if (text.length > 40 || /[\n{}()[\];=<>\\|$]/.test(text)) return true;
    }
    const style = getComputedStyle(el);
    return style.whiteSpace.startsWith('pre') && MONOSPACE.test(style.fontFamily);
  }

  function noisy(el, rootLength) {
    if (el.matches(SKIP) || codeLike(el)) return true;
    if (el.tagName === 'TABLE') return el.textContent.length < rootLength * 0.5;
    const label = `${typeof el.className === 'string' ? el.className : ''} ${el.id}`;
    if (ALWAYS_NOISE.test(label)) return true;
    return SMALL_NOISE.test(label) && el.textContent.length < rootLength * 0.3;
  }

  function readBlock(parts, minLength) {
    const nodes = [];
    let raw = '';
    let linked = 0;
    let cut = false;
    const take = (node) => {
      const parent = node.parentElement;
      if (!parent || parent.closest(SILENT)) return;
      if (codeLike(parent)) {
        cut = true;
        return;
      }
      const link = parent.closest(LINK);
      if (link) {
        if (URL_TEXT.test(link.textContent.trim())) {
          cut = true;
          return;
        }
        linked += node.data.replace(/\s/g, '').length;
      }
      nodes.push({ node, start: raw.length, end: raw.length + node.data.length });
      raw += node.data;
    };
    for (const part of parts) {
      if (part.nodeType === Node.TEXT_NODE) {
        take(part);
        continue;
      }
      const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) take(node);
    }
    if (raw.trim().length < minLength || !/[\p{L}\p{N}]/u.test(raw)) return null;
    const tag = parts[0].tagName || '';
    const kind = /^H[1-6]$/.test(tag) ? 'heading' : tag === 'LI' ? 'item' : 'text';
    if (kind !== 'heading' && (linked >= raw.replace(/\s/g, '').length * 0.8 || (cut && raw.trim().length < 25))) return null;
    return { kind, nodes, raw: raw.replace(/\s/g, ' ').replace(UNSPOKEN, (match) => ' '.repeat(match.length)) };
  }

  function collectBlocks() {
    const root = findRoot();
    if (!root) return [];
    const rootLength = root.textContent.length;
    const found = [];
    const push = (parts, minLength) => {
      const block = readBlock(parts, minLength);
      if (block) found.push(block);
    };
    (function walk(parent) {
      let run = [];
      let breaks = 0;
      const flush = () => {
        if (run.length) push(run, 25);
        run = [];
        breaks = 0;
      };
      for (const node of parent.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          if (node.data.trim()) breaks = 0;
          run.push(node);
          continue;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.tagName === 'BR') {
          if (++breaks >= 2) flush();
          continue;
        }
        if (noisy(node, rootLength) || !visible(node)) continue;
        if (node.childElementCount > 0 && node.querySelector(NESTED)) {
          flush();
          walk(node);
        } else if (BLOCK_TAGS.has(node.tagName)) {
          flush();
          push([node], 1);
        } else if (getComputedStyle(node).display.startsWith('inline')) {
          breaks = 0;
          run.push(node);
        } else {
          flush();
          push([node], 25);
        }
      }
      flush();
    })(root);
    const title = [...document.querySelectorAll('h1')].find(visible);
    if (title && !root.contains(title) && title.compareDocumentPosition(root) & Node.DOCUMENT_POSITION_FOLLOWING) {
      const block = readBlock([title], 1);
      if (block) found.unshift(block);
    }
    return found;
  }

  async function googleDocBlocks(id) {
    const response = await fetch(`/document/d/${id}/mobilebasic`, { credentials: 'include' }).catch(() => null);
    if (!response?.ok) return [];
    const parsed = new DOMParser().parseFromString(await response.text(), 'text/html');
    parsed.querySelectorAll('script,style').forEach((el) => el.remove());
    const holder = document.createElement('div');
    holder.append(...parsed.body.childNodes);
    const found = [];
    for (const el of holder.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li')) {
      if (el.parentElement.closest('p,h1,h2,h3,h4,h5,h6,li')) continue;
      const block = readBlock([el], 1);
      if (block) found.push(block);
    }
    return found;
  }

  function speakWord(word) {
    return word
      .replace(/^(?:[a-z][\w+.-]*:\/\/|www\.)\S*?([.,;:!?)]*)$/i, '$1')
      .replace(/^e\.g\.,?$/i, 'for example,')
      .replace(/^i\.e\.,?$/i, 'that is,')
      .replace(/^vs\.?$/i, 'versus')
      .replace(/(\d)[–—](\d)/g, '$1 to $2')
      .replace(/[–—]/g, ', ')
      .replace(/^&$/, 'and')
      .replace(/[*_#`]+/g, '')
      .trim();
  }

  function compose(block, start, end) {
    const spoken = [];
    const words = [];
    for (const match of block.raw.slice(start, end).matchAll(/\S+/g)) {
      let n = 0;
      for (const piece of speakWord(match[0]).split(' ')) {
        if (/[\p{L}\p{N}]/u.test(piece)) {
          spoken.push(piece);
          n++;
        } else if (/^[,.;:!?…]+$/.test(piece) && spoken.length && !/[,.;:!?…]$/.test(spoken.at(-1))) {
          spoken[spoken.length - 1] += piece;
        }
      }
      words.push({ start: start + match.index, end: start + match.index + match[0].length, n });
    }
    return { text: spoken.join(' '), words };
  }

  function chunkBlock(block, blockIndex) {
    const made = [];
    let start = -1;
    let end = 0;
    const flush = () => {
      if (start < 0) return;
      const { text, words } = compose(block, start, end);
      if (text) made.push({ block: blockIndex, start, end, text, words, gap: 0.2 });
      start = -1;
    };
    const add = (from, to) => {
      if (start >= 0 && to - start > 320) flush();
      if (start < 0) start = from;
      end = to;
      if (end - start >= 140) flush();
    };
    for (const sentence of segmenter.segment(block.raw)) {
      let from = sentence.index;
      const to = from + sentence.segment.length;
      while (to - from > 480) {
        const space = block.raw.lastIndexOf(' ', from + 480);
        const cut = space > from ? space : from + 480;
        add(from, cut);
        flush();
        from = cut;
      }
      add(from, to);
    }
    flush();
    const last = made.at(-1);
    if (last) {
      if (!/[.!?:;…"')\]]$/.test(last.text)) last.text += '.';
      last.gap = block.kind === 'heading' ? 0.7 : block.kind === 'item' ? 0.4 : 0.55;
    }
    return made;
  }

  function locate(block, offset, atEnd) {
    const hit = block.nodes.find((n) => (atEnd ? offset > n.start && offset <= n.end : offset >= n.start && offset < n.end));
    const entry = hit || block.nodes.at(-1);
    return [entry.node, Math.min(Math.max(offset - entry.start, 0), entry.node.data.length)];
  }

  function rangeOf(chunk) {
    return rangeFor(chunk.block, chunk.start, chunk.end);
  }

  function rangeFor(blockIndex, start, end) {
    const block = blocks[blockIndex];
    while (start < end && block.raw[start] === ' ') start++;
    while (end > start && block.raw[end - 1] === ' ') end--;
    try {
      const range = new Range();
      range.setStart(...locate(block, start, false));
      range.setEnd(...locate(block, end, true));
      return range;
    } catch {
      return null;
    }
  }

  function highlight() {
    const range = chunks[index] && rangeOf(chunks[index]);
    if (!range || !range.startContainer.isConnected) {
      CSS.highlights.delete('kokoro-reader');
      return;
    }
    CSS.highlights.set('kokoro-reader', new Highlight(range));
    if (Date.now() - lastUserScroll < 3000) return;
    const box = range.getBoundingClientRect();
    if (box.top < 80 || box.bottom > innerHeight - 140) {
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      range.startContainer.parentElement.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    }
  }

  function trackWords(event) {
    stopWords();
    if (!event.times) return;
    const chunk = chunks[event.index];
    const list = [];
    let spoken = 0;
    for (const word of chunk.words) {
      if (word.n) list.push({ at: event.times[spoken] * 1000, start: word.start, end: word.end });
      spoken += word.n;
    }
    words = { list, block: chunk.block, base: performance.now() + event.delay * 1000, timer: 0, pausedAt: 0 };
    tickWords();
  }

  function tickWords() {
    if (!words) return;
    const now = performance.now() - words.base;
    let current = -1;
    while (current + 1 < words.list.length && words.list[current + 1].at <= now) current++;
    if (current >= 0) {
      const range = rangeFor(words.block, words.list[current].start, words.list[current].end);
      if (range) {
        const mark = new Highlight(range);
        mark.priority = 1;
        CSS.highlights.set('kokoro-reader-word', mark);
      }
    }
    const next = words.list[current + 1];
    if (next) words.timer = setTimeout(tickWords, Math.max(8, next.at - now));
  }

  function stopWords() {
    if (words) clearTimeout(words.timer);
    words = null;
    CSS.highlights.delete('kokoro-reader-word');
  }

  function pauseWords() {
    if (!words) return;
    clearTimeout(words.timer);
    words.pausedAt = performance.now();
  }

  function resumeWords() {
    if (!words?.pausedAt) return;
    words.base += performance.now() - words.pausedAt;
    words.pausedAt = 0;
    tickWords();
  }

  function make(tag, props, ...children) {
    const el = Object.assign(document.createElement(tag), props);
    el.append(...children);
    return el;
  }

  function icon(name) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', name);
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.append(path);
    return svg;
  }

  function buildWidget() {
    const host = make('div', { id: 'kokoro-reader-widget' });
    const shadow = host.attachShadow({ mode: 'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(WIDGET_CSS);
    shadow.adoptedStyleSheets = [sheet];

    const button = (label, onclick, ...icons) => make('button', { type: 'button', title: label, ariaLabel: label, onclick }, ...icons);
    const main = button('Play or pause', toggleMain, icon('play'), icon('pause'));
    main.className = 'main';
    const status = make('div', { className: 'status' });
    const speedSelect = make(
      'select',
      { title: 'Speed', ariaLabel: 'Speed', onchange: () => changeSetting('speed', Number(speedSelect.value)) },
      ...SPEEDS.map((value) => make('option', { value, textContent: `${value}×` })),
    );
    const voiceSelect = make(
      'select',
      { className: 'voice', title: 'Voice', ariaLabel: 'Voice', onchange: () => changeSetting('voice', voiceSelect.value) },
      ...VOICES.map(([label, list]) =>
        make('optgroup', { label }, ...list.map(([value, name]) => make('option', { value, textContent: name }))),
      ),
    );
    speedSelect.value = speed;
    voiceSelect.value = voice;
    const progress = make('div', { className: 'progress' });
    const bar = make(
      'div',
      { className: 'bar' },
      button('Previous paragraph', () => step(-1), icon('prev')),
      main,
      button('Next paragraph', () => step(1), icon('next')),
      status,
      speedSelect,
      voiceSelect,
      button('Close reader', close, icon('close')),
      progress,
    );
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Narrate');
    shadow.append(bar);
    document.documentElement.append(host);
    return { host, bar, status, progress };
  }

  function remaining() {
    let chars = 0;
    for (let i = index; i < chunks.length; i++) chars += chunks[i].text.length;
    const minutes = Math.round(chars / (CHARS_PER_SECOND * speed) / 60);
    return { chars, label: minutes < 1 ? 'under a minute left' : `${minutes} min left` };
  }

  function render(message) {
    if (!ui) return;
    ui.bar.dataset.state = state;
    const left = remaining();
    ui.progress.style.transform = `scaleX(${totalChars ? 1 - left.chars / totalChars : 0})`;
    if (message) ui.status.textContent = message;
    else if (state === 'playing') ui.status.textContent = `Reading · ${left.label}`;
    else if (state === 'paused') ui.status.textContent = `Paused · ${left.label}`;
    else if (state === 'loading') ui.status.textContent = 'Preparing voice…';
    else ui.status.textContent = `Ready · ${left.label}`;
  }

  function setState(next, message) {
    state = next;
    render(message);
  }

  const send = (message) => chrome.runtime.sendMessage({ target: 'bg', ...message }).catch(() => null);

  async function play(from) {
    index = Math.min(Math.max(from, 0), chunks.length - 1);
    sid++;
    stopWords();
    setState('loading');
    highlight();
    const reply = await send({
      type: 'start',
      sid,
      index,
      voice,
      speed,
      chunks: chunks.map(({ text, gap }) => ({ text, gap })),
    });
    if (!reply?.ok) setState('error', 'Narrate was reloaded. Refresh this page and try again.');
  }

  async function toggleMain() {
    if (state === 'playing' || state === 'loading') {
      pauseWords();
      await send({ type: 'pause', sid });
      setState('paused');
    } else if (state === 'paused') {
      const reply = await send({ type: 'resume', sid });
      if (!reply?.ok) return play(index);
      resumeWords();
      setState('playing');
    } else if (chunks.length) {
      play(index);
    }
  }

  function step(direction) {
    if (!chunks.length) return;
    const current = chunks[index].block;
    let target = chunks.findIndex((c) => c.block === current);
    if (direction > 0) {
      target = chunks.findIndex((c) => c.block > current);
      if (target < 0) return;
    } else if (target === index && target > 0) {
      const previous = chunks[target - 1].block;
      target = chunks.findIndex((c) => c.block === previous);
    }
    jump(target);
  }

  function jump(target) {
    if (state === 'playing' || state === 'loading') {
      play(target);
      return;
    }
    send({ type: 'stop' });
    stopWords();
    index = target;
    highlight();
    setState('idle');
  }

  function changeSetting(key, value) {
    if (key === 'speed') speed = value;
    else voice = value;
    chrome.storage.local.set({ [key]: value });
    if (state === 'playing' || state === 'loading') play(index);
    else if (state === 'paused') {
      send({ type: 'stop' });
      stopWords();
      setState('idle');
    } else render();
  }

  function indexFromSelection() {
    const selection = getSelection();
    if (!selection || !selection.rangeCount || selection.isCollapsed || !selection.toString().trim()) return 0;
    const selected = selection.getRangeAt(0);
    const found = chunks.findIndex((chunk) => {
      const range = rangeOf(chunk);
      try {
        return range && range.compareBoundaryPoints(Range.START_TO_END, selected) > 0;
      } catch {
        return false;
      }
    });
    return Math.max(found, 0);
  }

  function onAltClick(event) {
    if (!event.altKey || !ui || ui.host.contains(event.target)) return;
    const caret = document.caretRangeFromPoint(event.clientX, event.clientY);
    if (!caret) return;
    let target = -1;
    blocks.some((block, blockIndex) => {
      const entry = block.nodes.find((n) => n.node === caret.startContainer);
      if (!entry) return false;
      const offset = entry.start + caret.startOffset;
      target = chunks.findIndex((chunk) => chunk.block === blockIndex && offset < chunk.end);
      if (target < 0) target = chunks.findIndex((chunk) => chunk.block === blockIndex);
      return true;
    });
    if (target < 0) return;
    event.preventDefault();
    event.stopPropagation();
    play(target);
  }

  const onUserScroll = () => (lastUserScroll = Date.now());

  async function open() {
    if (opening || ui) return;
    opening = true;
    try {
      const saved = await chrome.storage.local.get({ voice: 'af_heart', speed: 1 });
      if (!opening) return;
      voice = saved.voice;
      speed = saved.speed;
      const googleDoc = location.hostname === 'docs.google.com' && location.pathname.match(GOOGLE_DOC);
      blocks = googleDoc ? await googleDocBlocks(googleDoc[1]) : collectBlocks();
      if (!opening) return;
      chunks = blocks.flatMap(chunkBlock);
      totalChars = chunks.reduce((sum, chunk) => sum + chunk.text.length, 0);
      index = 0;
      ui = buildWidget();
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, pageSheet];
      document.addEventListener('click', onAltClick, true);
      for (const type of ['wheel', 'touchmove', 'keydown']) addEventListener(type, onUserScroll, { passive: true });
      if (!chunks.length) {
        setState('error', 'No readable article text found on this page.');
        return;
      }
      play(indexFromSelection());
    } finally {
      opening = false;
    }
  }

  function close() {
    opening = false;
    send({ type: 'stop' });
    sid++;
    state = 'idle';
    ui?.host.remove();
    ui = null;
    stopWords();
    CSS.highlights.delete('kokoro-reader');
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== pageSheet);
    document.removeEventListener('click', onAltClick, true);
    for (const type of ['wheel', 'touchmove', 'keydown']) removeEventListener(type, onUserScroll);
  }

  function onEvent(event) {
    if (!ui || event.sid !== sid) return;
    if (event.name === 'chunk') {
      index = event.index;
      setState('playing');
      highlight();
      trackWords(event);
    } else if (event.name === 'buffering') {
      if (state === 'playing') setState('loading');
    } else if (event.name === 'progress') {
      if (state === 'loading') render(`Downloading voice model ${event.percent}% (first time only)`);
    } else if (event.name === 'ended') {
      index = 0;
      stopWords();
      CSS.highlights.delete('kokoro-reader');
      setState('idle', 'Finished');
    } else if (event.name === 'stopped') {
      stopWords();
      setState('idle');
    } else if (event.name === 'error') {
      stopWords();
      const offline = /fetch|network|load/i.test(event.message);
      setState('error', offline ? 'Could not download the voice model. Check your connection, then press play.' : `Voice engine error: ${event.message}`);
    }
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'toggle') ui || opening ? close() : open();
    else if (message.type === 'toggle-pause') ui ? toggleMain() : open();
    else if (message.type === 'event') onEvent(message);
  });

  addEventListener('pagehide', () => {
    if (ui) send({ type: 'stop' });
  });
})();
