let creating = null;

async function ensureOffscreen() {
  if (await chrome.offscreen.hasDocument()) return;
  creating ??= chrome.offscreen
    .createDocument({
      url: 'offscreen.html',
      reasons: ['AUDIO_PLAYBACK', 'WORKERS'],
      justification: 'Runs the speech model in a worker and plays the audio for the page being read.',
    })
    .finally(() => (creating = null));
  await creating;
}

async function toOffscreen(message) {
  if (!(await chrome.offscreen.hasDocument())) return null;
  return chrome.runtime.sendMessage({ ...message, target: 'offscreen' }).catch(() => null);
}

async function toggle(tab) {
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'toggle' });
  } catch {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
      await chrome.tabs.sendMessage(tab.id, { type: 'toggle' });
    } catch {
      chrome.action.setBadgeText({ tabId: tab.id, text: '!' });
      chrome.action.setTitle({ tabId: tab.id, title: 'Narrate cannot run on this page' });
    }
  }
}

self.toggle = toggle;

chrome.action.onClicked.addListener(toggle);

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'read-from-here',
      title: 'Read aloud from here',
      contexts: ['selection'],
    });
  });
});

chrome.contextMenus.onClicked.addListener((_info, tab) => toggle(tab));

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'toggle-pause') return;
  const reading = await toOffscreen({ type: 'whoami' });
  const tabId = reading?.tabId ?? tab?.id;
  if (tabId) chrome.tabs.sendMessage(tabId, { type: 'toggle-pause' }).catch(() => {});
});

chrome.tabs.onRemoved.addListener((tabId) => toOffscreen({ type: 'stop', tabId }));

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message.target !== 'bg') return;

  if (message.type === 'event') {
    chrome.tabs.sendMessage(message.tabId, { type: 'event', ...message.event }).catch(() => {});
    return;
  }

  if (!sender.tab?.id) {
    respond({ ok: false });
    return;
  }
  const forward = { ...message, tabId: sender.tab.id };
  const sent = message.type === 'start' ? ensureOffscreen().then(() => toOffscreen(forward)) : toOffscreen(forward);
  sent.then((reply) => respond(reply ?? { ok: false }), () => respond({ ok: false }));
  return true;
});
