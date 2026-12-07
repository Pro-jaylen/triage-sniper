const allowedHost = "gatech.service-now.com";

const statusElement = document.getElementById("status");
const countdownElement = document.getElementById("countdown");
const progressElement = document.getElementById("countdown-progress");
const remainingTimeElement = document.getElementById("remaining-time");
const startButton = document.getElementById("start");
const stopButton = document.getElementById("stop");
const intervalField = document.getElementById("interval-field");
const flashNewTicketsCheckbox = document.getElementById("flash-new-tickets");
const soundEffectsCheckbox = document.getElementById("sound-effects");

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

let statusPoll;

function showCountdown(state) {
  clearInterval(countdownTimer);
  if (!state?.active || !state.intervalMs || !state.nextRefreshAt) {
    clearInterval(statusPoll);
    statusPoll = null;
    countdownElement.hidden = true;
    stopButton.hidden = true;
    startButton.hidden = false;
    return;
  }

  stopButton.hidden = false;
  startButton.hidden = true;

  // Keep checking with the extension so the popup notices when you leave
  // or come back to the page.
  if (!statusPoll) statusPoll = setInterval(pollStatus, 1000);

  if (state.paused) {
    countdownElement.hidden = true;
    setStatus("Paused: go back to the page you started on to resume.");
    return;
  }

  if (statusElement.textContent.startsWith("Paused")) setStatus("");
  intervalMs = state.intervalMs;
  nextRefreshAt = state.nextRefreshAt;
  countdownElement.hidden = false;
  updateCountdown();
  countdownTimer = setInterval(updateCountdown, 1000);
}

async function pollStatus() {
  const state = await chrome.runtime.sendMessage({ action: "status" });
  showCountdown(state);
}

startButton.addEventListener("click", async () => {
  const minutes = Number(document.getElementById("minutes").value);
  const seconds = Number(document.getElementById("seconds").value);
  const intervalMs = (minutes * 60 + seconds) * 1000;

  if (!Number.isInteger(minutes) || minutes < 0 ||
      !Number.isInteger(seconds) || seconds < 0 || seconds > 59 ||
      intervalMs < 1000) {
    setStatus("Enter an interval of at least 1 second.");
    return;
  }

  // Remember the chosen interval so the popup shows it next time.
  await chrome.storage.local.set({ savedIntervalMs: intervalMs });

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

  const res = await chrome.runtime.sendMessage({
    action: "start",
    tabId: tab.id,
    intervalMs
  });

  if (!res?.ok) {
    setStatus(`Couldn't start: ${res?.error || "unknown error"}`);
    return;
  }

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
  statusPoll = null;
  setStatus("Refreshing stopped.");
});

function saveAlertSetting(checkbox, key) {
  checkbox.addEventListener("change", async () => {
    try {
      await chrome.storage.local.set({ [key]: checkbox.checked });
    } catch (error) {
      checkbox.checked = !checkbox.checked;
      setStatus(`Couldn't update setting: ${error.message || error}`);
    }
  });
}

saveAlertSetting(flashNewTicketsCheckbox, "flashNewTickets");
saveAlertSetting(soundEffectsCheckbox, "soundEffects");

function fillInterval(ms) {
  if (!ms) return;
  const totalSeconds = Math.round(ms / 1000);
  document.getElementById("minutes").value = Math.floor(totalSeconds / 60);
  document.getElementById("seconds").value = totalSeconds % 60;
}

setStatus("");
chrome.storage.local.get([
  "savedIntervalMs",
  "flashNewTickets",
  "soundEffects"
]).then((settings) => {
  fillInterval(settings.savedIntervalMs);
  flashNewTicketsCheckbox.checked = settings.flashNewTickets !== false;
  soundEffectsCheckbox.checked = settings.soundEffects !== false;
});
chrome.runtime.sendMessage({ action: "status" }).then(showCountdown);