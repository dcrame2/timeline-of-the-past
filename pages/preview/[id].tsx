import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import TimelineView from "@/components/TimelineView";
import { loadTimeline, type Loaded } from "@/lib/data";
import { useRequireSession } from "@/lib/useSession";

/** Full-size preview of a timeline for its owner, published or not. */
export default function Preview() {
  const session = useRequireSession();
  const router = useRouter();
  const id = typeof router.query.id === "string" ? router.query.id : null;
  const [data, setData] = useState<Loaded | null | undefined>(undefined);

  useEffect(() => {
    if (session && id) loadTimeline(id).then(setData);
  }, [session, id]);

  if (data === null) return <div className="center">That timeline doesn&apos;t exist.</div>;
  if (!data) return <div className="center">Loading…</div>;
  return (
    <>
      <Head><title>{`Preview · ${data.timeline.title}`}</title></Head>
      <TimelineView {...data} full />
      <Link href={`/t/${id}`} className="madewith">Preview · <i>back to editing</i></Link>
    </>
  );
}
