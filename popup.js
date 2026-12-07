const allowedHost = "gatech.service-now.com";

const statusElement = document.getElementById("status");
const countdownElement = document.getElementById("countdown");
const progressElement = document.getElementById("countdown-progress");
const remainingTimeElement = document.getElementById("remaining-time");
const startButton = document.getElementById("start");
const stopButton = document.getElementById("stop");
const intervalField = document.getElementById("interval-field");

let countdownTimer;
let nextRefreshAt;
let intervalMs;

function setStatus(message) {
  statusElement.textContent = message || "";
  statusElement.hidden = !message;
}

function updateCountdown() {
  if (!nextRefreshAt || !intervalMs) return;

  const now = Date.now();
  while (nextRefreshAt <= now) nextRefreshAt += intervalMs;

  const remainingMs = nextRefreshAt - now;
  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;

  progressElement.value = (remainingMs / intervalMs) * 100;
  remainingTimeElement.textContent =
    `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function showCountdown(state) {
  clearInterval(countdownTimer);
  if (!state?.active || !state.intervalMs || !state.nextRefreshAt) {
    countdownElement.hidden = true;
    stopButton.hidden = true;
    startButton.hidden = false;
    // intervalField.hidden = false;
    return;
  }

  intervalMs = state.intervalMs;
  nextRefreshAt = state.nextRefreshAt;

  countdownElement.hidden = false;
  stopButton.hidden = false;
  startButton.hidden = true;
  // intervalField.hidden = true;

  updateCountdown();
  countdownTimer = setInterval(updateCountdown, 1000);
}

startButton.addEventListener("click", async () => {
  const minutes = Number(document.getElementById("minutes").value);
  const seconds = Number(document.getElementById("seconds").value);
  const intervalMs = (minutes * 60 + seconds) * 1000;

  if (!Number.isInteger(minutes) || minutes < 0 ||
      !Number.isInteger(seconds) || seconds < 0 || seconds > 59 ||
      intervalMs < 10000) {
    setStatus("Enter an interval of at least 10 seconds.");
    return;
  }

  const [tab] = await chrome.tabs.query({
    active: true,
    lastFocusedWindow: true
  });

  if (!tab?.id || !tab.url) {
    setStatus("Unable to find the active tab.");
    return;
  }

  const hostname = new URL(tab.url).hostname;
  if (hostname !== allowedHost) {
    setStatus("This extension only works on gatech.service-now.com.");
    return;
  }

  await chrome.runtime.sendMessage({
    action: "start",
    tabId: tab.id,
    intervalMs
  });

  setStatus("Refreshing started.");
  showCountdown({
    active: true,
    intervalMs,
    nextRefreshAt: Date.now() + intervalMs
  });
});

stopButton.addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ action: "stop" });
  showCountdown(null);
  setStatus("Refreshing stopped.");
});

setStatus("");
chrome.runtime.sendMessage({ action: "status" }).then(showCountdown);