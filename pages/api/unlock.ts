import type { NextApiRequest, NextApiResponse } from "next";
import { serviceClient, unlockCookieName, unlockToken } from "@/lib/server";

/** Check a password for a protected timeline and remember the visitor for 30 days. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).end();
  const db = serviceClient();
  const { data: t } = await db.from("timelines").select("id, published, has_password").eq("slug", String(req.body?.slug ?? "").toLowerCase()).maybeSingle();
  if (!t || !t.published) return res.status(404).json({ error: "Timeline not found." });

  // Slow down guessing a little.
  await new Promise((r) => setTimeout(r, 400));
  const { data: ok } = await db.rpc("check_timeline_password", { p_timeline: t.id, p_password: String(req.body?.password ?? "") });
  if (!ok) return res.status(401).json({ error: "That password isn't right." });

  const { data: secret } = await db.from("timeline_secrets").select("password_hash").eq("timeline_id", t.id).single();
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${unlockCookieName(t.id)}=${unlockToken(t.id, secret!.password_hash)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}`);
  return res.status(200).json({ ok: true });
}
