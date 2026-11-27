import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState, type FormEvent } from "react";
import SuggestMemory from "@/components/SuggestMemory";
import TimelineView from "@/components/TimelineView";
import { serviceClient, visitorCanView } from "@/lib/server";
import { photoUrl } from "@/lib/supabase";
import type { Moment, Photo, Timeline } from "@/lib/types";

type Props =
  | { locked: true; slug: string; title: string }
  | { locked: false; timeline: Timeline; moments: Moment[]; photos: Photo[]; keepsake: boolean; suggestions: boolean; owner: string };

export const getServerSideProps: GetServerSideProps<Props> = async ({ params, req, res }) => {
  const slug = String(params?.slug ?? "").toLowerCase();
  const db = serviceClient();
  // The service key bypasses row-level security, so this page decides visibility itself: published only, and
  // password-protected pages only for visitors holding a valid unlock cookie.
  const { data: timeline } = await db.from("timelines").select("*").eq("slug", slug).eq("published", true).maybeSingle();
  if (!timeline) return { notFound: true };

  if (timeline.has_password) res.setHeader("Cache-Control", "private, no-store");
  else res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=300");

  if (!(await visitorCanView(db, timeline, req.cookies))) {
    return { props: { locked: true, slug, title: timeline.title } };
  }
  const [m, p, owner] = await Promise.all([
    db.from("moments").select("*").eq("timeline_id", timeline.id).order("position"),
    db.from("photos").select("*").eq("timeline_id", timeline.id).order("position"),
    db.from("profiles").select("display_name").eq("id", timeline.owner_id).maybeSingle(),
  ]);
  const keepsake = !!timeline.paid_at;
  return {
    props: {
      locked: false, timeline: timeline as Timeline, moments: (m.data ?? []) as Moment[], photos: (p.data ?? []) as Photo[],
      keepsake, suggestions: keepsake && timeline.allow_suggestions, owner: owner.data?.display_name?.split(" ")[0] || "The family",
    },
  };
};

export default function PublicTimeline(props: Props) {
  if (props.locked) return <Locked slug={props.slug} title={props.title} />;
  const { timeline, moments, photos, keepsake, suggestions, owner } = props;
  const image = timeline.cover_path ?? photos[0]?.storage_path;
  const description = timeline.intro?.slice(0, 160) || `${timeline.title}: a timeline in photos and moments.`;
  return (
    <>
      <Head>
        <title>{timeline.title}</title>
        <meta name="robots" content="noindex" />
        <meta name="description" content={description} />
        <meta property="og:title" content={timeline.title} />
        <meta property="og:description" content={description} />
        {image && !timeline.has_password && <meta property="og:image" content={photoUrl(image)} />}
        <meta name="twitter:card" content={image ? "summary_large_image" : "summary"} />
      </Head>
      <TimelineView timeline={timeline} moments={moments} photos={photos} full />
      {suggestions && <SuggestMemory timelineId={timeline.id} ownerLabel={owner} />}
      {!keepsake && <Link href="/" className="madewith">Made with timeline<i>that</i></Link>}
    </>
  );
}

function Locked({ slug, title }: { slug: string; title: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    const res = await fetch("/api/unlock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, password }) });
    if (res.ok) return router.replace(router.asPath);
    setError((await res.json()).error || "That password isn't right.");
    setBusy(false);
  };
  return (
    <>
      <Head><title>{title}</title><meta name="robots" content="noindex" /></Head>
      <form className="auth" onSubmit={submit}>
        <h1>{title}</h1>
        <p>This timeline is private. Enter the password you were given to open it.</p>
        <label htmlFor="pw">Password</label>
        <input id="pw" className="inp" type="password" required autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <div className="msg" role="alert">{error}</div>}
        <button className="btn" disabled={busy}>{busy ? "Checking…" : "Open timeline"}</button>
      </form>
    </>
  );
}
