import { createHash } from "crypto";
import type { NextApiRequest, NextApiResponse } from "next";
import { emailHtml, sendMail } from "@/lib/mail";
import { anonClient, ipHash, serviceClient } from "@/lib/server";

/**
 * Email a password-reset link through Mailgun. Always answers the same way, so it can't be used to
 * find out who has an account. Limited to 3 per email address and 10 per visitor each hour.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).end();
  const email = String(req.body?.email ?? "").trim().toLowerCase();
  const reply = () => res.status(200).json({ ok: true });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return reply();

  const db = serviceClient();
  const target = createHash("sha256").update("reset:" + email).digest("hex");
  const ip = ipHash(req);
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const [{ count: perEmail }, { count: perIp }] = await Promise.all([
    db.from("mail_log").select("id", { count: "exact", head: true }).eq("kind", "reset").eq("target_hash", target).gte("created_at", since),
    db.from("mail_log").select("id", { count: "exact", head: true }).eq("kind", "reset").eq("ip_hash", ip).gte("created_at", since),
  ]);
  if ((perEmail ?? 0) >= 3 || (perIp ?? 0) >= 10) return reply();
  await db.from("mail_log").insert({ kind: "reset", target_hash: target, ip_hash: ip });

  const origin = process.env.NEXT_PUBLIC_SITE_URL || req.headers.origin || `https://${req.headers.host}`;
  const { data, error } = await db.auth.admin.generateLink({ type: "recovery", email, options: { redirectTo: `${origin}/login` } });
  if (error || !data?.properties?.action_link) return reply(); // no such account, or Supabase refused: same answer

  const url = data.properties.action_link;
  const sent = await sendMail({
    to: email,
    subject: "Reset your Timeline That password",
    text: `Someone asked to reset the password for your Timeline That account. If that was you, open this link to choose a new one (it expires in an hour):\n\n${url}\n\nIf it wasn't you, you can ignore this email.`,
    html: emailHtml({
      heading: "Reset your password",
      paragraphs: [
        "Someone asked to reset the password for your Timeline That account. If that was you, choose a new one below. The link expires in an hour.",
        "If it wasn't you, you can ignore this email.",
      ],
      button: { label: "Choose a new password", url },
    }),
  });
  // If Mailgun can't send (for example the account is paused), fall back to Supabase's built-in email.
  if (!sent && process.env.MAILGUN_TEST_MODE !== "1") {
    await anonClient().auth.resetPasswordForEmail(email, { redirectTo: `${origin}/login` });
  }
  return reply();
}
