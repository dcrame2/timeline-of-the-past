import type { NextApiRequest, NextApiResponse } from "next";
import Stripe from "stripe";
import { PACK_PRICES, serviceClient } from "@/lib/server";

// Stripe signs the raw body, so Next must not parse it.
export const config = { api: { bodyParser: false } };

async function rawBody(req: NextApiRequest): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await rawBody(req), req.headers["stripe-signature"] as string, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return res.status(400).send("Bad signature");
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const pack = PACK_PRICES[session.metadata?.pack ?? ""];
    const userId = session.metadata?.user_id;
    if (session.payment_status === "paid" && pack && userId) {
      // grant_purchase records the Stripe session id, so a repeated delivery adds nothing.
      const db = serviceClient();
      const { data: isNew, error } = await db.rpc("grant_purchase", {
        p_user: userId, p_session: session.id, p_credits: pack.credits, p_amount_cents: session.amount_total ?? 0,
      });
      if (error) {
        console.error("grant_purchase failed", error);
        return res.status(500).send("Could not grant credits"); // Stripe will retry
      }
      // Bought from a timeline's Upgrade button: use one credit on it right away. If this fails the credit
      // stays on the account and the owner can apply it from the editor.
      const timelineId = session.metadata?.timeline_id;
      if (isNew && timelineId) {
        const up = await db.rpc("upgrade_timeline_for", { p_user: userId, p_timeline: timelineId });
        if (up.error) console.error("upgrade after purchase failed", up.error);
      }
    }
  }
  return res.status(200).json({ received: true });
}
