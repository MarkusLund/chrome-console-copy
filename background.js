// Store console logs per tab
const tabLogs = new Map();

const MAX_ENTRIES = 5000;

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.type !== 'console-entry') return;
  if (!sender.tab?.id) return;

  const tabId = sender.tab.id;
  if (!tabLogs.has(tabId)) {
    tabLogs.set(tabId, []);
  }

  const logs = tabLogs.get(tabId);
  logs.push({
    level: message.level,
    text: message.text,
    timestamp: message.timestamp,
  });

  // Cap stored entries
  if (logs.length > MAX_ENTRIES) {
    logs.splice(0, logs.length - MAX_ENTRIES);
  }
});

// Clean up when a tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  tabLogs.delete(tabId);
});

// Clear logs when a tab navigates to a new page
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'loading') {
    tabLogs.delete(tabId);
  }
});

// Respond to popup requests
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'get-logs') {
    const logs = tabLogs.get(message.tabId) || [];
    sendResponse({ logs });
    return true;
  }
  if (message.type === 'clear-logs') {
    tabLogs.delete(message.tabId);
    sendResponse({ ok: true });
    return true;
  }
});
