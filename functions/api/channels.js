// Cloudflare Pages Function: /api/channels
// Fetches channel list from upstream M3U playlist + JP channels
// Falls back to static channels.json if upstream fails
import { JP_CHANNELS } from "../_jp.js";
import { fetchTghubPlaylist } from "../_tghub.js";

export async function onRequestGet(context) {
  try {
    const { channels: upstreamChannels } = await fetchTghubPlaylist();
    if (upstreamChannels.length > 0) {
      const channels = [
        ...JP_CHANNELS.map(c => ({ id: c.id, name: c.name, logo: c.logo, group: c.group })),
        ...upstreamChannels.map(c => ({
          id: c.id,
          name: c.name,
          logo: c.logo || "",
          group: c.group || "General",
        })),
      ];
      return new Response(JSON.stringify(channels), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "public, max-age=120, s-maxage=120",
        },
      });
    }
  } catch (_) {}

  // Fallback: serve static channels.json from assets
  try {
    const url = new URL(context.request.url);
    url.pathname = "/channels.json";
    const assetRes = await context.env.ASSETS.fetch(url);
    if (assetRes.ok) {
      const json = await assetRes.json();
      const channels = [
        ...JP_CHANNELS.map(c => ({ id: c.id, name: c.name, logo: c.logo, group: c.group })),
        ...(Array.isArray(json) ? json : json.channels || []).map(c => ({
          id: c.id,
          name: c.name,
          logo: c.logo || "",
          group: c.group || c.category || "General",
        })),
      ];
      return new Response(JSON.stringify(channels), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "public, max-age=600",
        },
      });
    }
  } catch (_) {}

  return new Response(JSON.stringify([]), {
    status: 200,
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
