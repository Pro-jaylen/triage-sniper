chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === "start") {
    const intervalMs = message.intervalMs;
    const state = { tabId: message.tabId, intervalMs };

    chrome.storage.local.set({ refreshState: state }, () => {
      chrome.alarms.create("refresh-tab", {
        delayInMinutes: intervalMs / 60000,
        periodInMinutes: intervalMs / 60000
      });
      sendResponse({ ok: true });
    });
    return true;
  }

  if (message.action === "stop") {
    chrome.alarms.clear("refresh-tab", () => {
      chrome.storage.local.remove("refreshState", () => {
        sendResponse({ ok: true });
      });
    });
    return true;
  }

  if (message.action === "status") {
    chrome.storage.local.get("refreshState", ({ refreshState }) => {
      chrome.alarms.get("refresh-tab", (alarm) => {
        sendResponse({
          active: Boolean(refreshState && alarm),
          intervalMs: refreshState?.intervalMs,
          nextRefreshAt: alarm?.scheduledTime
        });
      });
    });
    return true;
  }
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "refresh-tab") {
    chrome.storage.local.get("refreshState", ({ refreshState }) => {
      if (refreshState?.tabId != null) {
        chrome.tabs.reload(refreshState.tabId);
      }
    });
  }
});