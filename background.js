// ESB Shortcut Manager - Background Service Worker

chrome.runtime.onInstalled.addListener(async () => {
  console.log('[ESB Shortcut Manager] Extension installed/updated.');

  // Initialize storage defaults if empty
  chrome.storage.local.get(['esb_shortcuts', 'esb_preferences', 'esb_activity_logs'], (data) => {
    const updates = {};
    if (!Array.isArray(data.esb_shortcuts)) {
      updates.esb_shortcuts = [];
    }
    if (!data.esb_preferences || typeof data.esb_preferences !== 'object') {
      updates.esb_preferences = {
        theme: 'dark',
        selectOnFocusDefault: true,
        highlightFocusedElement: true,
        toastNotifications: true
      };
    }
    if (!Array.isArray(data.esb_activity_logs)) {
      updates.esb_activity_logs = [];
    }
    if (Object.keys(updates).length > 0) {
      chrome.storage.local.set(updates);
    }
  });

  // Enable side panel on action button click
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
  }
});

// Listener for runtime messages if needed across contexts
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'GET_ACTIVE_TAB') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      sendResponse({ tab: tabs && tabs[0] ? tabs[0] : null });
    });
    return true; // Keep channel open for async response
  }
});

