import { useEffect, useRef, useState } from "react";
import { photoRows, tileStyle } from "@/lib/photoLayout";
import { photoUrl } from "@/lib/supabase";
import {
  designStyle, formatMomentDate, normalizeDesign, sortMoments,
  type Moment, type Photo, type Timeline,
} from "@/lib/types";

type Props = {
  timeline: Pick<Timeline, "title" | "subtitle" | "intro" | "cover_path" | "template" | "design">;
  moments: Moment[];
  photos: (Photo & { src?: string })[];
  /** Full-page rendering (the public page) rather than an editor preview. */
  full?: boolean;
  /** Cover image URL when it isn't in storage (the example timeline). */
  coverSrc?: string;
};

export default function TimelineView({ timeline, moments, photos, full, coverSrc }: Props) {
  const design = normalizeDesign(timeline.design);
  const ordered = sortMoments(moments, design.order);
  const root = useRef<HTMLDivElement>(null);

  // Moments are visible by default (no JavaScript, slow connections). Once this runs,
  // the ones below the fold are hidden and animate in as they scroll into view.
  const [reveal, setReveal] = useState(false);
  const firstRun = useRef(true);
  const key = ordered.map((m) => m.id).join() + timeline.template + design.anim;
  useEffect(() => {
    const el = root.current;
    const first = firstRun.current;
    firstRun.current = false;
    if (!el || design.anim === "off" || typeof IntersectionObserver === "undefined") return setReveal(false);
    const items = Array.from(el.querySelectorAll<HTMLElement>(".m"));
    items.forEach((i) => {
      i.classList.remove("in", "now");
      // On first load of a full page, what is already on screen stays put rather than flickering.
      if (first && full && i.getBoundingClientRect().top < window.innerHeight) i.classList.add("in", "now");
    });
    setReveal(true);
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      }),
      { threshold: 0, rootMargin: "0px 0px 80px 0px" }
    );
    items.filter((i) => !i.classList.contains("in")).forEach((i) => io.observe(i));
    return () => io.disconnect();
  }, [key, design.anim, full]);

  return (
    <div
      ref={root}
      className={`tl ${timeline.template}${full ? " full" : ""}${reveal ? " reveal" : ""}`}
      data-mode={design.mode}
      data-anim={design.anim}
      style={designStyle(design)}
    >
      <div className="col">
        <header>
          {(coverSrc || timeline.cover_path) && <img className="cover" src={coverSrc ?? photoUrl(timeline.cover_path!)} alt="" />}
          <h1>{timeline.title}</h1>
          {timeline.subtitle && <div className="yrs">{timeline.subtitle}</div>}
          {timeline.intro && <p className="intro">{timeline.intro}</p>}
        </header>
        <div className="ms">
          {ordered.map((m) => {
            const pics = photos.filter((p) => p.moment_id === m.id).sort((a, b) => a.position - b.position);
            const date = formatMomentDate(m);
            return (
              <article className="m" key={m.id}>
                {date && <time>{date}</time>}
                {m.title && <h3>{m.title}</h3>}
                {m.story && <p>{m.story}</p>}
                {m.contributor && <span className="by">Shared by {m.contributor}</span>}
                {pics.length > 0 && (
                  <div className="pics">
                    {photoRows(pics).map((row, r) => (
                      <div className="prow" key={r}>
                        {row.map((p) => (
                          <div className="ph" key={p.id} style={tileStyle(p, row.length === 1)}>
                            <img src={p.src ?? photoUrl(p.storage_path)} alt={p.caption ?? m.title} loading="lazy" />
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
          {ordered.length === 0 && <p className="empty">Moments you add will show up here.</p>}
        </div>
      </div>
    </div>
  );
}
