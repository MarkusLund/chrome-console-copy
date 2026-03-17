const logsContainer = document.getElementById('logs');
const statusEl = document.getElementById('status');
const copyBtn = document.getElementById('copy-btn');
const copyFilteredBtn = document.getElementById('copy-filtered-btn');
const clearBtn = document.getElementById('clear-btn');
const includeInput = document.getElementById('include-filter');
const excludeInput = document.getElementById('exclude-filter');
const includeRegexToggle = document.getElementById('include-regex-toggle');
const excludeRegexToggle = document.getElementById('exclude-regex-toggle');

let allLogs = [];
let includeRegex = false;
let excludeRegex = false;

includeRegexToggle.addEventListener('click', () => {
  includeRegex = !includeRegex;
  includeRegexToggle.classList.toggle('active', includeRegex);
  renderLogs();
});

excludeRegexToggle.addEventListener('click', () => {
  excludeRegex = !excludeRegex;
  excludeRegexToggle.classList.toggle('active', excludeRegex);
  renderLogs();
});

function parsePatterns(raw, useRegex) {
  if (!raw.trim()) return [];
  if (useRegex) {
    try {
      return [new RegExp(raw.trim(), 'i')];
    } catch {
      return [];
    }
  }
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function matchesAnyPattern(text, patterns, useRegex) {
  if (patterns.length === 0) return false;
  if (useRegex) {
    return patterns.some((re) => re.test(text));
  }
  const lower = text.toLowerCase();
  return patterns.some((p) => lower.includes(p.toLowerCase()));
}

function getActiveFilters() {
  const checks = document.querySelectorAll('.filters input[type="checkbox"]');
  const active = new Set();
  checks.forEach((cb) => {
    if (cb.checked) active.add(cb.dataset.level);
  });
  return active;
}

function getFilteredLogs() {
  const active = getActiveFilters();
  const includePatterns = parsePatterns(includeInput.value, includeRegex);
  const excludePatterns = parsePatterns(excludeInput.value, excludeRegex);

  return allLogs.filter((entry) => {
    if (!active.has(entry.level)) return false;
    if (includePatterns.length > 0 && !matchesAnyPattern(entry.text, includePatterns, includeRegex)) return false;
    if (excludePatterns.length > 0 && matchesAnyPattern(entry.text, excludePatterns, excludeRegex)) return false;
    return true;
  });
}

function renderLogs() {
  const filtered = getFilteredLogs();
  logsContainer.innerHTML = '';

  if (filtered.length === 0) {
    logsContainer.innerHTML = '<div class="empty-state">No logs to display</div>';
    statusEl.textContent = allLogs.length === 0
      ? 'No logs captured'
      : `${allLogs.length} total, 0 shown (check filters)`;
    return;
  }

  const fragment = document.createDocumentFragment();
  filtered.forEach((entry) => {
    const div = document.createElement('div');
    div.className = `log-entry log-level-${entry.level}`;

    const badge = document.createElement('span');
    badge.className = 'level-badge';
    badge.textContent = entry.level;

    const text = document.createTextNode(entry.text);

    div.appendChild(badge);
    div.appendChild(text);
    fragment.appendChild(div);
  });

  logsContainer.appendChild(fragment);
  statusEl.textContent = `${filtered.length} of ${allLogs.length} entries`;

  // Scroll to bottom
  logsContainer.scrollTop = logsContainer.scrollHeight;
}

function formatForClipboard(logs) {
  return logs
    .map((entry) => {
      const prefix = entry.level === 'log' ? '' : `[${entry.level.toUpperCase()}] `;
      return `${prefix}${entry.text}`;
    })
    .join('\n');
}

async function copyToClipboard(text, btn) {
  await navigator.clipboard.writeText(text);
  const orig = btn.textContent;
  btn.textContent = 'Copied!';
  btn.classList.add('copied');
  setTimeout(() => {
    btn.textContent = orig;
    btn.classList.remove('copied');
  }, 1500);
}

copyBtn.addEventListener('click', () => {
  const text = formatForClipboard(allLogs);
  if (text) copyToClipboard(text, copyBtn);
});

copyFilteredBtn.addEventListener('click', () => {
  const text = formatForClipboard(getFilteredLogs());
  if (text) copyToClipboard(text, copyFilteredBtn);
});

clearBtn.addEventListener('click', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) {
    chrome.runtime.sendMessage({ type: 'clear-logs', tabId: tab.id });
  }
  allLogs = [];
  renderLogs();
});

// Filter checkboxes
document.querySelectorAll('.filters input[type="checkbox"]').forEach((cb) => {
  cb.addEventListener('change', renderLogs);
});

// Text filter inputs (debounced)
let filterTimeout;
function onFilterInput() {
  clearTimeout(filterTimeout);
  filterTimeout = setTimeout(renderLogs, 150);
}
includeInput.addEventListener('input', onFilterInput);
excludeInput.addEventListener('input', onFilterInput);

// Load logs for the active tab
async function loadLogs() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;

  chrome.runtime.sendMessage({ type: 'get-logs', tabId: tab.id }, (response) => {
    if (response?.logs) {
      allLogs = response.logs;
      renderLogs();
    }
  });
}

loadLogs();
