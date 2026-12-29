const inputEl = document.getElementById('input');
const checkBtn = document.getElementById('checkBtn');
const clearBtn = document.getElementById('clearBtn');
const resultEl = document.getElementById('result');
const scoreText = document.getElementById('scoreText');
const tierBadge = document.getElementById('tierBadge');
const actionText = document.getElementById('actionText');
const consistencyText = document.getElementById('consistencyText');
const chipsEl = document.getElementById('chips');
const taText = document.getElementById('taText');
const openFullBtn = document.getElementById('openFullBtn');

const KAAVAL_WEB_BASE = 'http://127.0.0.1:5173';

function renderResult(raw) {
  if (!raw || raw.trim().length < 3) {
    resultEl.hidden = true;
    return;
  }
  const r = kaavalAnalyzeLocal(raw);
  scoreText.textContent = `${r.score} / 100`;
  tierBadge.textContent = r.tier === 'HIGH' ? 'HIGH RISK' : r.tier;
  tierBadge.className = `tier-${r.tier}`;
  actionText.textContent = r.action;
  consistencyText.textContent = r.consistency;
  chipsEl.innerHTML = '';
  for (const f of r.findings) {
    const span = document.createElement('span');
    span.className = 'chip';
    span.textContent = `${f.label} (+${f.weight})`;
    chipsEl.appendChild(span);
  }
  taText.textContent = r.ta;
  resultEl.hidden = false;
}

checkBtn.addEventListener('click', () => renderResult(inputEl.value));
clearBtn.addEventListener('click', async () => {
  inputEl.value = '';
  resultEl.hidden = true;
  if (chrome?.storage?.session) {
    await chrome.storage.session.remove('kaaval_pending');
  }
});

openFullBtn.addEventListener('click', () => {
  const val = inputEl.value.trim();
  const qs = new URLSearchParams({ shared: '1' });
  if (/^https?:\/\//i.test(val)) qs.set('url', val);
  else if (val.toLowerCase().startsWith('upi://')) qs.set('vpa', val);
  else qs.set('text', val);
  chrome.tabs.create({ url: `${KAAVAL_WEB_BASE}/check?${qs.toString()}` });
});

// Load latest explicitly shared selection from context menu if present
if (chrome?.storage?.session) {
  chrome.storage.session.get('kaaval_pending', (res) => {
    const pending = res?.kaaval_pending;
    if (pending && (pending.text || pending.url)) {
      const combined = [pending.text, pending.url].filter(Boolean).join('\n');
      inputEl.value = combined;
      renderResult(combined);
    }
  });
}
