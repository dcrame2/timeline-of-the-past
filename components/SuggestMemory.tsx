import { useState, type FormEvent } from "react";
import DateFields, { toStored, type DateValue } from "./DateFields";
import { resizeImage } from "@/lib/photos";
import { supabase } from "@/lib/supabase";

/** Lets a visitor suggest a memory (with up to 3 photos) for the owner to approve. */
export default function SuggestMemory({ timelineId, ownerLabel }: { timelineId: string; ownerLabel: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [story, setStory] = useState("");
  const [date, setDate] = useState<DateValue>({ year: null, month: null, day: null });
  const [files, setFiles] = useState<File[]>([]);
  const [website, setWebsite] = useState(""); // honeypot
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const reset = () => { setName(""); setTitle(""); setStory(""); setDate({ year: null, month: null, day: null }); setFiles([]); setError(""); setDone(false); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      const start = await fetch("/api/suggest/start", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timelineId, photos: files.length }),
      });
      const s = await start.json();
      if (!start.ok) throw new Error(s.error || "Couldn't send your memory.");
      const paths: string[] = [];
      for (let i = 0; i < files.length; i++) {
        const { blob } = await resizeImage(files[i]);
        const { error } = await supabase.storage.from("photos").uploadToSignedUrl(s.uploads[i].path, s.uploads[i].token, blob, { contentType: "image/jpeg" });
        if (error) throw new Error("One of the photos didn't upload. Please try again.");
        paths.push(s.uploads[i].path);
      }
      const res = await fetch("/api/suggest/submit", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timelineId, name, title, story, website, photo_paths: paths, ...toStored(date) }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Couldn't send your memory.");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send your memory.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button className="addmem" onClick={() => { reset(); setOpen(true); }}>+ Add a memory</button>
      {open && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="Add a memory" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <form className="sheet" onSubmit={submit}>
            <button type="button" className="close" aria-label="Close" onClick={() => setOpen(false)}>×</button>
            {done ? (
              <div style={{ textAlign: "center", padding: "24px 0" }}>
                <h2>Thank you</h2>
                <p className="lead">Your memory was sent to {ownerLabel}. It will appear on the timeline once they approve it.</p>
                <button type="button" className="btn" onClick={() => setOpen(false)}>Back to the timeline</button>
              </div>
            ) : (
              <>
                <h2>Add a memory</h2>
                <p className="lead">Share a moment and a few photos. {ownerLabel} will review it before it appears.</p>
                <label htmlFor="sm-name">Your name</label>
                <input id="sm-name" className="inp" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="Aunt Linda" autoComplete="name" />
                <label htmlFor="sm-title">What happened?</label>
                <input id="sm-title" className="inp" required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="The summer at the lake" />
                <label>When · as much as you remember</label>
                <DateFields value={date} onChange={setDate} />
                <label htmlFor="sm-story">The story</label>
                <textarea id="sm-story" className="inp" rows={4} maxLength={4000} value={story} onChange={(e) => setStory(e.target.value)} />
                <label>Photos · up to 3</label>
                <input type="file" accept="image/*" multiple className="inp"
                  onChange={(e) => setFiles(Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/")).slice(0, 3))} />
                {files.length > 0 && <p className="hint">{files.length} {files.length === 1 ? "photo" : "photos"} selected</p>}
                <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
                {error && <div className="msg" role="alert">{error}</div>}
                <button className="btn" disabled={busy} style={{ width: "100%", justifyContent: "center", marginTop: 20 }}>
                  {busy ? "Sending…" : "Send for approval"}
                </button>
              </>
            )}
          </form>
        </div>
      )}
    </>
  );
}
