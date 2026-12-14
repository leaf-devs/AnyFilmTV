// Legacy /api/stream handler (uses shared upstream M3U parser)
import { fetchTghubPlaylist } from "../functions/_tghub.js";

export default async function handler(req, res) {
  const { id } = req.query;
  if (!id) {
    return res.status(400).json({ error: "Missing channel id" });
  }

  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();

  try {
    const { byId } = await fetchTghubPlaylist();
    const cleanId = String(id).trim();
    const strippedId = cleanId.replace(/^jo-/i, "");
    const match = byId.get(cleanId) || byId.get(strippedId) || byId.get(`jo-${strippedId}`);

    if (!match) {
      return res.status(404).json({ error: "Channel not found" });
    }

    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=60");
    return res.status(200).json({
      id: match.id,
      name: match.name,
      logo: match.logo,
      category: match.category,
      urls: match.urls,
      cookie: match.cookie || "",
      clearKeys: match.clearKeys || {},
      backups: match.backups || [],
    });
  } catch (err) {
    console.error("Stream resolve error:", err);
    return res.status(500).json({ error: err.message || "Internal error" });
  }
}
