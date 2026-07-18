const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

const stateLoading = document.getElementById("state-loading");
const stateEmpty = document.getElementById("state-empty");
const stateResult = document.getElementById("state-result");

function showState(name) {
  for (const el of [stateLoading, stateEmpty, stateResult]) el.classList.add("hidden");
  if (name === "loading") stateLoading.classList.remove("hidden");
  if (name === "empty") stateEmpty.classList.remove("hidden");
  if (name === "result") stateResult.classList.remove("hidden");
}

function renderObservations(mirror) {
  const container = document.getElementById("observations");
  container.innerHTML = "";

  for (const obs of mirror.observations.slice(0, 5)) {
    const card = document.createElement("div");
    card.className = "card";

    const head = document.createElement("div");
    head.className = "card-head";

    const emoji = document.createElement("span");
    emoji.className = "card-emoji";
    emoji.textContent = obs.emoji;

    const title = document.createElement("span");
    title.className = "card-title";
    title.textContent = obs.title;

    head.append(emoji, title);

    const body = document.createElement("p");
    body.className = "card-body";
    body.textContent = obs.body;

    const copy = document.createElement("button");
    copy.className = "copy-btn";
    copy.title = "Copy this observation";
    copy.textContent = "📋";
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(`${obs.emoji} ${obs.title}: ${obs.body} (via Deja Vu)`);
        copy.textContent = "✓";
        setTimeout(() => (copy.textContent = "📋"), 1200);
      } catch { /* clipboard unavailable */ }
    });

    card.append(head, body, copy);
    container.appendChild(card);
  }

  const meta = document.getElementById("meta-line");
  const s = mirror.stats;
  meta.textContent = `${s.totalPages.toLocaleString()} pages from the last ${s.windowDays} days, analyzed entirely on your device`;
}

function render(mirror) {
  if (!mirror || !mirror.observations || mirror.observations.length === 0) {
    showState("empty");
    return;
  }
  renderObservations(mirror);
  showState("result");
}

async function renderThisPage() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url || !/^https?:/i.test(tab.url)) return;

    const visits = await chrome.history.getVisits({ url: tab.url });
    if (!visits || visits.length < 2) return;

    const first = visits.map(v => v.visitTime).filter(Boolean).sort((a, b) => a - b)[0];
    const firstStr = first
      ? new Date(first).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
      : null;

    const n = visits.length;
    let line = `You've been here ${n} times.`;
    if (firstStr) line += ` First visit: ${firstStr}.`;
    line += n >= 7 ? " At this point, you live here." : " Welcome back.";

    document.getElementById("this-page-text").textContent = line;
    document.getElementById("this-page").classList.remove("hidden");
  } catch { /* no tab access - skip the section */ }
}

async function requestAnalysis() {
  showState("loading");
  const refreshBtn = document.getElementById("refresh-btn");
  refreshBtn.disabled = true;
  try {
    const response = await chrome.runtime.sendMessage({ action: "analyze" });
    if (response && response.ok) {
      render(response.data);
      renderThisPage();
    } else {
      showState("empty");
    }
  } catch {
    showState("empty");
  } finally {
    refreshBtn.disabled = false;
  }
}

document.getElementById("refresh-btn").addEventListener("click", requestAnalysis);

document.getElementById("report-btn").addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("report.html") });
});

(async () => {
  const { mirror } = await chrome.storage.local.get("mirror");
  if (mirror && Date.now() - mirror.generatedAt < CACHE_TTL_MS) {
    render(mirror);
    renderThisPage();
  } else {
    requestAnalysis();
  }
})();
