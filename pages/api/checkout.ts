import type { NextApiRequest, NextApiResponse } from "next";
import Stripe from "stripe";
import { anonClient, PACK_PRICES } from "@/lib/server";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }
  // Who is buying comes from the verified sign-in token, never from the request body.
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  const { data, error } = await anonClient().auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: "Please sign in again." });

  const pack = PACK_PRICES[String(req.body?.pack)];
  if (!pack) return res.status(400).json({ error: "Unknown pack." });

  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
    const origin = process.env.NEXT_PUBLIC_SITE_URL || req.headers.origin || `http://${req.headers.host}`;
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [{ price: pack.price, quantity: 1 }],
      client_reference_id: data.user.id,
      customer_email: data.user.email,
      metadata: { user_id: data.user.id, pack: String(req.body.pack) },
      success_url: `${origin}/billing?success=1`,
      cancel_url: `${origin}/billing`,
    });
    return res.status(200).json({ url: session.url });
  } catch (err) {
    console.error("checkout failed", err);
    return res.status(500).json({ error: "Couldn't start checkout. Please try again." });
  }
}
