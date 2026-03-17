// This content script runs in the ISOLATED world and bridges
// messages from the page (MAIN world) to the background service worker.
window.addEventListener('message', (event) => {
  if (event.source !== window) return;
  if (event.data?.source !== 'console-copy-ext') return;

  chrome.runtime.sendMessage({
    type: 'console-entry',
    level: event.data.level,
    text: event.data.text,
    timestamp: event.data.timestamp,
  });
});
