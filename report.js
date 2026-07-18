function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderStats(stats) {
  const row = document.getElementById("stats-row");
  row.innerHTML = "";

  const boxes = [
    [stats.totalPages.toLocaleString(), "pages visited"],
    [stats.uniqueDomains.toLocaleString(), "different sites"],
    [`${stats.windowDays}d`, "time window"],
    [stats.busiestDay ? stats.busiestDay.count.toLocaleString() : "0", "pages, busiest day"],
  ];

  for (const [num, label] of boxes) {
    const box = el("div", "stat-box");
    box.append(el("div", "stat-num", num), el("div", "stat-label", label));
    row.appendChild(box);
  }
}

function renderObservations(observations) {
  const grid = document.getElementById("observations");
  grid.innerHTML = "";

  for (const obs of observations) {
    const card = el("div", "card");
    const head = el("div", "card-head");
    head.append(el("span", "card-emoji", obs.emoji), el("span", "card-title", obs.title));

    const copy = el("button", "copy-btn", "📋");
    copy.title = "Copy this observation";
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(`${obs.emoji} ${obs.title}: ${obs.body} (via Deja Vu)`);
        copy.textContent = "✓";
        setTimeout(() => (copy.textContent = "📋"), 1200);
      } catch { /* clipboard unavailable */ }
    });

    card.append(head, el("p", "card-body", obs.body), copy);
    grid.appendChild(card);
  }
}

function renderHourChart(hourly) {
  const chart = document.getElementById("hour-chart");
  chart.innerHTML = "";
  const max = Math.max(...hourly, 1);

  hourly.forEach((count, hour) => {
    const bar = el("div", "hour-bar" + (hour < 6 ? " night" : ""));
    bar.style.height = `${Math.max(2, Math.round((count / max) * 100))}%`;
    bar.title = `${hour}:00 - ${count} pages`;
    chart.appendChild(bar);
  });

  const total = hourly.reduce((a, b) => a + b, 0);
  const late = hourly.slice(0, 5).reduce((a, b) => a + b, 0);
  const pct = total ? Math.round((late / total) * 100) : 0;
  document.getElementById("chart-sub").textContent =
    pct >= 10
      ? `${pct}% of your browsing happens after midnight. The bars don't lie.`
      : "Your browsing by hour of day. Reasonably diurnal. Impressive.";
}

function renderDomains(topDomains) {
  const wrap = document.getElementById("top-domains");
  wrap.innerHTML = "";
  topDomains.forEach((d, i) => {
    const row = el("div", "domain-row");
    row.append(
      el("span", "domain-rank", String(i + 1)),
      el("span", "domain-name", d.domain),
      el("span", "domain-count", `${d.count.toLocaleString()} pages`)
    );
    wrap.appendChild(row);
  });
}

function render(mirror) {
  renderStats(mirror.stats);
  renderObservations(mirror.observations);
  renderHourChart(mirror.stats.hourly);
  renderDomains(mirror.stats.topDomains);
  document.getElementById("loading").classList.add("hidden");
  document.getElementById("content").classList.remove("hidden");
}

(async () => {
  const { mirror } = await chrome.storage.local.get("mirror");
  if (mirror && mirror.observations) {
    render(mirror);
    return;
  }
  try {
    const response = await chrome.runtime.sendMessage({ action: "analyze" });
    if (response && response.ok) render(response.data);
    else document.querySelector("#loading p").textContent = "Couldn't read any history. The mirror stays foggy.";
  } catch {
    document.querySelector("#loading p").textContent = "Couldn't read any history. The mirror stays foggy.";
  }
})();
