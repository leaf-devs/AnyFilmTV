// Shared helper to fetch and parse the upstream M3U playlist from tghub.lindahicks827.workers.dev
export const TGHUB_PLAYLIST_URL = "https://tghub.lindahicks827.workers.dev/";

const CACHE_TTL_SECONDS = 120;
let memoryCache = { expiresAt: 0, data: null };

function parseExtinfAttr(line, attrName) {
  const re = new RegExp(`${attrName}="([^"]*)"`, "i");
  const m = line.match(re);
  return m ? m[1].trim() : "";
}

function parseLicenseKeys(val) {
  const clearKeys = {};
  for (const pair of String(val || "").split(",")) {
    const idx = pair.indexOf(":");
    if (idx <= 0) continue;
    const kid = pair.slice(0, idx).trim();
    const key = pair.slice(idx + 1).trim();
    if (kid && key) clearKeys[kid] = key;
  }
  return clearKeys;
}

function appendCookieToUrl(rawUrl, cookie) {
  if (!rawUrl || !cookie) return rawUrl;
  const token = cookie.replace(/^__hdnea__=/i, "").trim();
  if (!token || rawUrl.includes("__hdnea__=")) return rawUrl;
  const delim = rawUrl.includes("?") ? "&" : "?";
  return `${rawUrl}${delim}__hdnea__=${token}`;
}

export function parseTghubM3u(text) {
  const channels = [];
  const byId = new Map();
  const lines = String(text || "").split(/\r?\n/);

  let cur = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (line.startsWith("#EXTINF:")) {
      const tvgId = parseExtinfAttr(line, "tvg-id");
      const tvgName = parseExtinfAttr(line, "tvg-name");
      const tvgLogo = parseExtinfAttr(line, "tvg-logo");
      const group = parseExtinfAttr(line, "group-title") || "General";
      const commaIdx = line.lastIndexOf(",");
      const fallbackName = commaIdx >= 0 ? line.slice(commaIdx + 1).trim() : "";
      const name = tvgName || fallbackName || `Channel ${tvgId || channels.length + 1}`;
      const id = tvgId ? (/^jo-/i.test(tvgId) ? tvgId : `jo-${tvgId}`) : `ch-${channels.length + 1}`;

      cur = {
        id,
        rawId: tvgId || id,
        name,
        logo: tvgLogo,
        group,
        category: group,
        clearKeys: {},
        cookie: "",
      };
      continue;
    }

    if (!cur) continue;

    if (line.startsWith("#KODIPROP:inputstream.adaptive.license_key=")) {
      const val = line.slice("#KODIPROP:inputstream.adaptive.license_key=".length).trim();
      cur.clearKeys = { ...cur.clearKeys, ...parseLicenseKeys(val) };
    } else if (line.startsWith("#EXTHTTP:")) {
      try {
        const obj = JSON.parse(line.slice("#EXTHTTP:".length).trim());
        if (obj && obj.cookie) cur.cookie = String(obj.cookie).trim();
      } catch (_) {}
    } else if (line.startsWith("#EXTVLCOPT:http-cookie=") && !cur.cookie) {
      cur.cookie = line.slice("#EXTVLCOPT:http-cookie=".length).trim();
    } else if (!line.startsWith("#") && /^https?:\/\//i.test(line)) {
      const streamUrl = appendCookieToUrl(line, cur.cookie);
      const entry = {
        id: cur.id,
        rawId: cur.rawId,
        name: cur.name,
        logo: cur.logo,
        group: cur.group,
        category: cur.category,
        urls: [streamUrl],
        cookie: cur.cookie,
        clearKeys: cur.clearKeys,
        backups: [],
      };
      channels.push(entry);
      byId.set(entry.id, entry);
      if (entry.rawId && entry.rawId !== entry.id) {
        byId.set(entry.rawId, entry);
      }
      cur = null;
    }
  }

  return { channels, byId };
}

export async function fetchTghubPlaylist() {
  const now = Date.now();
  if (memoryCache.data && now < memoryCache.expiresAt) {
    return memoryCache.data;
  }

  let text = "";
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const cacheKey = new Request(TGHUB_PLAYLIST_URL, { method: "GET" });

  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      text = await cached.text();
    }
  }

  if (!text) {
    const resp = await fetch(TGHUB_PLAYLIST_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0",
        "Accept": "audio/x-mpegurl, application/x-mpegurl, text/plain, */*",
      },
    });
    if (!resp.ok) {
      throw new Error(`Upstream playlist returned ${resp.status}`);
    }
    text = await resp.text();
    if (cache) {
      try {
        await cache.put(
          cacheKey,
          new Response(text, {
            status: 200,
            headers: {
              "Content-Type": "text/plain; charset=utf-8",
              "Cache-Control": `public, max-age=${CACHE_TTL_SECONDS}`,
            },
          })
        );
      } catch (_) {}
    }
  }

  const parsed = parseTghubM3u(text);
  memoryCache = {
    expiresAt: now + CACHE_TTL_SECONDS * 1000,
    data: parsed,
  };
  return parsed;
}
