import { analyze, pickVisitCandidates } from "./lib/insights.js";

const WINDOW_DAYS = 90;
const MAX_VISIT_LOOKUPS = 150;

async function runAnalysis() {
  const startTime = Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000;

  const items = await chrome.history.search({
    text: "",
    startTime,
    maxResults: 20000,
  });

  // Fetch real visit timelines for the URLs we might build a story around.
  const candidates = pickVisitCandidates(items).slice(0, MAX_VISIT_LOOKUPS);
  const visitMap = {};
  await Promise.all(
    candidates.map(async url => {
      try {
        const visits = await chrome.history.getVisits({ url });
        visitMap[url] = visits.map(v => v.visitTime).filter(Boolean);
      } catch {
        // Skip URLs that error out - the engine falls back to lastVisitTime.
      }
    })
  );

  const result = analyze({ items, visitMap, now: Date.now(), windowDays: WINDOW_DAYS });
  await chrome.storage.local.set({ mirror: result });
  return result;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === "analyze") {
    runAnalysis()
      .then(result => sendResponse({ ok: true, data: result }))
      .catch(err => sendResponse({ ok: false, error: err.message }));
    return true; // async response
  }
});

chrome.runtime.onInstalled.addListener(() => {
  runAnalysis().catch(() => {});
});
