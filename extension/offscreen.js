const AHEAD = 2;
const IDLE_CLOSE_MS = 60000;
const ctx = new AudioContext();
const worker = new Worker('tts-worker.js' + location.search, { type: 'module' });
const waiting = new Map();
let session = null;
let requests = 0;
let idleTimer = 0;

worker.onmessage = ({ data }) => {
  if (data.type === 'progress') {
    if (session) emit(session, 'progress', { percent: data.percent });
    return;
  }
  if (data.type === 'ready') {
    self.device = data.device;
    return;
  }
  const request = waiting.get(data.id);
  if (!request) return;
  waiting.delete(data.id);
  if (data.type === 'audio') request.resolve(data);
  else request.reject(new Error(data.message));
};

worker.onerror = (event) => {
  for (const request of waiting.values()) request.reject(new Error(event.message || 'worker failed'));
  waiting.clear();
};

function synthesize(text, voice, speed) {
  return new Promise((resolve, reject) => {
    const id = ++requests;
    waiting.set(id, { resolve, reject });
    worker.postMessage({ id, text, voice, speed });
  });
}

function emit(s, name, extra = {}) {
  chrome.runtime
    .sendMessage({ target: 'bg', type: 'event', tabId: s.tabId, event: { sid: s.sid, name, ...extra } })
    .catch(() => {});
}

function clearClose() {
  clearTimeout(idleTimer);
  idleTimer = 0;
}

function scheduleClose() {
  clearClose();
  idleTimer = setTimeout(() => {
    if (!session) window.close();
  }, IDLE_CLOSE_MS);
}

function kill(notify) {
  const s = session;
  if (!s) return;
  session = null;
  worker.postMessage({ type: 'cancel', before: requests + 1 });
  for (const request of waiting.values()) request.reject(new Error('cancelled'));
  waiting.clear();
  for (const source of s.sources) {
    source.onended = null;
    try {
      source.stop();
    } catch {}
  }
  ctx.suspend().catch(() => {});
  scheduleClose();
  if (notify) emit(s, 'stopped');
}

async function fill(s) {
  if (s.filling) return;
  s.filling = true;
  try {
    while (s === session && s.fetched < s.chunks.length && s.fetched < s.cur + AHEAD) {
      const index = s.fetched;
      const { samples, rate, times } = await synthesize(s.chunks[index].text, s.voice, s.speed);
      if (s !== session) return;
      const buffer = ctx.createBuffer(1, samples.length, rate);
      buffer.copyToChannel(samples, 0);
      s.buffers.set(index, buffer);
      s.times.set(index, times);
      s.fetched = index + 1;
      pump(s);
    }
  } catch (error) {
    if (s !== session) return;
    kill(false);
    emit(s, 'error', { message: error.message });
  } finally {
    s.filling = false;
  }
}

function pump(s) {
  while (s.next < s.chunks.length && s.next <= s.cur + 1 && s.buffers.has(s.next)) {
    const index = s.next++;
    const buffer = s.buffers.get(index);
    s.buffers.delete(index);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    const at = Math.max(ctx.currentTime + 0.03, s.nextTime);
    source.start(at);
    s.starts.set(index, at);
    s.nextTime = at + buffer.duration + s.chunks[index].gap;
    s.sources.add(source);
    source.onended = () => {
      s.sources.delete(source);
      if (s !== session) return;
      s.cur = index + 1;
      s.starts.delete(index);
      s.times.delete(index);
      if (s.cur >= s.chunks.length) {
        session = null;
        ctx.suspend().catch(() => {});
        scheduleClose();
        emit(s, 'ended');
        return;
      }
      pump(s);
      fill(s);
    };
  }
  announce(s);
}

function announce(s) {
  const scheduled = s.cur < s.next;
  const mark = scheduled ? s.cur : -1 - s.cur;
  if (s.announced === mark) return;
  s.announced = mark;
  if (!scheduled) return emit(s, 'buffering', { index: s.cur });
  const delay = Math.max(0, s.starts.get(s.cur) - ctx.currentTime);
  emit(s, 'chunk', { index: s.cur, delay, times: s.times.get(s.cur) });
}

function start(m) {
  clearClose();
  kill(session !== null && session.tabId !== m.tabId);
  session = {
    tabId: m.tabId,
    sid: m.sid,
    chunks: m.chunks,
    voice: m.voice,
    speed: m.speed,
    cur: m.index,
    next: m.index,
    fetched: m.index,
    announced: null,
    nextTime: 0,
    buffers: new Map(),
    times: new Map(),
    starts: new Map(),
    sources: new Set(),
    filling: false,
  };
  ctx.resume();
  fill(session);
}

chrome.runtime.onMessage.addListener((m, _sender, respond) => {
  if (m.target !== 'offscreen') return;
  const mine = session !== null && session.tabId === m.tabId && session.sid === m.sid;

  if (m.type === 'start') {
    start(m);
    respond({ ok: true });
  } else if (m.type === 'pause') {
    if (mine) ctx.suspend();
    respond({ ok: mine });
  } else if (m.type === 'resume') {
    if (mine) ctx.resume();
    respond({ ok: mine });
  } else if (m.type === 'stop') {
    if (session?.tabId === m.tabId) kill(false);
    respond({ ok: true });
  } else if (m.type === 'whoami') {
    respond({ tabId: session?.tabId ?? null });
  }
});
