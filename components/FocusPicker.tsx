import { useState, type MouseEvent } from "react";
import { focusOf } from "@/lib/photoLayout";
import type { Photo } from "@/lib/types";

type Props = { photo: Photo; src: string; onSave: (x: number | null, y: number | null) => void; onClose: () => void };

/** Tap the part of a photo that matters (usually a face); every template keeps that point in view when it trims. */
export default function FocusPicker({ photo, src, onSave, onClose }: Props) {
  const start = focusOf(photo);
  const [pt, setPt] = useState<{ x: number; y: number }>(start);
  const [auto, setAuto] = useState(photo.focal_x == null);

  const pick = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const clamp = (n: number) => Math.round(Math.min(100, Math.max(0, n)));
    setPt({ x: clamp(((e.clientX - r.left) / r.width) * 100), y: clamp(((e.clientY - r.top) / r.height) * 100) });
    setAuto(false);
  };
  const pos = `${pt.x}% ${pt.y}%`;

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Set photo focus" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet focus">
        <button className="close" aria-label="Close" onClick={onClose}>×</button>
        <h2>What should stay in view?</h2>
        <p className="lead">Tap the important part, like a face. When a template has to trim this photo, it keeps that spot.</p>
        <div className="fp-img" onClick={pick}>
          <img src={src} alt="" draggable={false} />
          <span className="fp-dot" style={{ left: `${pt.x}%`, top: `${pt.y}%` }} />
        </div>
        <div className="fp-previews">
          <figure><div style={{ aspectRatio: "1" }}><img src={src} alt="" style={{ objectPosition: pos }} /></div><figcaption>Square</figcaption></figure>
          <figure><div style={{ aspectRatio: "16/9" }}><img src={src} alt="" style={{ objectPosition: pos }} /></div><figcaption>Wide</figcaption></figure>
          <figure><div style={{ aspectRatio: "3/4" }}><img src={src} alt="" style={{ objectPosition: pos }} /></div><figcaption>Tall</figcaption></figure>
        </div>
        <div className="share" style={{ marginTop: 18 }}>
          <button className="btn" onClick={() => (auto ? onSave(null, null) : onSave(pt.x, pt.y))}>Save</button>
          <button className="btn ghost" onClick={() => { setAuto(true); setPt(focusOf({ ...photo, focal_x: null, focal_y: null })); }}>Use automatic</button>
        </div>
      </div>
    </div>
  );
}
