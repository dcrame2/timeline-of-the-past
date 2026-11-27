import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/components/Chrome";
import TimelineView from "@/components/TimelineView";
import { demoMoments, demoPhotos, demoTimeline } from "@/lib/demo";
import { PACKS, TEMPLATES } from "@/lib/types";

const polaroids = [
  { cap: "1962, the farm", w: 190, h: 210, a: "#D9B38C", b: "#8C5A3C", style: { left: "4%", top: "8%", rotate: "-6deg" } },
  { cap: "Wedding day", w: 200, h: 170, a: "#B9C7B0", b: "#5E7A64", style: { right: "2%", top: 0, rotate: "5deg" } },
  { cap: "80th birthday", w: 230, h: 190, a: "#F6C29C", b: "#F27B35", style: { left: "38%", bottom: 0, rotate: "2deg" } },
];

export default function Home() {
  const [mode, setMode] = useState<"light" | "dark">("light");
  return (
    <>
      <Head>
        <title>Timeline That — their whole story on one beautiful page</title>
        <meta
          name="description"
          content="Gather photos and moments into a timeline you can share with a link. For a grandparent, a baby's first year, a best friend, a pet."
        />
      </Head>
      <div className="nav">
        <Logo />
        <div className="links">
          <a href="#templates">Templates</a>
          <a href="#pricing">Pricing</a>
          <Link href="/login">Sign in</Link>
          <Link href="/login?mode=signup" className="btn sm">Start a timeline</Link>
        </div>
      </div>

      <div className="hero">
        <div>
          <div className="eyebrow">A page for the people you love</div>
          <h1>Their whole story, on <em>one beautiful page.</em></h1>
          <p>
            Gather the photos and the moments that go with them into a timeline you can share with a link. For a
            grandpa turning 80, a baby&apos;s first year, a best friend, a dog.
          </p>
          <div className="cta">
            <Link href="/login?mode=signup" className="btn">Start a timeline, free</Link>
            <a href="#templates" className="btn ghost">See the templates</a>
          </div>
          <small>Build it for free. Pay once when you&apos;re ready to share it.</small>
        </div>
        <div className="stack" aria-hidden>
          {polaroids.map((p, i) => (
            <div className="pol" key={p.cap} style={{ ...p.style, ["--i" as string]: i }}>
              <div className="ph" style={{ width: p.w, height: p.h, ["--a" as string]: p.a, ["--b" as string]: p.b }} />
              <span>{p.cap}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="how">
        <div className="in">
          <div><div className="n">1</div><h3>Add the moments</h3><p>A date, a few words, a handful of photos. Drop in phone pictures straight from your camera roll.</p></div>
          <div><div className="n">2</div><h3>Make it theirs</h3><p>Pick a template, then choose any colours, fonts and photo style while you watch the page change.</p></div>
          <div><div className="n">3</div><h3>Share one link</h3><p>Send it to the family group chat or put it on screen at the party. No app, no account to view.</p></div>
        </div>
      </div>

      <div className="mk-templates" id="templates">
        <h2>Five templates, each in light or dark</h2>
        <p>The same timeline in all five. Every colour and font can be changed.</p>
        <div className="seg" style={{ width: 200, margin: "0 auto 24px" }}>
          <button className={mode === "light" ? "on" : ""} onClick={() => setMode("light")}>Light</button>
          <button className={mode === "dark" ? "on" : ""} onClick={() => setMode("dark")}>Dark</button>
        </div>
        <div className="five">
          {TEMPLATES.map((t) => (
            <figure key={t.id}>
              <div className="win">
                <TimelineView timeline={demoTimeline(t.id, mode)} moments={demoMoments} photos={demoPhotos} />
              </div>
              <figcaption><b>{t.name}</b><span>{t.blurb}</span></figcaption>
            </figure>
          ))}
        </div>
      </div>

      <div className="how">
        <div className="price" id="pricing">
          <h2>Pay once per timeline</h2>
          <p>No subscription. Building and previewing is free.</p>
          <div className="plans">
            {PACKS.map((p, i) => (
              <div className={`plan${i === 1 ? " best" : ""}`} key={p.id}>
                <h4>{p.name}</h4>
                <div className="amt">${p.price} {p.note && <small>{p.note}</small>}</div>
                <ul>
                  <li>Unlimited moments and photos</li>
                  <li>Every template, fully customisable</li>
                  <li>A link you can share with anyone</li>
                </ul>
                <Link href="/login?mode=signup" className={`btn sm${i === 1 ? "" : " ghost"}`}>Get started</Link>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="foot">© {new Date().getFullYear()} Timeline That</div>
    </>
  );
}
