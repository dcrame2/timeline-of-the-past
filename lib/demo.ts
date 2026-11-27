import type { Moment, Photo, Timeline } from "./types";

// Sample timeline used on the marketing page and as the editor's empty-state example.
const grad = (a: string, b: string) =>
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3" preserveAspectRatio="none"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="4" height="3" fill="url(#g)"/></svg>`
  );

const rows: [string, "day" | "month" | "year", string, string, [string, string][]][] = [
  ["1946-03-01", "month", "Born in Dayton", "The youngest of five.", [["#D9B38C", "#8C5A3C"], ["#E3D2B4", "#A9865A"]]],
  ["1969-06-14", "day", "Married Ruth", "He knew by the end of the potato salad.", [["#B9C7B0", "#5E7A64"], ["#D5C3D6", "#84608A"]]],
  ["1974-01-01", "year", "Opened the shop", "Joe's Hardware, corner of 5th and Main.", [["#C8D3E0", "#5C7391"], ["#E7D9A8", "#B59A3C"]]],
  ["2026-03-01", "month", "80th birthday", "Four generations around one table.", [["#F6C29C", "#F27B35"], ["#E9B7C0", "#B55A70"]]],
];

export const demoMoments: Moment[] = rows.map((r, i) => ({
  id: `demo-${i}`, timeline_id: "demo", happened_on: r[0], date_precision: r[1], title: r[2], story: r[3], position: i,
}));

export const demoPhotos: (Photo & { src: string })[] = rows.flatMap((r, i) =>
  r[4].map((c, j) => ({
    id: `demo-${i}-${j}`, timeline_id: "demo", moment_id: `demo-${i}`, storage_path: "", src: grad(c[0], c[1]),
    width: 4, height: 3, caption: null, position: j,
  }))
);

export const demoTimeline = (template: Timeline["template"], mode: "light" | "dark") => ({
  title: "Grandpa Joe", subtitle: "1946 — today", intro: null, cover_path: null, template, design: { mode },
});
