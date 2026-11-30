export function instagramUsername(value) {
  const input = String(value || "").trim();
  let handle = input.replace(/^@/, "");
  if (/[/:]/.test(input)) {
    try {
      const url = new URL(input.startsWith("https://") || input.startsWith("http://") ? input : "https://" + input);
      if (!["instagram.com", "www.instagram.com", "m.instagram.com"].includes(url.hostname.toLowerCase()) || !/^\/[\w.]+\/?$/.test(url.pathname)) return "";
      handle = url.pathname.split("/")[1];
    } catch { return ""; }
  }
  return /^[a-z0-9._]{1,30}$/i.test(handle) && !["p", "reel", "reels", "stories", "explore", "accounts", "direct"].includes(handle.toLowerCase()) ? handle.toLowerCase() : "";
}

export function instagramPostUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    if (url.protocol !== "https:" || !["instagram.com", "www.instagram.com", "m.instagram.com"].includes(url.hostname) || !/^\/(p|reel|tv)\/[\w-]+\/?$/.test(url.pathname)) return "";
    return "https://www.instagram.com" + url.pathname;
  } catch { return ""; }
}
