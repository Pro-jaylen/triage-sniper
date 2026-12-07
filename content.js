// Runs inside the ServiceNow tab and owns the refresh timer.
// A page timer fires on time; chrome.alarms has a 30-second floor and can be
// delayed while the service worker sleeps.
(() => {
  if (window.__triageSniper) {
    window.__triageSniper.sync();
    return;
  }

  let timer;
  let watcher;
  let targetUrl = null;
  let paused = false;

  const onTargetPage = () => location.href.split("#")[0] === targetUrl;

  function stop() {
    clearTimeout(timer);
    clearInterval(watcher);
    targetUrl = null;
    paused = false;
  }

  async function sync() {
    stop();
    let res;
    try {
      res = await chrome.runtime.sendMessage({ action: "hello" });
    } catch {
      return;
    }
    if (!res?.intervalMs) return;

    targetUrl = res.url;
    timer = setTimeout(() => location.reload(), res.intervalMs);

    // ServiceNow can change the URL without a page load. Pause when you leave
    // the page, and start a fresh countdown when you come back.
    watcher = setInterval(() => {
      if (!paused && !onTargetPage()) {
        paused = true;
        clearTimeout(timer);
      } else if (paused && onTargetPage()) {
        sync();
      }
    }, 1000);
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (message.action === "stop") stop();
  });

  window.__triageSniper = { sync };
  sync();
})();
