// Cloudflare Pages Function: /api/stream
// Resolves live stream URL + DRM keys for a channel from upstream M3U or JP relay
import { resolveJpStream } from "../_jp.js";
import { fetchTghubPlaylist } from "../_tghub.js";

export async function onRequestGet(context) {
  const url = new URL(context.request.url);
  const id = url.searchParams.get("id");

  if (!id) {
    return new Response(JSON.stringify({ error: "Missing channel id" }), {
      status: 400,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }

  try {
    const jpData = resolveJpStream(id);
    if (jpData) {
      return new Response(JSON.stringify(jpData), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "public, max-age=60, s-maxage=60",
        },
      });
    }

    const { byId } = await fetchTghubPlaylist();
    const cleanId = id.trim();
    const strippedId = cleanId.replace(/^jo-/i, "");
    const match = byId.get(cleanId) || byId.get(strippedId) || byId.get(`jo-${strippedId}`);

    if (!match) {
      return new Response(JSON.stringify({ error: "Channel not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }

    return new Response(
      JSON.stringify({
        id: match.id,
        name: match.name,
        logo: match.logo,
        category: match.category,
        urls: match.urls,
        cookie: match.cookie || "",
        clearKeys: match.clearKeys || {},
        backups: match.backups || [],
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Access-Control-Allow-Origin": "*",
          "Cache-Control": "public, max-age=60, s-maxage=60",
        },
      }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message || "Internal error" }), {
      status: 500,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
    });
  }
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
