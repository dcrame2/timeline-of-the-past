import type { CSSProperties } from "react";
import type { Photo } from "./types";

type Sized = Pick<Photo, "width" | "height" | "focal_x" | "focal_y">;

/** Shapes outside this range get trimmed a little, so one panorama or very tall shot can't dominate the page. */
const MIN_RATIO = 0.66;
const MAX_RATIO = 2;

export function photoRatio(p: Sized) {
  if (!p.width || !p.height) return 4 / 3;
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, p.width / p.height));
}

/** Which part stays in view if the photo is trimmed: the owner's choice, otherwise the upper part of tall photos (faces). */
export function focusOf(p: Sized) {
  const tall = !!p.width && !!p.height && p.height > p.width;
  return { x: p.focal_x ?? 50, y: p.focal_y ?? (tall ? 30 : 50) };
}

/** Lay photos out in rows of two (three for small landscape shots) where every photo in a row is the same height. */
export function photoRows<T extends Sized>(photos: T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < photos.length; ) {
    const left = photos.length - i;
    const take = left === 4 ? 2 : left >= 3 && photos.slice(i, i + 3).every((p) => photoRatio(p) >= 1.2) ? 3 : Math.min(2, left);
    rows.push(photos.slice(i, i + take));
    i += take;
  }
  return rows;
}

/** Style for one photo tile: its width share in the row comes from its shape, so heights line up without cropping. */
export function tileStyle(p: Sized, alone: boolean): CSSProperties {
  const r = photoRatio(p);
  const f = focusOf(p);
  return {
    flexGrow: r,
    aspectRatio: String(r),
    // A lone tall photo would fill the whole width and tower over the page, so it is centred at a natural size instead.
    maxWidth: alone && r < 1 ? `${Math.round(r * 72)}%` : undefined,
    ["--fx" as string]: `${f.x}%`,
    ["--fy" as string]: `${f.y}%`,
  };
}
