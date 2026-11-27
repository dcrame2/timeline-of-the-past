import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { KEEPSAKE_PERKS, PACKS } from "@/lib/types";

type Props = {
  timelineId: string; credits: number; accessToken: string; reason?: string;
  onClose: () => void; onUpgraded: () => void;
};

/** Explains Keepsake and upgrades a timeline: with a credit the user already has, or by paying. */
export default function UpgradeDialog({ timelineId, credits, accessToken, reason, onClose, onUpgraded }: Props) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const useCredit = async () => {
    setBusy("credit"); setError("");
    const { error } = await supabase.rpc("upgrade_timeline", { p_timeline: timelineId });
    if (error) { setError(error.message); setBusy(""); return; }
    onUpgraded();
  };
  const pay = async (pack: string) => {
    setBusy(pack); setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ pack, timelineId }),
      });
      const body = await res.json();
      if (!res.ok || !body.url) throw new Error(body.error || "Couldn't start checkout.");
      window.location.href = body.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start checkout.");
      setBusy("");
    }
  };
  const [keepsake, family] = PACKS;

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Make it a Keepsake" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet upgrade">
        <button className="close" aria-label="Close" onClick={onClose}>×</button>
        <div className="eyebrow">Keepsake</div>
        <h2>Make it a Keepsake</h2>
        {reason && <p className="lead why">{reason}</p>}
        <p className="lead">One payment unlocks this timeline for good.</p>
        <ul className="perks">{KEEPSAKE_PERKS.map((p) => <li key={p}>{p}</li>)}</ul>
        {error && <div className="msg" role="alert">{error}</div>}
        {credits > 0 ? (
          <button className="btn wide" disabled={!!busy} onClick={useCredit}>
            {busy === "credit" ? "Upgrading…" : `Use 1 of your ${credits} ${credits === 1 ? "credit" : "credits"}`}
          </button>
        ) : (
          <>
            <button className="btn wide" disabled={!!busy} onClick={() => pay(keepsake.id)}>
              {busy === keepsake.id ? "Opening checkout…" : `Upgrade for $${keepsake.price}`}
            </button>
            <button className="btn ghost wide" disabled={!!busy} onClick={() => pay(family.id)}>
              {busy === family.id ? "Opening checkout…" : `3 Keepsakes for $${family.price} (save $8)`}
            </button>
            <p className="hint" style={{ textAlign: "center" }}>One-time payment through Stripe, no subscription. With 3 Keepsakes, this timeline is upgraded and you keep 2 for new timelines.</p>
          </>
        )}
      </div>
    </div>
  );
}
