// Offline test harness for the insight engine. Run: node store-assets/test-engine.mjs
import { analyze, pickVisitCandidates } from "../lib/insights.js";

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();

function daysAgo(n) { return now - n * DAY; }

const items = [];
const visitMap = {};

// Unbought item: Amazon page, 7 visits over ~80 days
const amazonUrl = "https://www.amazon.com/dp/B0EXAMPLE123/ref=sr_1_1";
items.push({ url: amazonUrl, title: "Sony WH-1000XM5 Wireless Noise Canceling Headphones", visitCount: 7, lastVisitTime: daysAgo(2) });
visitMap[amazonUrl] = [80, 65, 50, 33, 20, 9, 2].map(daysAgo);

// Search amnesia: same query 4 times over 9 weeks
const q = "https://www.google.com/search?q=how+to+exit+vim";
items.push({ url: q, title: "how to exit vim - Google Search", visitCount: 4, lastVisitTime: daysAgo(1) });
visitMap[q] = [63, 42, 21, 1].map(daysAgo);

// Loyal reader: 45 pages on theverge.com
for (let i = 0; i < 45; i++) {
  items.push({ url: `https://www.theverge.com/article-${i}`, title: `Article ${i}`, visitCount: 1, lastVisitTime: daysAgo(i % 60) });
}

// Flights: 4 separate days on Google Flights
for (const d of [40, 25, 12, 3]) {
  items.push({ url: `https://www.google.com/travel/flights?day=${d}`, title: "TBS to NRT", visitCount: 1, lastVisitTime: daysAgo(d) });
}

// Social: 200 reddit pages
for (let i = 0; i < 200; i++) {
  items.push({ url: `https://www.reddit.com/r/programming/post-${i}`, title: `Post ${i}`, visitCount: 1, lastVisitTime: daysAgo(i % 88) });
}

// Night shift: 60 pages at 2-4am
for (let i = 0; i < 60; i++) {
  const t = new Date(now - (i % 30) * DAY);
  t.setHours(2 + (i % 3), 15, 0, 0);
  items.push({ url: `https://example.com/night-${i}`, title: `Night ${i}`, visitCount: 1, lastVisitTime: t.getTime() });
}

// Goldfish: same Stack Overflow page 6 times
const soUrl = "https://stackoverflow.com/questions/11227809/why-is-processing-a-sorted-array-faster";
items.push({ url: soUrl, title: "Why is processing a sorted array faster?", visitCount: 6, lastVisitTime: daysAgo(4) });
visitMap[soUrl] = [70, 55, 30, 18, 10, 4].map(daysAgo);

// Ghost: 15 visits to one domain in a 10-day window, 40 days ago
for (let i = 0; i < 15; i++) {
  items.push({ url: `https://www.zillow.com/home-${i}`, title: `Listing ${i}`, visitCount: 1, lastVisitTime: daysAgo(40 + (i % 10)) });
}

// Rabbit hole: 18 YouTube videos on one day
for (let i = 0; i < 18; i++) {
  const t = new Date(daysAgo(14));
  t.setHours(13 + (i % 9), i * 3 % 60, 0, 0);
  items.push({ url: `https://www.youtube.com/watch?v=vid${i}`, title: `Video ${i}`, visitCount: 1, lastVisitTime: t.getTime() });
}

// Filler
for (let i = 0; i < 300; i++) {
  items.push({ url: `https://en.wikipedia.org/wiki/Topic_${i}`, title: `Topic ${i}`, visitCount: 1, lastVisitTime: daysAgo(i % 85) });
}

const candidates = pickVisitCandidates(items);
console.log("CANDIDATES:", candidates.length);

const result = analyze({ items, visitMap, now, windowDays: 90 });
console.log("\nSTATS:", JSON.stringify(result.stats, (k, v) => (k === "hourly" ? undefined : v), 1));
console.log("\nOBSERVATIONS (" + result.observations.length + "):\n");
for (const o of result.observations) {
  console.log(`[${o.kind}] ${o.emoji} ${o.title} (score ${Math.round(o.score)})`);
  console.log(`   ${o.body}\n`);
}

// Assertions
const kinds = new Set(result.observations.map(o => o.kind));
const expected = ["unbought", "search", "reader", "flights", "social", "night", "goldfish", "ghost"];
const missing = expected.filter(k => !kinds.has(k));
const dashes = result.observations.filter(o => /[–—]/.test(o.title + o.body));
if (dashes.length) { console.error("FAIL: en/em dash found in copy"); process.exit(1); }
if (missing.length) { console.error("FAIL: missing kinds:", missing.join(", ")); process.exit(1); }
console.log("PASS: all expected observation kinds generated, no en/em dashes");
