import { apiFetch } from "./client";
import type { GarmentCategory } from "./tryons";

/** Mirrors backend/models/catalog.py. `image_url` is a same-origin /api path. */
export type CatalogGarment = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: GarmentCategory;
  image_url: string;
};

export function listCatalog(category?: GarmentCategory) {
  return apiFetch<CatalogGarment[]>(category ? `/api/catalog?category=${category}` : "/api/catalog");
}
