import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppBar } from "@/components/Chrome";
import TimelineView from "@/components/TimelineView";
import UpgradeDialog from "@/components/UpgradeDialog";
import FocusPicker from "@/components/FocusPicker";
import { focusOf } from "@/lib/photoLayout";
import { loadTimeline } from "@/lib/data";
import { addPhoto, removeStored, uploadCover } from "@/lib/photos";
import { photoUrl, supabase } from "@/lib/supabase";
import {
  BODY_FONTS, FREE_PHOTO_LIMIT, HEADING_FONTS, TEMPLATES, formatMomentDate, normalizeDesign, slugProblem, sortMoments,
  type Design, type Moment, type Photo, type Suggestion, type Timeline,
} from "@/lib/types";
import { useRequireSession } from "@/lib/useSession";

type Upload = { tempId: string; momentId: string; file: File; url: string; position: number; error?: string };
type Result = { error: { message: string; code?: string } | null };
type Tab = "moments" | "design" | "details" | "memories" | "preview";

const MAX_PHOTOS = 12;
const PRESETS = ["#F27B35", "#3F8F6B", "#3B6FD9", "#B4489A", "#E0B02F", "#E5484D", "#111111"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number, w = 2) => String(n).padStart(w, "0");

export default function Editor() {
  const session = useRequireSession();
  const router = useRouter();
  const id = typeof router.query.id === "string" ? router.query.id : null;

  const [tl, setTl] = useState<Timeline | null>(null);
  const [moments, setMoments] = useState<Moment[]>([]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("moments");
  // On phones the moments tab shows either the list or one moment, never both.
  const [pane, setPane] = useState<"list" | "edit">("list");
  const [save, setSave] = useState<"saved" | "saving" | "error">("saved");
  const [notice, setNotice] = useState("");
  const [missing, setMissing] = useState(false);
  const [slugDraft, setSlugDraft] = useState("");
  const [slugError, setSlugError] = useState("");
  const [copied, setCopied] = useState(false);
  const [dropOver, setDropOver] = useState(false);
  const [credits, setCredits] = useState(0);
  const [upgrade, setUpgrade] = useState<{ reason?: string } | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [reviewing, setReviewing] = useState("");
  const [pwDraft, setPwDraft] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [focusing, setFocusing] = useState<Photo | null>(null);

  const timers = useRef(new Map<string, { t: ReturnType<typeof setTimeout>; fn: () => PromiseLike<Result> }>());
  const inflight = useRef(0);
  const dragId = useRef<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!session || !id) return;
    loadTimeline(id).then((d) => {
      if (!d || d.timeline.owner_id !== session.user.id) return setMissing(true);
      setTl(d.timeline);
      setMoments(d.moments);
      setPhotos(d.photos);
      setSlugDraft(d.timeline.slug);
      setSel(sortMoments(d.moments, "asc")[0]?.id ?? null);
    });
    supabase.from("profiles").select("timeline_credits").eq("id", session.user.id).maybeSingle()
      .then(({ data }) => setCredits(data?.timeline_credits ?? 0));
    supabase.from("suggestions").select("*").eq("timeline_id", id).order("created_at")
      .then(({ data }) => setSuggestions((data ?? []) as Suggestion[]));
  }, [session, id]);

  // Links in notification emails open a specific tab.
  useEffect(() => {
    const t = router.query.tab;
    if (t === "memories" || t === "details" || t === "design") setTab(t);
  }, [router.query.tab]);

  // Back from Stripe: the payment confirmation can take a few seconds to arrive.
  const upgradedReturn = router.query.upgraded === "1";
  useEffect(() => {
    if (!upgradedReturn || !id) return;
    let stop = false;
    const check = async (left: number) => {
      const { data } = await supabase.from("timelines").select("paid_at").eq("id", id).maybeSingle();
      if (stop) return;
      if (data?.paid_at) {
        setTl((t) => (t ? { ...t, paid_at: data.paid_at } : t));
        setNotice("Payment received. This timeline is now a Keepsake.");
        router.replace(`/t/${id}`, undefined, { shallow: true });
      } else if (left > 0) setTimeout(() => check(left - 1), 2000);
      else setNotice("Payment received. The upgrade is taking a moment; refresh in a minute if it doesn't show.");
    };
    check(10);
    return () => { stop = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upgradedReturn, id]);

  // ---- saving ----
  const run = useCallback(async (fn: () => PromiseLike<Result>) => {
    inflight.current++;
    setSave("saving");
    const { error } = await fn();
    inflight.current--;
    if (error) {
      setSave("error");
      setNotice(`Couldn't save: ${error.message}`);
    } else if (inflight.current === 0 && timers.current.size === 0) {
      setSave("saved");
    }
    return error;
  }, []);

  /** Debounced save. One key per field so quick edits to different fields never overwrite each other. */
  const queue = useCallback((key: string, fn: () => PromiseLike<Result>) => {
    const prev = timers.current.get(key);
    if (prev) clearTimeout(prev.t);
    setSave("saving");
    const t = setTimeout(() => { timers.current.delete(key); run(fn); }, 600);
    timers.current.set(key, { t, fn });
  }, [run]);

  useEffect(() => {
    const wide = window.matchMedia("(min-width: 901px)");
    const on = () => { if (wide.matches) setTab((t) => (t === "preview" ? "moments" : t)); };
    wide.addEventListener("change", on);
    return () => wide.removeEventListener("change", on);
  }, []);

  // Don't lose the last keystrokes when leaving the page.
  useEffect(() => {
    const pending = timers.current;
    return () => { pending.forEach(({ t, fn }) => { clearTimeout(t); fn(); }); pending.clear(); };
  }, []);

  if (missing) return <div className="center"><div>That timeline doesn&apos;t exist. <Link href="/dashboard" style={{ color: "var(--accent)" }}>Back to your timelines</Link></div></div>;
  if (!session || !tl || !id) return <div className="center">Loading…</div>;

  const design = normalizeDesign(tl.design);
  const keepsake = !!tl.paid_at;
  const freeRoom = keepsake ? Infinity : FREE_PHOTO_LIMIT - photos.length - uploads.filter((u) => !u.error).length;
  const ordered = sortMoments(moments, "asc");
  const current = moments.find((m) => m.id === sel) ?? null;
  const currentPhotos = current ? photos.filter((p) => p.moment_id === current.id).sort((a, b) => a.position - b.position) : [];
  const currentUploads = current ? uploads.filter((u) => u.momentId === current.id) : [];

  // ---- timeline fields ----
  const patchTimeline = (patch: Partial<Timeline>, key = Object.keys(patch).join()) => {
    setTl({ ...tl, ...patch });
    queue(`t:${key}`, () => supabase.from("timelines").update(patch).eq("id", id));
  };
  const patchDesign = (patch: Partial<Design>) => {
    const next = { ...design, ...patch };
    setTl({ ...tl, design: next });
    queue("t:design", () => supabase.from("timelines").update({ design: next }).eq("id", id));
  };

  // ---- moments ----
  const patchMoment = (mid: string, patch: Partial<Moment>, key = Object.keys(patch).join()) => {
    setMoments((ms) => ms.map((m) => (m.id === mid ? { ...m, ...patch } : m)));
    queue(`m:${mid}:${key}`, () => supabase.from("moments").update(patch).eq("id", mid));
  };
  const addMoment = async () => {
    const position = Math.max(-1, ...moments.map((m) => m.position)) + 1;
    let created: Moment | null = null;
    await run(async () => {
      const r = await supabase.from("moments").insert({ timeline_id: id, position }).select().single();
      created = r.data as Moment | null;
      return r;
    });
    if (created) { setMoments((ms) => [...ms, created!]); setSel((created as Moment).id); setTab("moments"); setPane("edit"); }
  };
  const deleteMoment = async (m: Moment) => {
    if (!confirm(`Delete "${m.title || "this moment"}" and its photos?`)) return;
    const paths = photos.filter((p) => p.moment_id === m.id).map((p) => p.storage_path);
    const error = await run(() => supabase.from("moments").delete().eq("id", m.id));
    if (error) return;
    removeStored(paths);
    const rest = moments.filter((x) => x.id !== m.id);
    setMoments(rest);
    setPhotos((ps) => ps.filter((p) => p.moment_id !== m.id));
    setSel(sortMoments(rest, "asc")[0]?.id ?? null);
    setPane("list");
  };
  const setDate = (m: Moment, y: number | null, mo: number | null, d: number | null) => {
    if (!y || y < 1 || y > 9999) return patchMoment(m.id, { happened_on: null, date_precision: "year" }, "date");
    const month = mo || 1;
    const day = mo && d ? Math.min(d, new Date(y, month, 0).getDate()) : 1;
    patchMoment(m.id, {
      happened_on: `${pad(y, 4)}-${pad(month)}-${pad(day)}`,
      date_precision: mo && d ? "day" : mo ? "month" : "year",
    }, "date");
  };

  // ---- photos ----
  const doUpload = async (u: Upload) => {
    setUploads((us) => us.map((x) => (x.tempId === u.tempId ? { ...x, error: undefined } : x)));
    try {
      const photo = await addPhoto({ userId: session.user.id, timelineId: id, momentId: u.momentId, file: u.file, position: u.position });
      setPhotos((ps) => [...ps, photo]);
      setUploads((us) => us.filter((x) => x.tempId !== u.tempId));
      URL.revokeObjectURL(u.url);
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Upload failed";
      const message = /free_photo_limit/.test(raw) ? `Free timelines hold ${FREE_PHOTO_LIMIT} photos.` : raw;
      setUploads((us) => us.map((x) => (x.tempId === u.tempId ? { ...x, error: message } : x)));
    }
  };
  const addFiles = (momentId: string, list: FileList | File[]) => {
    const room = Math.min(MAX_PHOTOS - currentPhotos.length - currentUploads.length, freeRoom);
    const files = Array.from(list).filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (files.length > room) {
      if (room === freeRoom) setUpgrade({ reason: `Free timelines hold ${FREE_PHOTO_LIMIT} photos${room > 0 ? `, so only the first ${room} were added` : ""}. A Keepsake has no limit.` });
      else setNotice(`A moment can hold ${MAX_PHOTOS} photos. Added the first ${Math.max(room, 0)}.`);
    }
    const base = Math.max(-1, ...currentPhotos.map((p) => p.position), ...currentUploads.map((u) => u.position)) + 1;
    const items: Upload[] = files.slice(0, Math.max(room, 0)).map((file, i) => ({
      tempId: crypto.randomUUID(), momentId, file, url: URL.createObjectURL(file), position: base + i,
    }));
    if (!items.length) return;
    setUploads((us) => [...us, ...items]);
    let next = 0; // three uploads at a time
    const worker = async () => { while (next < items.length) await doUpload(items[next++]); };
    Promise.all([worker(), worker(), worker()]);
  };
  const saveFocus = (p: Photo, x: number | null, y: number | null) => {
    setFocusing(null);
    setPhotos((ps) => ps.map((q) => (q.id === p.id ? { ...q, focal_x: x, focal_y: y } : q)));
    run(() => supabase.from("photos").update({ focal_x: x, focal_y: y }).eq("id", p.id));
  };
  const removePhoto = async (p: Photo) => {
    const error = await run(() => supabase.from("photos").delete().eq("id", p.id));
    if (error) return;
    setPhotos((ps) => ps.filter((x) => x.id !== p.id));
    removeStored([p.storage_path]);
  };
  const movePhoto = (id: string, dir: -1 | 1) => {
    const i = currentPhotos.findIndex((p) => p.id === id);
    const target = currentPhotos[i + dir];
    if (target) { dragId.current = id; dropPhotoOn(target.id); }
  };
  const dropPhotoOn = (targetId: string) => {
    const from = dragId.current;
    dragId.current = null;
    if (!from || from === targetId) return;
    const list = [...currentPhotos];
    const a = list.findIndex((p) => p.id === from), b = list.findIndex((p) => p.id === targetId);
    if (a < 0 || b < 0) return;
    list.splice(b, 0, list.splice(a, 1)[0]);
    const moved = list.map((p, i) => ({ ...p, position: i }));
    setPhotos((ps) => ps.map((p) => moved.find((m) => m.id === p.id) ?? p));
    run(async () => {
      const rs = await Promise.all(moved.map((p) => supabase.from("photos").update({ position: p.position }).eq("id", p.id)));
      return { error: rs.find((r) => r.error)?.error ?? null };
    });
  };

  // ---- publishing ----
  const publicUrl = typeof window === "undefined" ? "" : `${window.location.origin}/${tl.slug}`;
  const publish = async () => {
    const { error } = await supabase.rpc("publish_timeline", { p_timeline: id });
    if (error) return setNotice(error.message);
    setTl({ ...tl, published: true });
  };
  const unpublish = async () => {
    const { error } = await supabase.rpc("unpublish_timeline", { p_timeline: id });
    if (error) return setNotice(error.message);
    setTl({ ...tl, published: false });
  };
  const copyLink = async () => {
    await navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  // ---- page details ----
  const saveSlug = async () => {
    const slug = slugDraft.trim().toLowerCase();
    if (slug === tl.slug) return setSlugError("");
    const problem = slugProblem(slug);
    if (problem) return setSlugError(problem);
    const { error } = await supabase.from("timelines").update({ slug }).eq("id", id);
    if (error) return setSlugError(error.code === "23505" ? "That address is already taken." : error.message);
    setSlugError("");
    setTl({ ...tl, slug });
  };
  const savePassword = async (clear = false) => {
    setPwMsg("");
    const { error } = await supabase.rpc("set_timeline_password", { p_timeline: id, p_password: clear ? null : pwDraft });
    if (error) return setPwMsg(error.message);
    setTl({ ...tl, has_password: !clear });
    setPwDraft("");
    setPwMsg(clear ? "Password removed. Anyone with the link can open it." : "Password saved. Visitors will need it to open the page.");
  };
  const review = async (sg: Suggestion, action: "approve" | "decline") => {
    setReviewing(sg.id);
    const res = await fetch("/api/suggestions/review", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ id: sg.id, action }),
    });
    const body = await res.json();
    setReviewing("");
    if (!res.ok) return setNotice(body.error || "Couldn't review that memory.");
    setSuggestions((ss) => ss.filter((x) => x.id !== sg.id));
    if (action === "approve") {
      setMoments((ms) => [...ms, body.moment]);
      setPhotos((ps) => [...ps, ...body.photos]);
    }
  };
  const setCover = async (file: File | null) => {
    const old = tl.cover_path;
    try {
      const path = file ? await uploadCover(session.user.id, id, file) : null;
      patchTimeline({ cover_path: path });
      if (old) removeStored([old]);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Couldn't upload that photo.");
    }
  };
  const deleteTimeline = async () => {
    if (!confirm(`Delete "${tl.title}" and all of its photos? This can't be undone.`)) return;
    const paths = [...photos.map((p) => p.storage_path), ...(tl.cover_path ? [tl.cover_path] : [])];
    const { error } = await supabase.from("timelines").delete().eq("id", id);
    if (error) return setNotice(error.message);
    removeStored(paths);
    router.push("/dashboard");
  };

  const preview = <TimelineView timeline={tl} moments={moments} photos={photos} />;
  const [cy, cm, cd] = current?.happened_on ? current.happened_on.split("-").map(Number) : [null, null, null];
  const prec = current?.date_precision;

  return (
    <>
      <Head><title>{`${tl.title} · Timeline That`}</title></Head>
      <AppBar>
        <div className="etabs">
          {([["moments", "Moments"], ["design", "Customise"], ["details", "Page details"], ["memories", "Memories"]] as [Tab, string][]).map(([t, label]) => (
            <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
              {label}{t === "memories" && suggestions.length > 0 && <b className="count">{suggestions.length}</b>}
            </button>
          ))}
        </div>
        <span className={`saved${save === "saving" ? " busy" : save === "error" ? " bad" : ""}`}>
          {save === "saving" ? "Saving…" : save === "error" ? "Not saved" : "Saved"}
        </span>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {keepsake
            ? <span className="pill keep desk-only">★ Keepsake</span>
            : <button className="btn ghost sm upg" onClick={() => setUpgrade({})}>★ Upgrade</button>}
          <Link href={`/preview/${id}`} target="_blank" className="btn ghost sm desk-only">Preview</Link>
          {tl.published ? (
            <>
              <button className="btn ghost sm" onClick={copyLink}>{copied ? "Copied" : "Copy link"}</button>
              <button className="btn ghost sm desk-only" onClick={unpublish}>Unpublish</button>
            </>
          ) : (
            <button className="btn sm" onClick={publish}>Publish</button>
          )}
        </div>
      </AppBar>
      {focusing && (
        <FocusPicker photo={focusing} src={photoUrl(focusing.storage_path)} onClose={() => setFocusing(null)}
          onSave={(x, y) => saveFocus(focusing, x, y)} />
      )}
      {upgrade && (
        <UpgradeDialog timelineId={id} credits={credits} accessToken={session.access_token} reason={upgrade.reason}
          onClose={() => setUpgrade(null)}
          onUpgraded={() => { setTl({ ...tl, paid_at: new Date().toISOString() }); setCredits((c) => Math.max(0, c - 1)); setUpgrade(null); setNotice("This timeline is now a Keepsake."); }} />
      )}

      {notice && (
        <div className="banner" style={{ margin: 0, borderRadius: 0 }} role="status">
          {notice}<button className="btn ghost sm" onClick={() => setNotice("")}>Dismiss</button>
        </div>
      )}

      {tab === "moments" && (
        <div className={`app edit pane-${current ? pane : "list"}`}>
          <aside className="side">
            <header>
              <small><Link href="/dashboard">← All timelines</Link></small>
              <h2>{tl.title}</h2>
              <small>{moments.length} {moments.length === 1 ? "moment" : "moments"} · {photos.length} {photos.length === 1 ? "photo" : "photos"} · {tl.published ? "Published" : "Draft"}</small>
            </header>
            {ordered.map((m) => {
              const first = photos.filter((p) => p.moment_id === m.id).sort((a, b) => a.position - b.position)[0];
              return (
                <button key={m.id} className={`mom${m.id === sel ? " on" : ""}`} onClick={() => { setSel(m.id); setPane("edit"); }}>
                  <div className="thumb">{first ? <img src={photoUrl(first.storage_path)} alt="" /> : "—"}</div>
                  <div>{m.title || "Untitled moment"}<small>{formatMomentDate(m) || "No date yet"}</small></div>
                </button>
              );
            })}
            <button className="add" onClick={addMoment}>+ Add a moment</button>
          </aside>

          <div className="main">
            {!current ? (
              <div className="center">
                <div style={{ textAlign: "center" }}>
                  <p style={{ marginBottom: 16 }}>A timeline is made of moments: a date, a few words and some photos.</p>
                  <button className="btn" onClick={addMoment}>Add the first moment</button>
                </div>
              </div>
            ) : (
              <div key={current.id}>
                <button className="mback" onClick={() => setPane("list")}>← All moments</button>
                <input className="inp t" placeholder="What happened?" maxLength={160} value={current.title}
                  onChange={(e) => patchMoment(current.id, { title: e.target.value })} aria-label="Moment title" />
                <label>When · add as much as you know</label>
                <div className="row" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
                  <input className="inp" type="number" inputMode="numeric" min={1} max={9999} placeholder="Year" aria-label="Year" value={cy ?? ""}
                    onChange={(e) => setDate(current, e.target.value ? Number(e.target.value) : null, prec === "year" ? null : cm, prec === "day" ? cd : null)} />
                  <select className="inp" aria-label="Month" disabled={!cy} value={prec === "year" || !cm ? "" : cm}
                    onChange={(e) => setDate(current, cy, e.target.value ? Number(e.target.value) : null, prec === "day" ? cd : null)}>
                    <option value="">Month (optional)</option>
                    {MONTHS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
                  </select>
                  <select className="inp" aria-label="Day" disabled={!cy || prec === "year" || !cm} value={prec === "day" && cd ? cd : ""}
                    onChange={(e) => setDate(current, cy, cm, e.target.value ? Number(e.target.value) : null)}>
                    <option value="">Day (optional)</option>
                    {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                  </select>
                </div>
                <label htmlFor="story">The story</label>
                <textarea id="story" className="inp" rows={5} maxLength={8000} placeholder="A few sentences about this moment."
                  value={current.story ?? ""} onChange={(e) => patchMoment(current.id, { story: e.target.value })} />
                <label>Photos <span className="desk-only">· drag to reorder</span></label>
                <div className="grid">
                  {currentPhotos.map((p) => (
                    <div className="cell" key={p.id} draggable onDragStart={() => { dragId.current = p.id; }}
                      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); dropPhotoOn(p.id); }}>
                      <img src={photoUrl(p.storage_path)} alt="" draggable={false} style={{ objectPosition: `${focusOf(p).x}% ${focusOf(p).y}%` }} />
                      <button className="x" aria-label="Remove photo" onClick={() => removePhoto(p)}>×</button>
                      <button className="fbtn" aria-label="Choose what stays in view" title="Choose what stays in view" onClick={() => setFocusing(p)}>⌖</button>
                      <div className="mv">
                        <button aria-label="Move photo earlier" disabled={p.id === currentPhotos[0]?.id} onClick={() => movePhoto(p.id, -1)}>‹</button>
                        <button aria-label="Move photo later" disabled={p.id === currentPhotos[currentPhotos.length - 1]?.id} onClick={() => movePhoto(p.id, 1)}>›</button>
                      </div>
                    </div>
                  ))}
                  {currentUploads.map((u) => u.error ? (
                    <div className="cell fail" key={u.tempId}>
                      <div>{u.error}<br />
                        <button onClick={() => doUpload(u)}>Retry</button>{" · "}
                        <button onClick={() => setUploads((us) => us.filter((x) => x.tempId !== u.tempId))}>Remove</button>
                      </div>
                    </div>
                  ) : (
                    <div className="cell busy" key={u.tempId}><img src={u.url} alt="" /></div>
                  ))}
                  {currentPhotos.length + currentUploads.length < MAX_PHOTOS && freeRoom <= 0 && (
                    <button className="up locked" onClick={() => setUpgrade({ reason: `Free timelines hold ${FREE_PHOTO_LIMIT} photos. A Keepsake has no limit.` })}>
                      ★ Photo limit reached<br /><u>Upgrade for more</u>
                    </button>
                  )}
                  {currentPhotos.length + currentUploads.length < MAX_PHOTOS && freeRoom > 0 && (
                    <button className={`up${dropOver ? " over" : ""}`} onClick={() => fileInput.current?.click()}
                      onDragOver={(e) => { e.preventDefault(); setDropOver(true); }} onDragLeave={() => setDropOver(false)}
                      onDrop={(e) => { e.preventDefault(); setDropOver(false); if (e.dataTransfer.files.length) addFiles(current.id, e.dataTransfer.files); }}>
                      + Add photos<br />or drop them here
                    </button>
                  )}
                </div>
                <input ref={fileInput} type="file" accept="image/*" multiple hidden
                  onChange={(e) => { if (e.target.files) addFiles(current.id, e.target.files); e.target.value = ""; }} />
                <p className="hint">
                  Photos show at their own shape. If one gets trimmed in the wrong place, tap ⌖ on it to choose what stays in view. Up to {MAX_PHOTOS} per moment.
                  {!keepsake && <> This timeline uses {photos.length} of {FREE_PHOTO_LIMIT} free photos. <button className="link" onClick={() => setUpgrade({})}>Remove the limit</button></>}
                </p>
                <button className="btn danger sm" style={{ marginTop: 28 }} onClick={() => deleteMoment(current)}>Delete this moment</button>
              </div>
            )}
          </div>

          <aside className="right"><small>Live preview</small><div className="pv">{preview}</div></aside>
        </div>
      )}

      {tab === "design" && (
        <div className="app design">
          <aside className="side">
            <header><h2>Customise the look</h2><small>Changes save automatically</small></header>
            <div className="ctl">
              <h5>Template</h5>
              <div className="chips">
                {TEMPLATES.map((t) => (
                  <button key={t.id} className={tl.template === t.id ? "on" : ""} title={t.blurb} onClick={() => patchTimeline({ template: t.id })}>{t.name}</button>
                ))}
              </div>
              <h5>Theme</h5>
              <Seg value={design.mode} options={[["light", "Light"], ["dark", "Dark"]]} onChange={(v) => patchDesign({ mode: v, bg: undefined, ink: undefined })} />
              <h5>Order</h5>
              <Seg value={design.order} options={[["asc", "Oldest first"], ["desc", "Newest first"]]} onChange={(v) => patchDesign({ order: v })} />
              <h5>Colours · pick anything</h5>
              <div className="color">
                <input type="color" aria-label="Accent colour" value={design.accent} onChange={(e) => patchDesign({ accent: e.target.value })} />
                <span>Accent<br /><code>{design.accent.toUpperCase()}</code></span>
              </div>
              <div className="sw">
                {PRESETS.map((c) => <button key={c} aria-label={`Accent ${c}`} style={{ background: c }} onClick={() => patchDesign({ accent: c })} />)}
              </div>
              <div className="color">
                <input type="color" aria-label="Background colour" value={design.bg ?? (design.mode === "dark" ? "#151b26" : "#faf6ef")} onChange={(e) => patchDesign({ bg: e.target.value })} />
                <span>Background<br /><code>{design.bg?.toUpperCase() ?? "template default"}</code></span>
                {design.bg && <a onClick={() => patchDesign({ bg: undefined })}>reset</a>}
              </div>
              <div className="color">
                <input type="color" aria-label="Text colour" value={design.ink ?? (design.mode === "dark" ? "#f3eee7" : "#211c17")} onChange={(e) => patchDesign({ ink: e.target.value })} />
                <span>Text<br /><code>{design.ink?.toUpperCase() ?? "template default"}</code></span>
                {design.ink && <a onClick={() => patchDesign({ ink: undefined })}>reset</a>}
              </div>
              <h5>Heading font</h5>
              <select className="inp" value={design.headingFont ?? ""} onChange={(e) => patchDesign({ headingFont: e.target.value || undefined })}>
                <option value="">Template default</option>
                {HEADING_FONTS.map((f) => <option key={f} style={{ fontFamily: f }}>{f}</option>)}
              </select>
              <h5>Body font</h5>
              <select className="inp" value={design.bodyFont} onChange={(e) => patchDesign({ bodyFont: e.target.value })}>
                {BODY_FONTS.map((f) => <option key={f}>{f}</option>)}
              </select>
              <h5>Heading size</h5>
              <input type="range" min={0.8} max={1.5} step={0.05} value={design.headingScale} onChange={(e) => patchDesign({ headingScale: Number(e.target.value) })} />
              <h5>Spacing</h5>
              <input type="range" min={0.6} max={1.8} step={0.1} value={design.spacing} onChange={(e) => patchDesign({ spacing: Number(e.target.value) })} />
              <h5>Photo corners</h5>
              <input type="range" min={0} max={28} step={1} value={design.radius} onChange={(e) => patchDesign({ radius: Number(e.target.value) })} />
              <h5>Photo treatment</h5>
              <Seg value={design.photoFx} options={[["none", "Colour"], ["bw", "B&W"], ["sepia", "Sepia"]]} onChange={(v) => patchDesign({ photoFx: v })} />
              <h5>Animation</h5>
              <Seg value={design.anim} options={[["off", "Off"], ["subtle", "Subtle"], ["playful", "Playful"]]} onChange={(v) => patchDesign({ anim: v })} />
            </div>
          </aside>
          <div className="stage"><div className="frame">{preview}</div></div>
        </div>
      )}

      {tab === "details" && (
        <div className="app details">
          <div className="main">
            <label htmlFor="title" style={{ marginTop: 0 }}>Title</label>
            <input id="title" className="inp" maxLength={120} value={tl.title} onChange={(e) => e.target.value.trim() ? patchTimeline({ title: e.target.value }) : setTl({ ...tl, title: e.target.value })} />
            <label htmlFor="subtitle">Line under the title</label>
            <input id="subtitle" className="inp" maxLength={200} placeholder="1946 — today" value={tl.subtitle ?? ""} onChange={(e) => patchTimeline({ subtitle: e.target.value || null })} />
            <label htmlFor="intro">Introduction</label>
            <textarea id="intro" className="inp" rows={4} maxLength={4000} placeholder="A short note at the top of the page." value={tl.intro ?? ""} onChange={(e) => patchTimeline({ intro: e.target.value || null })} />
            <label>Cover photo</label>
            <div className="coverrow">
              {tl.cover_path && <img src={photoUrl(tl.cover_path)} alt="" />}
              <label className="btn ghost sm" style={{ margin: 0, textTransform: "none", letterSpacing: 0, color: "var(--ink)" }}>
                {tl.cover_path ? "Replace" : "Add a cover photo"}
                <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) setCover(f); e.target.value = ""; }} />
              </label>
              {tl.cover_path && <button className="btn ghost sm" onClick={() => setCover(null)}>Remove</button>}
            </div>
            <label htmlFor="slug">Web address {!keepsake && <span className="kp">★ Keepsake</span>}</label>
            <div className="slugrow">
              <span>{typeof window === "undefined" ? "" : window.location.host}/</span>
              <input id="slug" className="inp" value={slugDraft} disabled={!keepsake} onChange={(e) => setSlugDraft(e.target.value)} onBlur={saveSlug} />
            </div>
            {!keepsake ? <p className="hint">Choose your own address, like /grandpa-joe, with a Keepsake. <button className="link" onClick={() => setUpgrade({ reason: "Choosing your own web address is part of Keepsake." })}>Upgrade</button></p>
              : slugError ? <div className="msg" role="alert">{slugError}</div> : <p className="hint">Changing this breaks any link you have already shared.</p>}
            <label htmlFor="pw">Password {!keepsake && <span className="kp">★ Keepsake</span>}</label>
            {keepsake ? (
              <>
                <div className="share">
                  <input id="pw" className="inp" type="text" autoComplete="off" style={{ flex: 1, minWidth: 160 }} value={pwDraft}
                    placeholder={tl.has_password ? "Type a new password to change it" : "Leave empty for anyone with the link"} onChange={(e) => setPwDraft(e.target.value)} />
                  <button className="btn ghost sm" disabled={!pwDraft.trim()} onClick={() => savePassword()}>Save</button>
                  {tl.has_password && <button className="btn ghost sm" onClick={() => savePassword(true)}>Remove</button>}
                </div>
                <p className="hint">{pwMsg || (tl.has_password ? "This page asks visitors for a password." : "Visitors don't need a password.")}</p>
              </>
            ) : (
              <p className="hint">Keep the page private behind a password with a Keepsake. <button className="link" onClick={() => setUpgrade({ reason: "Password protection is part of Keepsake." })}>Upgrade</button></p>
            )}
            <label>Memories from visitors {!keepsake && <span className="kp">★ Keepsake</span>}</label>
            {keepsake ? (
              <label className="toggle">
                <input type="checkbox" checked={tl.allow_suggestions !== false} onChange={(e) => patchTimeline({ allow_suggestions: e.target.checked })} />
                <span>Show an &ldquo;Add a memory&rdquo; button. You approve each one before it appears.</span>
              </label>
            ) : (
              <p className="hint">Let family and friends add their own memories and photos, with your approval. <button className="link" onClick={() => setUpgrade({ reason: "Memories from family and friends are part of Keepsake." })}>Upgrade</button></p>
            )}
            <label>Sharing</label>
            <div className="share">
              <span className={`pill${tl.published ? " live" : ""}`}>{tl.published ? "● Published" : "Draft: only you can see it"}</span>
              {tl.published ? (
                <>
                  <button className="btn ghost sm" onClick={copyLink}>{copied ? "Copied" : "Copy link"}</button>
                  <button className="btn ghost sm" onClick={unpublish}>Unpublish</button>
                </>
              ) : (
                <button className="btn sm" onClick={publish}>Publish</button>
              )}
            </div>
            <button className="btn danger sm" style={{ marginTop: 36 }} onClick={deleteTimeline}>Delete this timeline</button>
          </div>
          <div className="stage"><div className="frame">{preview}</div></div>
        </div>
      )}
      {tab === "memories" && (
        <div className="app details">
          <div className="main">
            <h2 className="ttl">Memories from visitors</h2>
            {!keepsake ? (
              <div className="empty-card">
                <p>With a Keepsake, the shared page gets an &ldquo;Add a memory&rdquo; button. Family and friends can send a moment with photos, and it shows up here for you to approve before anyone else sees it.</p>
                <button className="btn" onClick={() => setUpgrade({ reason: "Memories from family and friends are part of Keepsake." })}>★ Upgrade for $19</button>
              </div>
            ) : suggestions.length === 0 ? (
              <div className="empty-card">
                <p>No memories waiting. {tl.published
                  ? <>Share the link and visitors can add theirs with the &ldquo;Add a memory&rdquo; button.</>
                  : <>Publish the timeline and visitors can add theirs with the &ldquo;Add a memory&rdquo; button.</>}
                  {tl.allow_suggestions === false && <> The button is currently turned off in Page details.</>}</p>
              </div>
            ) : (
              suggestions.map((sg) => (
                <div className="sugg" key={sg.id}>
                  <div className="who"><b>{sg.name}</b> shared a memory · {new Date(sg.created_at).toLocaleDateString()}</div>
                  <h3>{sg.title}</h3>
                  {sg.happened_on && <time>{formatMomentDate(sg)}</time>}
                  {sg.story && <p>{sg.story}</p>}
                  {sg.photo_paths.length > 0 && (
                    <div className="sp">{sg.photo_paths.map((p) => <img key={p} src={photoUrl(p)} alt="" />)}</div>
                  )}
                  <div className="share">
                    <button className="btn sm" disabled={reviewing === sg.id} onClick={() => review(sg, "approve")}>Add to the timeline</button>
                    <button className="btn ghost sm" disabled={reviewing === sg.id} onClick={() => review(sg, "decline")}>Decline</button>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="stage"><div className="frame">{preview}</div></div>
        </div>
      )}
      {tab === "preview" && <div className="mpreview">{preview}</div>}

      <nav className="mtabs" aria-label="Editor sections">
        {([["moments", "Moments"], ["design", "Look"], ["details", "Details"], ["memories", "Memories"], ["preview", "Preview"]] as [Tab, string][]).map(([t, label]) => (
          <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>
            {label}{t === "memories" && suggestions.length > 0 && <b className="count">{suggestions.length}</b>}
          </button>
        ))}
      </nav>
    </>
  );
}

function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map(([v, label]) => (
        <button key={v} className={value === v ? "on" : ""} onClick={() => onChange(v)}>{label}</button>
      ))}
    </div>
  );
}
