import { createHash, createHmac, timingSafeEqual } from "crypto";
import type { NextApiRequest } from "next";
import { createClient } from "@supabase/supabase-js";

/** Credits per pack, and the Stripe price for each. Server-side only. */
export const PACK_PRICES: Record<string, { credits: number; price: string | undefined }> = {
  keepsake: { credits: 1, price: process.env.STRIPE_PRICE_KEEPSAKE },
  family: { credits: 3, price: process.env.STRIPE_PRICE_FAMILY },
};

export const anonClient = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** Bypasses row-level security. Only for trusted server code: always filter by what the caller may see. */
export const serviceClient = () => {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
};

/** The signed-in user behind a request's Bearer token, or null. */
export async function requestUser(req: NextApiRequest) {
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  if (!token) return null;
  const { data, error } = await anonClient().auth.getUser(token);
  return error ? null : data.user;
}

const secret = () => process.env.SUPABASE_SERVICE_ROLE_KEY || "";

/** A one-way, salted fingerprint of the visitor's IP, used only for rate limiting. */
export function ipHash(req: NextApiRequest) {
  const ip = String(req.headers["x-nf-client-connection-ip"] || req.headers["x-forwarded-for"] || req.socket.remoteAddress || "")
    .split(",")[0].trim();
  return createHash("sha256").update(secret() + ":ip:" + ip).digest("hex").slice(0, 32);
}

/** Cookie that remembers a visitor typed the right password. Changes if the owner changes the password. */
export const unlockCookieName = (timelineId: string) => `tlu_${timelineId.replace(/-/g, "").slice(0, 16)}`;
export function unlockToken(timelineId: string, passwordHash: string) {
  return createHmac("sha256", secret()).update(timelineId + ":" + passwordHash).digest("base64url");
}
export function tokenMatches(given: string | undefined, expected: string) {
  if (!given) return false;
  const a = Buffer.from(given), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Can a visitor see this published timeline right now? */
export async function visitorCanView(
  db: ReturnType<typeof serviceClient>, timeline: { id: string; has_password?: boolean },
  cookies: Partial<Record<string, string>>
) {
  if (!timeline.has_password) return true;
  const { data } = await db.from("timeline_secrets").select("password_hash").eq("timeline_id", timeline.id).maybeSingle();
  if (!data) return true;
  return tokenMatches(cookies[unlockCookieName(timeline.id)], unlockToken(timeline.id, data.password_hash));
}
