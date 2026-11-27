import { createClient } from "@supabase/supabase-js";

/** Credits per pack, and the Stripe price for each. Server-side only. */
export const PACK_PRICES: Record<string, { credits: number; price: string }> = {
  one: { credits: 1, price: process.env.STRIPE_PRICE_ONE || "price_1P5DoHFfppxn1GWhROv4Asyp" },
  three: { credits: 3, price: process.env.STRIPE_PRICE_THREE || "price_1P5Gu1Ffppxn1GWhfEqCLmJ3" },
  five: { credits: 5, price: process.env.STRIPE_PRICE_FIVE || "price_1P5GuOFfppxn1GWhrncnOEHs" },
};

export const anonClient = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** Bypasses row-level security. Only for trusted server code such as the Stripe webhook. */
export const serviceClient = () => {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
};
