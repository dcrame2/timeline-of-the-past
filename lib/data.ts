import { supabase } from "./supabase";
import type { Moment, Photo, Timeline } from "./types";

export type Loaded = { timeline: Timeline; moments: Moment[]; photos: Photo[] };

/** Load one timeline with its moments and photos. Row-level security decides what is visible. */
export async function loadTimeline(id: string): Promise<Loaded | null> {
  const [t, m, p] = await Promise.all([
    supabase.from("timelines").select("*").eq("id", id).maybeSingle(),
    supabase.from("moments").select("*").eq("timeline_id", id).order("position"),
    supabase.from("photos").select("*").eq("timeline_id", id).order("position"),
  ]);
  if (t.error || !t.data) return null;
  return { timeline: t.data as Timeline, moments: (m.data ?? []) as Moment[], photos: (p.data ?? []) as Photo[] };
}
