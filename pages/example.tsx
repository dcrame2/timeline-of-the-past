import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import TimelineView from "@/components/TimelineView";
import { demoCover, demoMoments, demoPhotos, demoTimeline } from "@/lib/demo";
import { TEMPLATES, type TemplateId } from "@/lib/types";

/** The example timeline, full size, with a bar to switch template and theme. */
export default function Example() {
  const router = useRouter();
  const t = (TEMPLATES.find((x) => x.id === router.query.t)?.id ?? "storybook") as TemplateId;
  const mode = router.query.mode === "dark" ? "dark" : "light";
  const go = (next: { t?: string; mode?: string }) =>
    router.replace({ pathname: "/example", query: { t, mode, ...next } }, undefined, { shallow: true, scroll: false });

  return (
    <>
      <Head>
        <title>Example timeline · Timeline That</title>
        <meta name="description" content="See what a Timeline That page looks like, in all five templates." />
      </Head>
      <Link href="/#templates" className="exback">
        <span aria-hidden>←</span> Back<span className="long"> to Timeline That</span>
      </Link>
      <TimelineView key={t + mode} timeline={demoTimeline(t, mode)} moments={demoMoments} photos={demoPhotos} coverSrc={demoCover} full />
      <div className="exbar">
        <Link href="/" className="logo">timeline<i>that</i></Link>
        <div className="chips">
          {TEMPLATES.map((x) => <button key={x.id} className={x.id === t ? "on" : ""} onClick={() => go({ t: x.id })}>{x.name}</button>)}
        </div>
        <div className="seg">
          <button className={mode === "light" ? "on" : ""} onClick={() => go({ mode: "light" })}>Light</button>
          <button className={mode === "dark" ? "on" : ""} onClick={() => go({ mode: "dark" })}>Dark</button>
        </div>
        <Link href="/login?mode=signup" className="btn sm">Make your own</Link>
      </div>
    </>
  );
}
