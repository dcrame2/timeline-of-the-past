import type { NextApiRequest, NextApiResponse } from "next";
import { jpegSize } from "@/lib/jpegSize";
import { requestUser, serviceClient } from "@/lib/server";

/** The owner approves a suggested memory (it becomes a moment) or declines it (it's deleted). */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).end();
  const user = await requestUser(req);
  if (!user) return res.status(401).json({ error: "Please sign in again." });

  const db = serviceClient();
  const { data: s } = await db.from("suggestions").select("*").eq("id", String(req.body?.id ?? "")).maybeSingle();
  if (!s) return res.status(404).json({ error: "That memory was already reviewed." });
  const { data: t } = await db.from("timelines").select("id, owner_id").eq("id", s.timeline_id).maybeSingle();
  if (!t || t.owner_id !== user.id) return res.status(404).json({ error: "That memory was already reviewed." });

  if (req.body?.action === "decline") {
    if (s.photo_paths.length) await db.storage.from("photos").remove(s.photo_paths);
    await db.from("suggestions").delete().eq("id", s.id);
    return res.status(200).json({ ok: true });
  }
  if (req.body?.action !== "approve") return res.status(400).json({ error: "Unknown action." });

  // Move the photos into the owner's folder so they're managed like any other photo, and record each one's size
  // so templates can show it at its own shape.
  const moved: { path: string; width: number | null; height: number | null }[] = [];
  for (const from of s.photo_paths as string[]) {
    const to = `${user.id}/${t.id}/${crypto.randomUUID()}.jpg`;
    const { error } = await db.storage.from("photos").move(from, to);
    if (error) continue;
    const { data: file } = await db.storage.from("photos").download(to);
    const size = file ? jpegSize(new Uint8Array(await file.arrayBuffer())) : null;
    moved.push({ path: to, width: size?.width ?? null, height: size?.height ?? null });
  }
  const { data: last } = await db.from("moments").select("position").eq("timeline_id", t.id).order("position", { ascending: false }).limit(1).maybeSingle();
  const { data: moment, error } = await db.from("moments").insert({
    timeline_id: t.id, title: s.title, story: s.story, happened_on: s.happened_on, date_precision: s.date_precision,
    contributor: s.name, position: (last?.position ?? -1) + 1,
  }).select().single();
  if (error || !moment) {
    console.error("approve failed", error);
    return res.status(500).json({ error: "Couldn't add that memory. Please try again." });
  }
  const photos = moved.length
    ? (await db.from("photos").insert(moved.map((m, position) => ({
        timeline_id: t.id, moment_id: moment.id, storage_path: m.path, width: m.width, height: m.height, position,
      }))).select()).data ?? []
    : [];
  await db.from("suggestions").delete().eq("id", s.id);
  return res.status(200).json({ moment, photos });
}
