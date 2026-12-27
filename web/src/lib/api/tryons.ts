import { apiFetch } from "./client";

/** Mirrors backend/models/tryons.py. */
export type TryOnStatus = "pending" | "processing" | "done" | "failed";
export type GarmentCategory = "kurta" | "shalwar_kameez" | "waistcoat";

export type TryOn = {
  id: string;
  status: TryOnStatus;
  category: GarmentCategory;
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

/** Starts a try-on (costs 1 credit). Answers straight away with status "pending". */
export function startTryOn(input: { person: Blob; garment: Blob; category: GarmentCategory }) {
  const form = new FormData();
  form.append("person_image", input.person, "person.jpg");
  form.append("garment_image", input.garment, "garment.jpg");
  form.append("category", input.category);
  return apiFetch<TryOn>("/api/tryons", { method: "POST", body: form });
}

export function getTryOn(id: string) {
  return apiFetch<TryOn>(`/api/tryons/${encodeURIComponent(id)}`);
}

/** A link that downloads instead of opening, for Cloudinary images; other URLs unchanged. */
export function downloadUrl(url: string) {
  return url.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)/, "$1fl_attachment/");
}
