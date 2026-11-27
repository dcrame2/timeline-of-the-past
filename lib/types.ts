import type { CSSProperties } from "react";

export type TemplateId = "storybook" | "scrapbook" | "gallery" | "filmstrip" | "party";

export const TEMPLATES: { id: TemplateId; name: string; blurb: string }[] = [
  { id: "storybook", name: "Storybook", blurb: "A spine that draws itself as moments fade in." },
  { id: "scrapbook", name: "Scrapbook", blurb: "Handwritten titles; snapshots drop onto the page." },
  { id: "gallery", name: "Gallery", blurb: "Photo-first with a slow cinematic zoom." },
  { id: "filmstrip", name: "Filmstrip", blurb: "Frames on a film reel that rolls down the page." },
  { id: "party", name: "Party", blurb: "Loud colour and bouncy cards." },
];

export const HEADING_FONTS = [
  "Fraunces", "Playfair Display", "DM Serif Display", "Lora", "Space Grotesk",
  "Bebas Neue", "Fredoka", "Caveat", "IBM Plex Mono", "Inter", "Nunito",
];
export const BODY_FONTS = ["Inter", "Nunito", "Lora", "Space Grotesk", "IBM Plex Mono"];

export type Design = {
  mode: "light" | "dark";
  order: "asc" | "desc";
  accent: string;
  bg?: string;
  ink?: string;
  headingFont?: string;
  bodyFont: string;
  headingScale: number;
  spacing: number;
  radius: number;
  photoFx: "none" | "bw" | "sepia";
  anim: "off" | "subtle" | "playful";
};

export const DEFAULT_DESIGN: Design = {
  mode: "light", order: "asc", accent: "#F27B35", bodyFont: "Inter",
  headingScale: 1, spacing: 1, radius: 6, photoFx: "none", anim: "playful",
};

const HEX = /^#[0-9a-fA-F]{6}$/;
const clamp = (n: unknown, lo: number, hi: number, d: number) =>
  typeof n === "number" && isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;

/** Stored design is user-controlled JSON; never trust it when rendering. */
export function normalizeDesign(raw: unknown): Design {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const hex = (v: unknown) => (typeof v === "string" && HEX.test(v) ? v : undefined);
  return {
    mode: r.mode === "dark" ? "dark" : "light",
    order: r.order === "desc" ? "desc" : "asc",
    accent: hex(r.accent) ?? DEFAULT_DESIGN.accent,
    bg: hex(r.bg),
    ink: hex(r.ink),
    headingFont: HEADING_FONTS.includes(r.headingFont as string) ? (r.headingFont as string) : undefined,
    bodyFont: BODY_FONTS.includes(r.bodyFont as string) ? (r.bodyFont as string) : "Inter",
    headingScale: clamp(r.headingScale, 0.8, 1.5, 1),
    spacing: clamp(r.spacing, 0.6, 1.8, 1),
    radius: clamp(r.radius, 0, 28, 6),
    photoFx: r.photoFx === "bw" || r.photoFx === "sepia" ? r.photoFx : "none",
    anim: r.anim === "off" || r.anim === "subtle" ? r.anim : "playful",
  };
}

export function designStyle(d: Design): CSSProperties {
  const s: Record<string, string> = {
    "--t-accent": d.accent,
    "--t-body": `'${d.bodyFont}', sans-serif`,
    "--t-h": String(d.headingScale),
    "--t-gap": String(d.spacing),
    "--t-r": `${d.radius}px`,
    "--t-filter": d.photoFx === "bw" ? "grayscale(1)" : d.photoFx === "sepia" ? "sepia(.75)" : "none",
  };
  if (d.bg) s["--t-bg"] = d.bg;
  if (d.ink) s["--t-ink"] = d.ink;
  if (d.headingFont) s["--t-display"] = `'${d.headingFont}', serif`;
  return s as CSSProperties;
}

export type Photo = {
  id: string; timeline_id: string; moment_id: string; storage_path: string;
  width: number | null; height: number | null; caption: string | null; position: number;
  focal_x?: number | null; focal_y?: number | null;
};
export type Moment = {
  id: string; timeline_id: string; happened_on: string | null;
  date_precision: "day" | "month" | "year"; title: string; story: string | null; position: number;
  contributor?: string | null;
};
export type Suggestion = {
  id: string; timeline_id: string; name: string; title: string; story: string | null;
  happened_on: string | null; date_precision: "day" | "month" | "year"; photo_paths: string[]; created_at: string;
};
export type Timeline = {
  id: string; owner_id: string; slug: string; title: string; subtitle: string | null;
  intro: string | null; cover_path: string | null; template: TemplateId; design: unknown;
  published: boolean; paid_at: string | null; created_at: string; updated_at: string;
  has_password?: boolean; allow_suggestions?: boolean;
};

const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
export function formatMomentDate(m: Pick<Moment, "happened_on" | "date_precision">): string {
  if (!m.happened_on) return "";
  const [y, mo, d] = m.happened_on.split("-").map(Number);
  if (m.date_precision === "year") return String(y);
  if (m.date_precision === "month") return `${MONTHS[mo - 1]} ${y}`;
  return `${MONTHS[mo - 1]} ${d}, ${y}`;
}

/** Oldest first (undated moments last), then flipped if the design asks for newest first. */
export function sortMoments<T extends Pick<Moment, "happened_on" | "position">>(ms: T[], order: "asc" | "desc"): T[] {
  const sorted = [...ms].sort((a, b) => {
    if (a.happened_on && b.happened_on && a.happened_on !== b.happened_on) return a.happened_on < b.happened_on ? -1 : 1;
    if (!a.happened_on !== !b.happened_on) return a.happened_on ? -1 : 1;
    return a.position - b.position;
  });
  return order === "desc" ? sorted.reverse() : sorted;
}

export const RESERVED_SLUGS = ["login", "dashboard", "billing", "preview", "api", "t", "404", "admin", "pricing", "templates", "example"];
export function slugify(s: string): string {
  return s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50);
}
export function slugProblem(slug: string): string | null {
  if (!/^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/.test(slug)) return "Use 3 or more lowercase letters, numbers and dashes.";
  if (RESERVED_SLUGS.includes(slug)) return "That address is reserved.";
  return null;
}

/** Free timelines hold this many photos; a Keepsake has no total limit. Enforced in the database too. */
export const FREE_PHOTO_LIMIT = 25;

export const PACKS = [
  { id: "keepsake", name: "Keepsake", credits: 1, price: 19, note: "per timeline, once" },
  { id: "family", name: "3 Keepsakes", credits: 3, price: 49, note: "save $8" },
] as const;

export const KEEPSAKE_PERKS = [
  "Unlimited photos",
  "Family and friends can add memories, with your approval",
  "Password protection",
  "Choose your own web address",
  "No \"Made with timelinethat\" badge",
];
