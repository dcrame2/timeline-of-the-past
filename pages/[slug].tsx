import type { GetServerSideProps } from "next";
import Head from "next/head";
import Link from "next/link";
import TimelineView from "@/components/TimelineView";
import { anonClient } from "@/lib/server";
import { photoUrl } from "@/lib/supabase";
import type { Moment, Photo, Timeline } from "@/lib/types";

type Props = { timeline: Timeline; moments: Moment[]; photos: Photo[] };

export const getServerSideProps: GetServerSideProps<Props> = async ({ params, res }) => {
  const slug = String(params?.slug ?? "").toLowerCase();
  const db = anonClient();
  // The anonymous role can only read published timelines, so drafts are simply not found.
  const { data: timeline } = await db.from("timelines").select("*").eq("slug", slug).eq("published", true).maybeSingle();
  if (!timeline) return { notFound: true };
  const [m, p] = await Promise.all([
    db.from("moments").select("*").eq("timeline_id", timeline.id).order("position"),
    db.from("photos").select("*").eq("timeline_id", timeline.id).order("position"),
  ]);
  res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=300");
  return { props: { timeline: timeline as Timeline, moments: (m.data ?? []) as Moment[], photos: (p.data ?? []) as Photo[] } };
};

export default function PublicTimeline({ timeline, moments, photos }: Props) {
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
        {image && <meta property="og:image" content={photoUrl(image)} />}
        <meta name="twitter:card" content={image ? "summary_large_image" : "summary"} />
      </Head>
      <TimelineView timeline={timeline} moments={moments} photos={photos} full />
      <Link href="/" className="madewith">Made with timeline<i>that</i></Link>
    </>
  );
}
