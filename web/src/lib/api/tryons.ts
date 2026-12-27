import { apiFetch } from "./client";

/** Mirrors backend/models/tryons.py. */
export type TryOnStatus = "pending" | "processing" | "done" | "failed";
export type GarmentCategory = "kurta" | "shalwar_kameez" | "waistcoat";

export type TryOn = {
  id: string;
  status: TryOnStatus;
  category: GarmentCategory;
  /** Set when the garment came from the catalogue. */
  catalog_garment_id: string | null;
  person_image_url: string | null;
  garment_image_url: string | null;
  result_url: string | null;
  /** Set when status is "failed"; the credit has been refunded by then. */
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
};

export type TryOnPage = { items: TryOn[]; next_before: string | null };

export function isFinished(tryon: TryOn) {
  return tryon.status === "done" || tryon.status === "failed";
}

export type GarmentChoice = { catalogId: string } | { photo: Blob; category: GarmentCategory };

/**
 * Starts a try-on (costs 1 credit) with a catalogue garment or your own garment photo.
 * Answers straight away with status "pending".
 */
export function startTryOn(input: { person: Blob; garment: GarmentChoice }) {
  const form = new FormData();
  form.append("person_image", input.person, "person.jpg");
  if ("catalogId" in input.garment) {
    form.append("garment_id", input.garment.catalogId);
  } else {
    form.append("garment_image", input.garment.photo, "garment.jpg");
    form.append("category", input.garment.category);
  }
  return apiFetch<TryOn>("/api/tryons", { method: "POST", body: form });
}

export function getTryOn(id: string) {
  return apiFetch<TryOn>(`/api/tryons/${encodeURIComponent(id)}`);
}

/** The user's try-ons, newest first. Pass `next_before` from the previous page for older ones. */
export function listTryOns(before?: string, limit = 24) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) params.set("before", before);
  return apiFetch<TryOnPage>(`/api/tryons?${params}`);
}

/** Deletes a finished try-on and its photos for good. Credits are not affected. */
export function deleteTryOn(id: string) {
  return apiFetch<void>(`/api/tryons/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/** A link that downloads instead of opening, for Cloudinary images; other URLs unchanged. */
export function downloadUrl(url: string) {
  return url.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)/, "$1fl_attachment/");
}
