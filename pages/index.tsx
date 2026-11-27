import Head from "next/head";
import Link from "next/link";
import { useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/Site";
import TimelineView from "@/components/TimelineView";
import { demoMoments, demoPhotos, demoTimeline } from "@/lib/demo";
import { STOCK, stock } from "@/lib/stock";
import { FREE_PHOTO_LIMIT, KEEPSAKE_PERKS, TEMPLATES } from "@/lib/types";

const polaroids = [
  { id: STOCK.weddingCouple, cap: "Wedding day, 1969", cls: "p1" },
  { id: STOCK.babyScale, cap: "Day one", cls: "p2" },
  { id: STOCK.corgi, cap: "Biscuit, age 3", cls: "p3" },
  { id: STOCK.birthdayCake, cap: "80 candles", cls: "p4" },
];

const madeFor = [
  { id: STOCK.grandmaHug, title: "Grandparents", text: "A life story for a 90th birthday, told in their own photos." },
  { id: STOCK.newborn, title: "New babies", text: "The first year, month by month, ready for the family group chat." },
  { id: STOCK.dogPark, title: "Pets", text: "Every good dog deserves a timeline. Cats too, probably." },
  { id: STOCK.coupleBalloons, title: "Couples", text: "Anniversaries, trips and all the ordinary days in between." },
  { id: STOCK.friends, title: "Best friends", text: "Twenty years of friendship for a birthday nobody will forget." },
  { id: STOCK.framedPortrait, title: "Remembrance", text: "A gentle place to celebrate a life well lived, to share at the service." },
];

const features = [
  ["Phone-friendly", "Every timeline looks right on a phone, a laptop or the TV at the party."],
  ["Your colours, your fonts", "Pick any colour, pair headings with body text, round the photos or keep them square."],
  ["Oldest or newest first", "Tell the story from the beginning, or start with today and look back."],
  ["Photos that just work", "Drop in pictures from your camera roll. We resize them for you before they upload."],
  ["Memories from everyone", "Family and friends can add their own stories and photos. You approve each one first."],
  ["Private by default", "Only people with the link can see it, search engines are asked to stay away, and Keepsakes can add a password."],
];

const faqs = [
  ["Do people need an account to see it?", "No. Anyone with the link can open it on any device, no app or sign-up needed."],
  ["Who can see my timeline?", "Only people you send the link to. Timelines aren't listed anywhere, we ask search engines not to index them, and you can unpublish at any time. Keepsakes can also add a password."],
  ["Can family add their own memories?", "Yes, on a Keepsake. Visitors tap \"Add a memory\", write a few lines and add up to three photos. It waits in your Memories inbox until you approve it."],
  ["How many photos can I add?", "Free timelines hold 25 photos. A Keepsake has no total limit, with up to 12 photos per moment."],
  ["What does it cost?", "Your first timeline is free, with up to 25 photos and a small badge. To unlock everything, or to make more than one, each timeline is a Keepsake: $19 once, or 3 for $49. There's no subscription."],
  ["What's a Keepsake?", "An upgrade for one timeline, paid once. It removes the photo limit and the badge, and adds memories from family, a password and your own web address. Every timeline after your free one is a Keepsake."],
  ["Can I change it after it's published?", "Yes. Edit the moments, photos or design whenever you like and the shared page updates when you save."],
  ["Can I make one for someone who has passed away?", "Yes, and many people do. The calmer templates with animation turned down work well for a service or a remembrance page."],
];

export default function Home() {
  const [mode, setMode] = useState<"light" | "dark">("light");
  return (
    <>
      <Head>
        <title>Timeline That: their whole story on one beautiful page</title>
        <meta name="description" content="Turn photos and memories into a beautiful timeline you can share with a link. For grandparents, new babies, pets, couples and the people worth remembering." />
        <meta property="og:title" content="Timeline That" />
        <meta property="og:description" content="Their whole story, on one beautiful page." />
        <meta property="og:image" content={stock(STOCK.weddingCouple, 1200, 630)} />
      </Head>
      <SiteHeader />

      <section className="hero">
        <div>
          <div className="eyebrow">A page for the people you love</div>
          <h1>Their whole story, on <em>one beautiful page.</em></h1>
          <p>Gather the photos and the moments that go with them into a timeline you can share with a link. For a grandpa turning 80, a baby&apos;s first year, a best friend, a dog.</p>
          <div className="cta">
            <Link href="/login?mode=signup" className="btn">Start a timeline, free</Link>
            <Link href="/example" className="btn ghost">See an example</Link>
          </div>
          <small>Your first timeline is free. No card needed.</small>
        </div>
        <div className="stack" aria-hidden>
          {polaroids.map((p, i) => (
            <div className={`pol ${p.cls}`} key={p.cap} style={{ ["--i" as string]: i }}>
              <img src={stock(p.id, 420, 360, true)} alt="" />
              <span>{p.cap}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="strip">
        <span>Made for</span>
        <b>90th birthdays</b><i>·</i><b>baby&apos;s first year</b><i>·</i><b>anniversaries</b><i>·</i><b>memorial services</b><i>·</i><b>retirement parties</b><i>·</i><b>the family dog</b>
      </section>

      <section className="sec" id="made-for">
        <div className="head"><div className="eyebrow">Made for</div><h2>Anyone with a story worth telling</h2></div>
        <div className="usecases">
          {madeFor.map((m) => (
            <Link href="/login?mode=signup" className="uc" key={m.title}>
              <img src={stock(m.id, 600, 450, true)} alt="" loading="lazy" />
              <div><h3>{m.title}</h3><p>{m.text}</p></div>
            </Link>
          ))}
        </div>
      </section>

      <section className="how" id="how">
        <div className="in">
          <div><div className="n">1</div><h3>Add the moments</h3><p>A date, a few words, a handful of photos. Drop in pictures straight from your camera roll.</p></div>
          <div><div className="n">2</div><h3>Make it theirs</h3><p>Pick a template, then choose any colours, fonts and photo style while you watch the page change.</p></div>
          <div><div className="n">3</div><h3>Share one link</h3><p>Send it to the family group chat or put it on screen at the party. No app, no account to view.</p></div>
        </div>
      </section>

      <section className="sec" id="templates">
        <div className="head">
          <div className="eyebrow">Templates</div>
          <h2>Five templates, each in light or dark</h2>
          <p>The same timeline in all five. Click one to see it full size.</p>
          <div className="seg" style={{ width: 200, margin: "18px auto 0" }}>
            <button className={mode === "light" ? "on" : ""} onClick={() => setMode("light")}>Light</button>
            <button className={mode === "dark" ? "on" : ""} onClick={() => setMode("dark")}>Dark</button>
          </div>
        </div>
        <div className="five">
          {TEMPLATES.map((t) => (
            <Link href={`/example?t=${t.id}&mode=${mode}`} className="tpl" key={t.id}>
              <div className="win" aria-hidden>
                <TimelineView timeline={{ ...demoTimeline(t.id, mode, "subtle"), intro: null }} moments={demoMoments.slice(0, 3)} photos={demoPhotos} />
              </div>
              <div className="cap"><b>{t.name}</b><span>{t.blurb}</span><em>View full size →</em></div>
            </Link>
          ))}
        </div>
      </section>

      <section className="sec features">
        <div className="head"><div className="eyebrow">Why people like it</div><h2>Simple to make. Lovely to receive.</h2></div>
        <div className="feat">
          {features.map(([t, d]) => <div key={t}><h3>{t}</h3><p>{d}</p></div>)}
        </div>
      </section>

      <section className="how" id="pricing">
        <div className="price">
          <h2>Start free. Upgrade the ones that matter.</h2>
          <p>Your first timeline is free. A Keepsake unlocks everything on a timeline for a one-time $19. No subscription.</p>
          <div className="plans">
            <div className="plan">
              <h4>Try it free</h4>
              <div className="amt">$0</div>
              <ul>
                <li>One free timeline</li>
                <li>All five templates, every colour and font</li>
                <li>Up to {FREE_PHOTO_LIMIT} photos</li>
                <li>Small &ldquo;Made with timelinethat&rdquo; badge</li>
              </ul>
              <Link href="/login?mode=signup" className="btn sm ghost">Start your free timeline</Link>
            </div>
            <div className="plan best">
              <div className="tag">Most popular</div>
              <h4>Keepsake</h4>
              <div className="amt">$19 <small>per timeline, once</small></div>
              <p className="planlead">Upgrade your free timeline, or start a new one. Everything in Free, plus:</p>
              <ul>{KEEPSAKE_PERKS.map((p) => <li key={p}>{p}</li>)}</ul>
              <Link href="/login?mode=signup" className="btn sm">Start free, upgrade anytime</Link>
            </div>
            <div className="plan">
              <h4>3 Keepsakes</h4>
              <div className="amt">$49 <small>save $8</small></div>
              <p className="planlead">Making more than one? Same Keepsake, three at a time.</p>
              <ul>
                <li>One for each grandparent, or each kid</li>
                <li>Use them on any timeline, now or later</li>
                <li>They never expire</li>
              </ul>
              <Link href="/login?mode=signup" className="btn sm ghost">Get started</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="sec" id="faq">
        <div className="head"><div className="eyebrow">FAQ</div><h2>Questions, answered</h2></div>
        <div className="faq">
          {faqs.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </div>
      </section>

      <section className="band" style={{ backgroundImage: `linear-gradient(90deg,rgba(13,24,40,.96) 30%,rgba(13,24,40,.55)),url(${stock(STOCK.photoBasket, 1600)})` }}>
        <div>
          <h2>The shoebox of photos deserves better.</h2>
          <p>Start their timeline tonight. It takes about as long as a cup of coffee.</p>
          <Link href="/login?mode=signup" className="btn">Start a timeline, free</Link>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
