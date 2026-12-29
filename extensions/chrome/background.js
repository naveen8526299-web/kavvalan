/* KAAVAL Quick Shield MV3 Background Service Worker
 * - Uses least-privilege permissions only (contextMenus, activeTab, storage).
 * - Never collects browsing history or injects scripts into all sites.
 * - Stores the latest explicitly selected item only in chrome.storage.session
 *   (cleared automatically when the browser closes).
 */

const MENU_ID = 'kaaval-check-selection';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: 'Check with KAAVAL',
    contexts: ['selection', 'link'],
  });
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== MENU_ID) return;
  const text = String(info.selectionText || '').slice(0, 4000);
  const url = String(info.linkUrl || '').slice(0, 2048);

  // Store only momentarily in session storage (never persisted to disk or sent online)
  await chrome.storage.session.set({
    kaaval_pending: {
      text,
      url,
      capturedAt: Date.now(),
    },
  });

  if (chrome.action && chrome.action.openPopup) {
    try {
      await chrome.action.openPopup();
    } catch {
      // Fallback: open KAAVAL web check page with safe encoded payload
      const qs = new URLSearchParams({ shared: '1' });
      if (url && !text) qs.set('url', url);
      else qs.set('text', text || url);
      chrome.tabs.create({ url: `http://127.0.0.1:5173/check?${qs.toString()}` });
    }
  }
});
