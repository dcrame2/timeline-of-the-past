import type { NextApiRequest, NextApiResponse } from "next";
import Stripe from "stripe";
import { PACK_PRICES, requestUser, serviceClient } from "@/lib/server";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  // Who is buying comes from the verified sign-in token, never from the request body.
  const user = await requestUser(req);
  if (!user) return res.status(401).json({ error: "Please sign in again." });

  const packId = String(req.body?.pack);
  const pack = PACK_PRICES[packId];
  if (!pack?.price) return res.status(400).json({ error: "Unknown pack." });

  // Optional: the timeline to upgrade straight after payment. It must be the buyer's own.
  let timelineId: string | null = null;
  if (req.body?.timelineId) {
    const { data } = await serviceClient().from("timelines").select("id, owner_id, paid_at").eq("id", String(req.body.timelineId)).maybeSingle();
    if (!data || data.owner_id !== user.id) return res.status(404).json({ error: "Timeline not found." });
    if (data.paid_at) return res.status(400).json({ error: "This timeline is already a Keepsake." });
    timelineId = data.id;
  }

  const fromDashboard = req.body?.returnTo === "dashboard";
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
    const origin = process.env.NEXT_PUBLIC_SITE_URL || req.headers.origin || `http://${req.headers.host}`;
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ price: pack.price, quantity: 1 }],
      client_reference_id: user.id,
      customer_email: user.email,
      metadata: { user_id: user.id, pack: packId, ...(timelineId ? { timeline_id: timelineId } : {}) },
      success_url: timelineId ? `${origin}/t/${timelineId}?upgraded=1` : fromDashboard ? `${origin}/dashboard?purchased=1` : `${origin}/billing?success=1`,
      cancel_url: timelineId ? `${origin}/t/${timelineId}` : fromDashboard ? `${origin}/dashboard` : `${origin}/billing`,
    });
    return res.status(200).json({ url: session.url });
  } catch (err) {
    console.error("checkout failed", err);
    return res.status(500).json({ error: "Couldn't start checkout. Please try again." });
  }
}
