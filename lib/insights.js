// Deja Vu insight engine. Pure functions over history data - no chrome.* calls here.

import {
  SHOPPING_PATTERNS,
  SEARCH_ENGINES,
  NEWS_DOMAINS,
  FLIGHT_SITES,
  SOCIAL_DOMAINS,
  DOCS_PATTERNS,
  IGNORE_URL_RE,
} from "./sites.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function hostnameOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function fmtDate(ts) {
  return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function fmtMonth(ts) {
  return new Date(ts).toLocaleDateString("en-US", { month: "long" });
}

function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function ordinal(n) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function humanInterval(days) {
  if (days < 10) return `${Math.max(1, Math.round(days))} days`;
  if (days < 50) return `${Math.round(days / 7)} weeks`;
  return `${Math.round(days / 30)} months`;
}

function truncate(text, max) {
  if (!text) return "";
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : clean.slice(0, max - 1).trimEnd() + "…";
}

function searchQueryOf(url) {
  for (const engine of SEARCH_ENGINES) {
    if (engine.re.test(url)) {
      try {
        const q = new URL(url).searchParams.get(engine.param);
        if (q && q.trim().length > 2) return { engine: engine.name, query: q.trim().toLowerCase() };
      } catch { /* malformed */ }
    }
  }
  return null;
}

function matchPattern(url, patterns) {
  for (const p of patterns) {
    if (p.re.test(url)) return p.site || p.name;
  }
  return null;
}

// URLs worth a chrome.history.getVisits call: repeat offenders we may build a story around.
export function pickVisitCandidates(items) {
  const out = [];
  for (const item of items) {
    if (!item.url || IGNORE_URL_RE.test(item.url)) continue;
    if ((item.visitCount || 0) < 3) continue;
    if (
      matchPattern(item.url, SHOPPING_PATTERNS) ||
      matchPattern(item.url, DOCS_PATTERNS) ||
      searchQueryOf(item.url)
    ) {
      out.push(item.url);
    }
  }
  return out;
}

// Visits within the analysis window, oldest first. Falls back to lastVisitTime.
function visitsFor(item, visitMap, startTime) {
  const all = visitMap[item.url];
  if (all && all.length) {
    const inWindow = all.filter(t => t >= startTime).sort((a, b) => a - b);
    if (inWindow.length) return inWindow;
  }
  return item.lastVisitTime ? [item.lastVisitTime] : [];
}

