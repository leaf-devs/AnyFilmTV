// Legacy /api/channels handler (uses shared upstream M3U parser)
// Falls back to local channels.json if upstream fails
import { fetchTghubPlaylist } from "../functions/_tghub.js";

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, max-age=120, s-maxage=120");

  try {
    const { channels: upstreamChannels } = await fetchTghubPlaylist();
    if (upstreamChannels.length > 0) {
      const channels = upstreamChannels.map(c => ({
        id: c.id,
        name: c.name,
        logo: c.logo || "",
        group: c.group || "General",
      }));
      return res.status(200).json(channels);
    }
  } catch (_) {}

  // Fallback: local channels.json
  try {
    const fs = await import("fs");
    const path = await import("path");
    const filePath = path.join(process.cwd(), "channels.json");
    const raw = fs.readFileSync(filePath, "utf8");
    const json = JSON.parse(raw);
    const channels = (Array.isArray(json) ? json : json.channels || []).map(c => ({
      id: c.id,
      name: c.name,
      logo: c.logo || "",
      group: c.group || c.category || "General",
    }));
    return res.status(200).json(channels);
  } catch (_) {}

  return res.status(200).json([]);
}
