import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AppBar } from "@/components/Chrome";
import { photoUrl, supabase } from "@/lib/supabase";
import { KEEPSAKE_PERKS, PACKS, slugify, type Timeline } from "@/lib/types";
import { useRequireSession } from "@/lib/useSession";

export default function Dashboard() {
  const session = useRequireSession();
  const router = useRouter();
  const [timelines, setTimelines] = useState<Timeline[] | null>(null);
  const [credits, setCredits] = useState<number | null>(null);
  const [pending, setPending] = useState<Record<string, number>>({});
  // "name": ask for a title; "buy": the free timeline is in use, so a Keepsake is needed first.
  const [step, setStep] = useState<"idle" | "name" | "buy">("idle");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const loadCredits = useCallback(async () => {
    if (!session) return 0;
    const { data } = await supabase.from("profiles").select("timeline_credits").eq("id", session.user.id).maybeSingle();
    const c = data?.timeline_credits ?? 0;
    setCredits(c);
    return c;
  }, [session]);

  useEffect(() => {
    if (!session) return;
    supabase.from("timelines").select("*").eq("owner_id", session.user.id).order("updated_at", { ascending: false })
      .then(({ data, error }) => { if (error) setError(error.message); setTimelines((data ?? []) as Timeline[]); });
    loadCredits();
    supabase.from("suggestions").select("timeline_id").then(({ data }) => {
      const counts: Record<string, number> = {};
      (data ?? []).forEach((r) => { counts[r.timeline_id] = (counts[r.timeline_id] ?? 0) + 1; });
      setPending(counts);
    });
  }, [session, loadCredits]);

  // Back from buying a Keepsake for a new timeline: wait for the credit, then ask for the name.
  const purchased = router.query.purchased === "1";
  useEffect(() => {
    if (!purchased || !session) return;
    let stop = false;
    const check = async (left: number) => {
      const c = await loadCredits();
      if (stop) return;
      if (c > 0) { setStep("name"); router.replace("/dashboard", undefined, { shallow: true }); }
      else if (left > 0) setTimeout(() => check(left - 1), 2000);
    };
    check(10);
    return () => { stop = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [purchased, session]);

  const freeUsed = !!timelines?.some((t) => !t.paid_at);
  const startNew = () => { setError(""); setStep(freeUsed && !credits ? "buy" : "name"); };

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    setError(""); setBusy("create");
    const slug = `${slugify(clean) || "timeline"}-${Math.random().toString(36).slice(2, 6)}`;
    // The free slot is used: this one starts as a Keepsake, using a credit.
    const { data, error } = freeUsed
      ? await supabase.rpc("create_keepsake_timeline", { p_title: clean, p_slug: slug }).then((r) => ({ data: r.data ? { id: r.data as string } : null, error: r.error }))
      : await supabase.from("timelines").insert({ title: clean, slug }).select("id").single();
    setBusy("");
    if (error || !data) {
      if (/free_timeline_used|no credits/.test(error?.message ?? "")) return setStep("buy");
      return setError(error?.message ?? "Couldn't create the timeline.");
    }
    router.push(`/t/${data.id}`);
  };

  const buy = async (pack: string) => {
    setBusy(pack); setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session!.access_token}` },
        body: JSON.stringify({ pack, returnTo: "dashboard" }),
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
  const [keepsake, three] = PACKS;
  return (
    <>
      <Head><title>Your timelines · Timeline That</title></Head>
      <AppBar credits={credits} />
      <div className="wrap">
        <h1>Your timelines</h1>
        <p className="sub">
          {timelines && !freeUsed
            ? "Your first timeline is free. Upgrade it to a Keepsake whenever you like."
            : `Your free timeline is in use. Each new timeline is a Keepsake ($${keepsake.price}, once).`}
          {!!credits && ` You have ${credits} Keepsake ${credits === 1 ? "credit" : "credits"} ready to use.`}
        </p>
        {error && <div className="msg" role="alert" style={{ marginBottom: 20 }}>{error}</div>}
        <div className="cards">
          {step === "name" ? (
            <form className="tcard" onSubmit={create} style={{ padding: 18, justifyContent: "center" }}>
              <label htmlFor="newtitle" style={{ marginTop: 0 }}>Who or what is it about?</label>
              <input id="newtitle" className="inp" autoFocus maxLength={120} placeholder="Grandpa Joe" value={title} onChange={(e) => setTitle(e.target.value)} />
              {freeUsed && <p className="hint">This uses 1 Keepsake credit, so it starts fully unlocked.</p>}
              <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                <button className="btn sm" disabled={!title.trim() || !!busy}>{busy === "create" ? "Creating…" : "Create"}</button>
                <button type="button" className="btn ghost sm" onClick={() => setStep("idle")}>Cancel</button>
              </div>
            </form>
          ) : step === "buy" ? (
            <div className="tcard buycard">
              <div className="eyebrow">New timeline</div>
              <h3>Your free timeline is in use</h3>
              <p>Every timeline after your first is a Keepsake, with everything unlocked:</p>
              <ul className="perks">{KEEPSAKE_PERKS.slice(0, 3).map((p) => <li key={p}>{p}</li>)}</ul>
              <button className="btn sm" disabled={!!busy} onClick={() => buy(keepsake.id)}>{busy === keepsake.id ? "Opening checkout…" : `Get a Keepsake · $${keepsake.price}`}</button>
              <button className="btn ghost sm" disabled={!!busy} onClick={() => buy(three.id)}>{busy === three.id ? "Opening checkout…" : `3 Keepsakes · $${three.price} (save $8)`}</button>
              <button className="link" onClick={() => setStep("idle")}>Cancel</button>
            </div>
          ) : (
            <button className="tcard new" onClick={startNew}>
              + New timeline
              <small>{!timelines ? "" : !freeUsed ? "Your first one is free" : credits ? "Uses 1 Keepsake credit" : `Keepsake · $${keepsake.price}`}</small>
            </button>
          )}
          {timelines?.map((t) => (
            <Link href={`/t/${t.id}`} className="tcard" key={t.id}>
              <div className="img">{t.cover_path ? <img src={photoUrl(t.cover_path)} alt="" /> : t.title.charAt(0).toUpperCase()}</div>
              <div className="body">
                <h3>{t.title}</h3>
                <div className="tags">
                  <span className={`pill${t.published ? " live" : ""}`}>{t.published ? "● Published" : "Draft"}</span>
                  {t.paid_at ? <span className="pill keep">★ Keepsake</span> : <span className="pill">Free</span>}
                  {pending[t.id] > 0 && <span className="pill credits">{pending[t.id]} new {pending[t.id] === 1 ? "memory" : "memories"}</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
        {timelines === null && <p className="hint">Loading…</p>}
      </div>
    </>
  );
}
