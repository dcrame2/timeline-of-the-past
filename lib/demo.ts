import { STOCK, stock } from "./stock";
import type { Moment, Photo, Timeline } from "./types";

// The example timeline shown on the marketing site and at /example.
const rows: [string, "day" | "month" | "year", string, string, string[]][] = [
  ["1946-03-01", "month", "Born in Dayton", "The youngest of five, and the loudest from day one.", [STOCK.babyScale, STOCK.motherBaby]],
  ["1966-01-01", "year", "Twenty and fearless", "Bought his first car with money from the paper route. It broke down twice on the first drive.", [STOCK.firstCar, STOCK.youngSuit]],
  ["1969-06-14", "day", "Married Ruth", "They met at a church picnic two summers earlier. He says he knew by the end of the potato salad.", [STOCK.weddingCouple, STOCK.weddingDance]],
  ["1974-01-01", "year", "Opened the shop", "Joe's Hardware, corner of 5th and Main. If you needed one screw, he'd give it to you for free.", [STOCK.hardwareInside, STOCK.hardwareFront]],
  ["1998-08-01", "month", "Became Grandpa", "First grandson, first of nine. Read him the same book every night for three years.", [STOCK.grandpaReading]],
  ["2026-03-01", "month", "80th birthday", "Four generations around one table, and he still told the potato salad story.", [STOCK.birthdayCake, STOCK.grandpaTable]],
];

export const demoMoments: Moment[] = rows.map((r, i) => ({
  id: `demo-${i}`, timeline_id: "demo", happened_on: r[0], date_precision: r[1], title: r[2], story: r[3], position: i,
}));

export const demoPhotos: (Photo & { src: string })[] = rows.flatMap((r, i) =>
  r[4].map((id, j) => ({
    id: `demo-${i}-${j}`, timeline_id: "demo", moment_id: `demo-${i}`, storage_path: "",
    src: stock(id, 900), width: null, height: null, caption: null, position: j,
  }))
);

export const demoCover = stock(STOCK.grandpaTable, 240, 240, true);

export const demoTimeline = (template: Timeline["template"], mode: "light" | "dark", anim: "subtle" | "playful" = "playful") => ({
  title: "Grandpa Joe",
  subtitle: "1946 — today",
  intro: "Eighty years of bad jokes, good advice and one very famous potato salad story.",
  cover_path: null,
  template,
  design: { mode, anim },
});