export function analyze({ items, visitMap = {}, now = Date.now(), windowDays = 90 }) {
  const startTime = now - windowDays * DAY_MS;
  const usable = items.filter(i => i.url && !IGNORE_URL_RE.test(i.url));

  // Base aggregates
  const domainPages = {};
  const hourBuckets = new Array(24).fill(0);
  const dayCounts = {};
  for (const item of usable) {
    const host = hostnameOf(item.url);
    if (host) domainPages[host] = (domainPages[host] || 0) + 1;
    if (item.lastVisitTime) {
      hourBuckets[new Date(item.lastVisitTime).getHours()]++;
      const key = dayKey(item.lastVisitTime);
      dayCounts[key] = (dayCounts[key] || 0) + 1;
    }
  }

  const observations = [];
  const add = (kind, emoji, title, body, score) =>
    observations.push({ kind, emoji, title, body, score });

  // 1. The Unbought Item: a product page kept warm through sheer visitation.
  {
    let best = null;
    for (const item of usable) {
      const site = matchPattern(item.url, SHOPPING_PATTERNS);
      if (!site) continue;
      const n = item.visitCount || 0;
      if (n >= 3 && (!best || n > best.n)) best = { item, site, n };
    }
    if (best) {
      const visits = visitsFor(best.item, visitMap, startTime);
      const spanDays = visits.length > 1 ? (visits[visits.length - 1] - visits[0]) / DAY_MS : 0;
      const span = spanDays >= 2 ? ` over ${humanInterval(spanDays)}` : "";
      const what = truncate(best.item.title, 60);
      add(
        "unbought", "🛒", "The Unbought Item",
        `You've visited the exact same ${best.site} page ${best.n} times${span} and never bought it.` +
          (what ? ` "${what}".` : "") + ` At this point you two are in a relationship. Just buy it.`,
        best.n * 10
      );
    }
  }

  // 2. Search Amnesia: the question you keep asking the internet.
  {
    const byQuery = {};
    for (const item of usable) {
      const found = searchQueryOf(item.url);
      if (!found) continue;
      const visits = visitsFor(item, visitMap, startTime);
      const entry = (byQuery[found.query] ||= { query: found.query, times: [], count: 0 });
      entry.times.push(...visits);
      entry.count += Math.max(item.visitCount || 1, visits.length);
    }
    let best = null;
    for (const entry of Object.values(byQuery)) {
      entry.times.sort((a, b) => a - b);
      const span = entry.times.length > 1 ? (entry.times[entry.times.length - 1] - entry.times[0]) / DAY_MS : 0;
      if (entry.count >= 3 && span >= 10 && (!best || entry.count > best.count)) best = { ...entry, span };
    }
    if (best) {
      const interval = humanInterval(best.span / Math.max(1, best.count - 1));
      add(
        "search", "🔁", "Search Amnesia",
        `You've searched "${truncate(best.query, 50)}" ${best.count} times, roughly once every ${interval}. ` +
          `The answer has not changed. Your memory of it, apparently, has.`,
        best.count * 8
      );
    }
  }

  // 3. The Loyal Reader: a publication you fund with attention and nothing else.
  {
    let best = null;
    for (const [domain, pages] of Object.entries(domainPages)) {
      if (NEWS_DOMAINS.has(domain) && pages >= 30 && (!best || pages > best.pages)) best = { domain, pages };
    }
    if (best) {
      add(
        "reader", "📰", "The Loyal Reader",
        `You've read ${best.pages} pages on ${best.domain} in the last ${windowDays} days. ` +
          `You are one of their most loyal readers, and they have absolutely no idea you exist.`,
        best.pages / 2 + 20
      );
    }
  }

  // 4. Window Seat, No Ticket: flights searched, flights not taken.
  {
    const flightDays = new Set();
    let lastSite = null;
    for (const item of usable) {
      const site = matchPattern(item.url, FLIGHT_SITES);
      if (!site) continue;
      lastSite = site;
      if (item.lastVisitTime) flightDays.add(dayKey(item.lastVisitTime));
      for (const t of visitsFor(item, visitMap, startTime)) flightDays.add(dayKey(t));
    }
    if (flightDays.size >= 3) {
      add(
        "flights", "✈️", "Window Seat, No Ticket",
        `This is the ${ordinal(flightDays.size)} separate day you've spent looking at flights on ${lastSite} ` +
          `without booking any. The fare is not going to make the first move.`,
        flightDays.size * 9
      );
    }
  }

  // 5. The Daily Pilgrimage: a social site visited like it owes you money.
  {
    let best = null;
    for (const [domain, label] of Object.entries(SOCIAL_DOMAINS)) {
      const pages = domainPages[domain] || 0;
      if (pages >= 60 && (!best || pages > best.pages)) best = { label, pages };
    }
    if (best) {
      const perDay = Math.max(1, Math.round(best.pages / windowDays));
      add(
        "social", "🕳️", "The Daily Pilgrimage",
        `${best.pages} different ${best.label} pages in ${windowDays} days. That's about ${perDay} a day, every day. ` +
          `It has never once made you feel better. See you there tomorrow.`,
        best.pages / 3
      );
    }
  }

  // 6. The Night Shift
  {
    const total = hourBuckets.reduce((a, b) => a + b, 0);
    const late = hourBuckets.slice(0, 5).reduce((a, b) => a + b, 0);
    const pct = total ? Math.round((late / total) * 100) : 0;
    if (pct >= 12) {
      add(
        "night", "🌙", "The Night Shift",
        `${pct}% of your browsing happens between midnight and 5am. ` +
          `Nothing on the internet improves after 2am. You have personally verified this ${late} times.`,
        pct + 10
      );
    }
  }

  // 7. The Goldfish Bookmark: the same reference page, rediscovered forever.
  {
    let best = null;
    for (const item of usable) {
      const site = matchPattern(item.url, DOCS_PATTERNS);
      if (!site) continue;
      const n = item.visitCount || 0;
      if (n >= 4 && (!best || n > best.n)) best = { item, site, n };
    }
    if (best) {
      const what = truncate(best.item.title, 55);
      add(
        "goldfish", "🐠", "The Goldfish Bookmark",
        `You've opened the same ${best.site} page ${best.n} times.` + (what ? ` "${what}".` : "") +
          ` Bookmarks were invented in 1993. No pressure.`,
        best.n * 6
      );
    }
  }

  // 8. The Regular: your single most visited page.
  {
    let best = null;
    for (const item of usable) {
      const n = item.visitCount || 0;
      if (n >= 10 && (!best || n > best.n)) best = { item, n };
    }
    if (best) {
      const host = hostnameOf(best.item.url) || "a page";
      const what = truncate(best.item.title, 50) || host;
      add(
        "regular", "🪑", "The Regular",
        `Your single most visited page is "${what}" with ${best.n} visits. ` +
          `If it were a cafe, they'd know your order by now.`,
        best.n / 2
      );
    }
  }

  // 9. The Ghost: a brief obsession, abandoned.
  {
    let best = null;
    const domainTimes = {};
    for (const item of usable) {
      const host = hostnameOf(item.url);
      if (!host || !item.lastVisitTime) continue;
      (domainTimes[host] ||= []).push(item.lastVisitTime);
    }
    for (const [domain, times] of Object.entries(domainTimes)) {
      if (times.length < 12) continue;
      times.sort((a, b) => a - b);
      const span = (times[times.length - 1] - times[0]) / DAY_MS;
      const silence = (now - times[times.length - 1]) / DAY_MS;
      if (span <= 14 && silence >= 21 && (!best || times.length > best.n)) {
        best = { domain, n: times.length, when: times[0] };
      }
    }
    if (best) {
      add(
        "ghost", "👻", "The Ghost",
        `Back in ${fmtMonth(best.when)} you visited ${best.domain} ${best.n} times in two weeks. ` +
          `Then never again. Whatever that was about, it's over now.`,
        30
      );
    }
  }

  // 10. The Rabbit Hole: peak single-day YouTube performance.
  {
    const ytByDay = {};
    for (const item of usable) {
      if (!/youtube\.com\/watch/i.test(item.url) || !item.lastVisitTime) continue;
      const key = dayKey(item.lastVisitTime);
      ytByDay[key] = (ytByDay[key] || 0) + 1;
    }
    let best = null;
    for (const [key, n] of Object.entries(ytByDay)) {
      if (n >= 12 && (!best || n > best.n)) best = { key, n };
    }
    if (best) {
      const [y, m, d] = best.key.split("-").map(Number);
      add(
        "rabbithole", "🐇", "The Rabbit Hole",
        `On ${fmtDate(new Date(y, m, d).getTime())} you opened ${best.n} different YouTube videos. ` +
          `It was supposed to be one video. It is always supposed to be one video.`,
        best.n
      );
    }
  }

  // Fallback when history is thin.
  if (observations.length === 0 && usable.length > 0) {
    add(
      "mirror", "🪞", "A Clean Mirror",
      `${usable.length} pages across ${Object.keys(domainPages).length} sites and no embarrassing patterns yet. ` +
        `Either you're new here or you're suspiciously well adjusted. Check back in a week.`,
      1
    );
  }

  // One observation per kind, best first.
  observations.sort((a, b) => b.score - a.score);

  // Stats
  let busiestDay = null;
  for (const [key, count] of Object.entries(dayCounts)) {
    if (!busiestDay || count > busiestDay.count) busiestDay = { key, count };
  }
  const topDomains = Object.entries(domainPages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([domain, count]) => ({ domain, count }));

  return {
    observations: observations.slice(0, 8),
    stats: {
      totalPages: usable.length,
      uniqueDomains: Object.keys(domainPages).length,
      windowDays,
      busiestDay,
      topDomains,
      hourly: hourBuckets,
    },
    generatedAt: now,
  };
}
