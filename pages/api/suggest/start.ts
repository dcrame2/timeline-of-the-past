import type { NextApiRequest, NextApiResponse } from "next";
import { ipHash, serviceClient, visitorCanView } from "@/lib/server";

/** A visitor is about to suggest a memory: check it's allowed and hand out up to 3 one-time photo upload slots. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).end();
  const db = serviceClient();
  const { data: t } = await db.from("timelines")
    .select("id, published, paid_at, allow_suggestions, has_password").eq("id", String(req.body?.timelineId ?? "")).maybeSingle();
  if (!t || !t.published || !t.paid_at || !t.allow_suggestions) return res.status(404).json({ error: "This timeline isn't taking memories." });
  if (!(await visitorCanView(db, t, req.cookies))) return res.status(403).json({ error: "This timeline is password protected." });

  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await db.from("suggestions").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash(req)).gte("created_at", since);
  if ((count ?? 0) >= 5) return res.status(429).json({ error: "You've shared a lot of memories in the last hour. Please try again later." });

  const n = Math.max(0, Math.min(3, Number(req.body?.photos) || 0));
  const uploads: { path: string; token: string }[] = [];
  for (let i = 0; i < n; i++) {
    const path = `suggestions/${t.id}/${crypto.randomUUID()}.jpg`;
    const { data, error } = await db.storage.from("photos").createSignedUploadUrl(path);
    if (error || !data) return res.status(500).json({ error: "Couldn't prepare the photo upload." });
    uploads.push({ path, token: data.token });
  }
  return res.status(200).json({ uploads });
}
