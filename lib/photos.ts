import { supabase } from "./supabase";
import type { Photo } from "./types";

const MAX_EDGE = 2000;

/** Decode, fix rotation, shrink to at most 2000px and re-encode as JPEG, all in the browser. */
export async function resizeImage(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This browser can't read that file. Try a JPEG or PNG.");
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.86));
  if (!blob) throw new Error("Couldn't process that photo.");
  return { blob, width, height };
}

async function uploadBlob(userId: string, timelineId: string, blob: Blob): Promise<string> {
  const path = `${userId}/${timelineId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from("photos").upload(path, blob, {
    contentType: "image/jpeg",
    cacheControl: "31536000",
  });
  if (error) throw new Error(error.message);
  return path;
}

/** Upload one photo and record it against a moment. Throws with a readable message on failure. */
export async function addPhoto(opts: {
  userId: string; timelineId: string; momentId: string; file: File; position: number;
}): Promise<Photo> {
  const { blob, width, height } = await resizeImage(opts.file);
  const path = await uploadBlob(opts.userId, opts.timelineId, blob);
  const { data, error } = await supabase
    .from("photos")
    .insert({ timeline_id: opts.timelineId, moment_id: opts.momentId, storage_path: path, width, height, position: opts.position })
    .select()
    .single();
  if (error) {
    await supabase.storage.from("photos").remove([path]);
    throw new Error(error.message);
  }
  return data as Photo;
}

export async function uploadCover(userId: string, timelineId: string, file: File): Promise<string> {
  const { blob } = await resizeImage(file);
  return uploadBlob(userId, timelineId, blob);
}

export async function removeStored(paths: string[]) {
  if (paths.length) await supabase.storage.from("photos").remove(paths);
}
