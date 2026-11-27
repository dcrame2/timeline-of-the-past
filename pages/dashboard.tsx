import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState, type FormEvent } from "react";
import { AppBar } from "@/components/Chrome";
import { photoUrl, supabase } from "@/lib/supabase";
import { slugify, type Timeline } from "@/lib/types";
import { useRequireSession } from "@/lib/useSession";

export default function Dashboard() {
  const session = useRequireSession();
  const router = useRouter();
  const [timelines, setTimelines] = useState<Timeline[] | null>(null);
  const [credits, setCredits] = useState<number | null>(null);
  const [pending, setPending] = useState<Record<string, number>>({});
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!session) return;
    supabase.from("timelines").select("*").eq("owner_id", session.user.id).order("updated_at", { ascending: false })
      .then(({ data, error }) => { if (error) setError(error.message); setTimelines((data ?? []) as Timeline[]); });
    supabase.from("profiles").select("timeline_credits").eq("id", session.user.id).maybeSingle()
      .then(({ data }) => setCredits(data?.timeline_credits ?? 0));
    supabase.from("suggestions").select("timeline_id").then(({ data }) => {
      const counts: Record<string, number> = {};
      (data ?? []).forEach((r) => { counts[r.timeline_id] = (counts[r.timeline_id] ?? 0) + 1; });
      setPending(counts);
    });
  }, [session]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    setError("");
    const slug = `${slugify(clean) || "timeline"}-${Math.random().toString(36).slice(2, 6)}`;
    const { data, error } = await supabase.from("timelines").insert({ title: clean, slug }).select("id").single();
    if (error) return setError(error.message);
    router.push(`/t/${data.id}`);
  };

  if (!session) return <div className="center">Loading…</div>;
  return (
    <>
      <Head><title>Your timelines · Timeline That</title></Head>
      <AppBar credits={credits} />
      <div className="wrap">
        <h1>Your timelines</h1>
        <p className="sub">Every timeline is free to build and share. Make the special ones a Keepsake.</p>
        {error && <div className="msg" role="alert" style={{ marginBottom: 20 }}>{error}</div>}
        <div className="cards">
          {creating ? (
            <form className="tcard" onSubmit={create} style={{ padding: 18, justifyContent: "center" }}>
              <label htmlFor="newtitle" style={{ marginTop: 0 }}>Who or what is it about?</label>
              <input id="newtitle" className="inp" autoFocus maxLength={120} placeholder="Grandpa Joe" value={title} onChange={(e) => setTitle(e.target.value)} />
              <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                <button className="btn sm" disabled={!title.trim()}>Create</button>
                <button type="button" className="btn ghost sm" onClick={() => setCreating(false)}>Cancel</button>
              </div>
            </form>
          ) : (
            <button className="tcard new" onClick={() => setCreating(true)}>+ New timeline</button>
          )}
          {timelines?.map((t) => (
            <Link href={`/t/${t.id}`} className="tcard" key={t.id}>
              <div className="img">{t.cover_path ? <img src={photoUrl(t.cover_path)} alt="" /> : t.title.charAt(0).toUpperCase()}</div>
              <div className="body">
                <h3>{t.title}</h3>
                <div className="tags">
                  <span className={`pill${t.published ? " live" : ""}`}>{t.published ? "● Published" : "Draft"}</span>
                  {t.paid_at && <span className="pill keep">★ Keepsake</span>}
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
