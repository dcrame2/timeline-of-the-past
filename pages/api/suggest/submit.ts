import type { NextApiRequest, NextApiResponse } from "next";
import { emailHtml, sendMail } from "@/lib/mail";
import { ipHash, serviceClient, visitorCanView } from "@/lib/server";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Save a visitor's suggested memory for the owner to review. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).end();
  const b = req.body ?? {};
  if (str(b.website, 200)) return res.status(200).json({ ok: true }); // honeypot: bots fill every field

  const name = str(b.name, 80), title = str(b.title, 160), story = str(b.story, 4000);
  if (!name || !title) return res.status(400).json({ error: "Please add your name and a title for the memory." });
  const happened_on = /^\d{4}-\d{2}-\d{2}$/.test(b.happened_on ?? "") ? b.happened_on : null;
  const date_precision = ["day", "month", "year"].includes(b.date_precision) ? b.date_precision : "year";

  const db = serviceClient();
  const { data: t } = await db.from("timelines")
    .select("id, owner_id, title, published, paid_at, allow_suggestions, has_password").eq("id", String(b.timelineId ?? "")).maybeSingle();
  if (!t || !t.published || !t.paid_at || !t.allow_suggestions) return res.status(404).json({ error: "This timeline isn't taking memories." });
  if (!(await visitorCanView(db, t, req.cookies))) return res.status(403).json({ error: "This timeline is password protected." });

  const hash = ipHash(req);
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const [{ count: mine }, { count: pending }] = await Promise.all([
    db.from("suggestions").select("id", { count: "exact", head: true }).eq("ip_hash", hash).gte("created_at", since),
    db.from("suggestions").select("id", { count: "exact", head: true }).eq("timeline_id", t.id),
  ]);
  if ((mine ?? 0) >= 5) return res.status(429).json({ error: "You've shared a lot of memories in the last hour. Please try again later." });
  if ((pending ?? 0) >= 100) return res.status(429).json({ error: "This timeline has a lot of memories waiting for review. Please try again later." });

  // Only photos uploaded through this timeline's upload slots, and only ones that really exist.
  const prefix = `suggestions/${t.id}/`;
  const wanted: string[] = (Array.isArray(b.photo_paths) ? b.photo_paths : [])
    .filter((p: unknown) => typeof p === "string" && p.startsWith(prefix) && /^[\w/-]+\.jpg$/.test(p)).slice(0, 3);
  let photo_paths: string[] = [];
  if (wanted.length) {
    const { data: files } = await db.storage.from("photos").list(prefix.slice(0, -1), { limit: 1000 });
    const present = new Set((files ?? []).map((f) => prefix + f.name));
    photo_paths = wanted.filter((p) => present.has(p));
  }

  const { error } = await db.from("suggestions").insert({
    timeline_id: t.id, name, title, story: story || null, happened_on, date_precision, photo_paths, ip_hash: hash,
  });
  if (error) {
    console.error("suggestion insert failed", error);
    return res.status(500).json({ error: "Couldn't save your memory. Please try again." });
  }

  // Let the owner know. A mail problem never fails the visitor's submission.
  const { data: owner } = await db.auth.admin.getUserById(t.owner_id);
  if (owner?.user?.email) {
    const origin = process.env.NEXT_PUBLIC_SITE_URL || `https://${req.headers.host}`;
    const url = `${origin}/t/${t.id}?tab=memories`;
    const count = photo_paths.length;
    const lines = [
      `${name} shared a memory on ${t.title}'s timeline: “${title}”${count ? ` with ${count} ${count === 1 ? "photo" : "photos"}` : ""}.`,
      "It won't appear until you approve it.",
    ];
    await sendMail({
      to: owner.user.email,
      subject: `${name} added a memory to ${t.title}`,
      text: `${lines.join(" ")}\n\nReview it: ${url}`,
      html: emailHtml({ heading: "A new memory is waiting", paragraphs: lines, button: { label: "Review the memory", url },
        footer: "You're getting this because someone added a memory to your timeline on timelinethat.com. You can turn off \"Add a memory\" in the timeline's Page details." }),
    });
  }
  return res.status(200).json({ ok: true });
}
