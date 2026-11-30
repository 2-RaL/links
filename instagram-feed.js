import { instagramPostUrl, instagramUsername } from "./public/instagram-profile.js";

const { INSTAGRAM_GRAPH_TOKEN: token, INSTAGRAM_GRAPH_USER_ID: accountId, INSTAGRAM_GRAPH_VERSION: version } = process.env;
const graphReady = Boolean(token && /^\d+$/.test(accountId || "") && /^v\d+\.\d+$/.test(version || ""));
const cache = new Map();

async function fetchFeed(username) {
  const url = new URL("https://graph.facebook.com/" + version + "/" + accountId);
  url.searchParams.set("fields", "business_discovery.username(" + username + "){media.limit(3){permalink,media_type,media_url,thumbnail_url,timestamp}}");
  try {
    const response = await fetch(url, { headers: { Authorization: "Bearer " + token }, signal: AbortSignal.timeout(3500) });
    const result = await response.json();
    if (!response.ok || !result.business_discovery) return { status: "unavailable", posts: [] };
    const items = result.business_discovery.media?.data;
    const posts = (Array.isArray(items) ? items : []).slice().sort((first, second) => String(second.timestamp || "").localeCompare(String(first.timestamp || "")))
      .map(item => ({ url: instagramPostUrl(item.permalink), image: item.media_type === "VIDEO" ? item.thumbnail_url : item.media_url }))
      .filter(item => item.url).slice(0, 3).map(item => ({ url: item.url, image: /^https:\/\//i.test(item.image || "") ? item.image : "" }));
    return { status: "ready", posts };
  } catch { return { status: "unavailable", posts: [] }; }
}

export function getInstagramFeed(input) {
  const username = instagramUsername(input);
  if (!username) return Promise.resolve({ status: "invalid", posts: [] });
  if (!graphReady) return Promise.resolve({ status: "unconfigured", posts: [] });
  const now = Date.now();
  const existing = cache.get(username);
  if (existing && existing.expires > now) return existing.promise;
  if (cache.size >= 256) cache.delete(cache.keys().next().value);
  const entry = { expires: now + 5 * 60 * 1000 };
  entry.promise = fetchFeed(username).then(result => {
    if (result.status !== "ready") entry.expires = Date.now() + 30 * 1000;
    return result;
  });
  cache.set(username, entry);
  return entry.promise;
}
