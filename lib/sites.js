// Domain and URL pattern tables used by the insight engine.

export const SHOPPING_PATTERNS = [
  { site: "Amazon", re: /amazon\.[a-z.]{2,}\/(?:.*\/)?(?:dp|gp\/product)\//i },
  { site: "eBay", re: /ebay\.[a-z.]{2,}\/itm\//i },
  { site: "Etsy", re: /etsy\.com\/listing\//i },
  { site: "Walmart", re: /walmart\.com\/ip\//i },
  { site: "Target", re: /target\.com\/p\//i },
  { site: "Best Buy", re: /bestbuy\.com\/site\/.+\.p(?:\?|$)/i },
  { site: "AliExpress", re: /aliexpress\.[a-z.]{2,}\/item\//i },
  { site: "Newegg", re: /newegg\.com\/p\//i },
  { site: "Zalando", re: /zalando\.[a-z.]{2,}\/.+\.html/i },
  { site: "IKEA", re: /ikea\.com\/.+\/p\//i },
];

export const SEARCH_ENGINES = [
  { name: "Google", re: /^https?:\/\/(?:www\.)?google\.[a-z.]{2,}\/search/i, param: "q" },
  { name: "Bing", re: /^https?:\/\/(?:www\.)?bing\.com\/search/i, param: "q" },
  { name: "DuckDuckGo", re: /^https?:\/\/(?:www\.)?duckduckgo\.com\/\?/i, param: "q" },
  { name: "Brave", re: /^https?:\/\/search\.brave\.com\/search/i, param: "q" },
  { name: "Yahoo", re: /^https?:\/\/search\.yahoo\.com\/search/i, param: "p" },
];

export const NEWS_DOMAINS = new Set([
  "nytimes.com", "theguardian.com", "washingtonpost.com", "bbc.com", "bbc.co.uk",
  "cnn.com", "reuters.com", "apnews.com", "bloomberg.com", "wsj.com", "ft.com",
  "theatlantic.com", "newyorker.com", "economist.com", "wired.com", "theverge.com",
  "arstechnica.com", "techcrunch.com", "engadget.com", "vice.com", "vox.com",
  "medium.com", "substack.com", "slate.com", "politico.com", "axios.com",
  "npr.org", "aljazeera.com", "dw.com", "forbes.com", "businessinsider.com",
  "huffpost.com", "buzzfeednews.com", "404media.co", "semafor.com", "thedailybeast.com",
]);

export const FLIGHT_SITES = [
  { name: "Google Flights", re: /google\.[a-z.]{2,}\/travel\/flights/i },
  { name: "Kayak", re: /kayak\.[a-z.]{2,}\//i },
  { name: "Skyscanner", re: /skyscanner\.[a-z.]{2,}\//i },
  { name: "Expedia", re: /expedia\.[a-z.]{2,}\//i },
  { name: "Momondo", re: /momondo\.[a-z.]{2,}\//i },
  { name: "Hopper", re: /hopper\.com\//i },
  { name: "Kiwi", re: /kiwi\.com\//i },
];

export const SOCIAL_DOMAINS = {
  "x.com": "X",
  "twitter.com": "X",
  "reddit.com": "Reddit",
  "old.reddit.com": "Reddit",
  "instagram.com": "Instagram",
  "facebook.com": "Facebook",
  "tiktok.com": "TikTok",
  "news.ycombinator.com": "Hacker News",
  "linkedin.com": "LinkedIn",
  "threads.net": "Threads",
  "bsky.app": "Bluesky",
};

export const DOCS_PATTERNS = [
  { site: "Stack Overflow", re: /stackoverflow\.com\/questions\//i },
  { site: "MDN", re: /developer\.mozilla\.org\/.+\/docs\//i },
  { site: "Wikipedia", re: /wikipedia\.org\/wiki\//i },
  { site: "GitHub", re: /github\.com\/[^/]+\/[^/]+\/(?:issues|wiki|blob)\//i },
];

// URLs that should never become observations (browser internals, blank pages, bare homepages).
export const IGNORE_URL_RE = /^(?:chrome|chrome-extension|edge|brave|about|file|view-source):|\/_\/chrome\/newtab|accounts\.google\.com|mail\.google\.com\/mail\/u\/\d+\/#?$/i;
