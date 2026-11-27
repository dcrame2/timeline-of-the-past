import Head from "next/head";
import { useRouter } from "next/router";
import { useCallback, useEffect, useState } from "react";
import { AppBar } from "@/components/Chrome";
import { supabase } from "@/lib/supabase";
import { KEEPSAKE_PERKS, PACKS } from "@/lib/types";
import { useRequireSession } from "@/lib/useSession";

export default function Billing() {
  const session = useRequireSession();
  const router = useRouter();
  const [credits, setCredits] = useState<number | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const success = router.query.success === "1";

  const refresh = useCallback(async () => {
    if (!session) return;
    const { data } = await supabase.from("profiles").select("timeline_credits").eq("id", session.user.id).maybeSingle();
    setCredits(data?.timeline_credits ?? 0);
  }, [session]);

  useEffect(() => {
    refresh();
    if (!success) return;
    // The payment confirmation can arrive a few seconds after the redirect.
    const timers = [2000, 5000, 10000].map((ms) => setTimeout(refresh, ms));
    return () => timers.forEach(clearTimeout);
  }, [refresh, success]);

  const buy = async (pack: string) => {
    setError(""); setBusy(pack);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session!.access_token}` },
        body: JSON.stringify({ pack }),
      });
      const body = await res.json();
      if (!res.ok || !body.url) throw new Error(body.error || "Couldn't start checkout.");
      window.location.href = body.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start checkout.");
      setBusy("");
    }
  };

  if (!session) return <div className="center">Loading…</div>;
  return (
    <>
      <Head><title>Keepsakes · Timeline That</title></Head>
      <AppBar credits={credits} />
      <div className="wrap">
        <h1>Keepsakes</h1>
        <p className="sub">Your first timeline is free. A Keepsake unlocks everything on a timeline, and every timeline after your first one is a Keepsake. Buy them here to use later, or from a timeline&apos;s ★ Upgrade button. You have {credits ?? "…"} {credits === 1 ? "credit" : "credits"}.</p>
        {success && <div className="msg ok" style={{ marginBottom: 20 }}>Payment received. Your credits will appear here within a few seconds.</div>}
        {error && <div className="msg" role="alert" style={{ marginBottom: 20 }}>{error}</div>}
        <ul className="perks" style={{ margin: "0 0 28px" }}>{KEEPSAKE_PERKS.map((p) => <li key={p}>{p}</li>)}</ul>
        <div className="plans two">
          {PACKS.map((p, i) => (
            <div className={`plan${i === 1 ? " best" : ""}`} key={p.id}>
              <h4>{p.name}</h4>
              <div className="amt">${p.price} {p.note && <small>{p.note}</small>}</div>
              <ul><li>{p.credits === 1 ? "Upgrades 1 timeline" : `Upgrades ${p.credits} timelines`}</li><li>One-time payment</li><li>Credits never expire</li></ul>
              <button className={`btn sm${i === 1 ? "" : " ghost"}`} disabled={!!busy} onClick={() => buy(p.id)}>
                {busy === p.id ? "Opening checkout…" : "Buy"}
              </button>
            </div>
          ))}
        </div>
        <p className="hint">Payments are handled by Stripe. We never see your card details.</p>
      </div>
    </>
  );
}
