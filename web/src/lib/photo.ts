/**
 * Prepares a photo in the browser before upload: applies the phone's rotation, fits the
 * whole picture into a 3:4 frame on white (the try-on model works at 768x1024, so nothing
 * is stretched or cropped), and re-encodes it as a JPEG of a few hundred KB. Big phone
 * photos upload fast this way, even on mobile data.
 */

export const PHOTO_WIDTH = 1152;
export const PHOTO_HEIGHT = 1536;
const MAX_ORIGINAL_BYTES = 25 * 1024 * 1024;
const MIN_SIDE = 300;

export class PhotoError extends Error {}

export async function preparePhoto(file: File): Promise<Blob> {
  if (file.type && !file.type.startsWith("image/")) {
    throw new PhotoError("That file isn't a photo. Choose a JPEG, PNG or WebP image.");
  }
  if (file.size > MAX_ORIGINAL_BYTES) {
    throw new PhotoError("That photo is over 25 MB. Choose a smaller one.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new PhotoError("We couldn't open that photo. Choose a JPEG, PNG or WebP image.");
  }

  try {
    if (Math.min(bitmap.width, bitmap.height) < MIN_SIDE) {
      throw new PhotoError(`That photo is too small. Use one at least ${MIN_SIDE} pixels on each side.`);
    }
    const canvas = document.createElement("canvas");
    canvas.width = PHOTO_WIDTH;
    canvas.height = PHOTO_HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) throw new PhotoError("Your browser couldn't prepare the photo. Try another browser.");

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, PHOTO_WIDTH, PHOTO_HEIGHT);
    const scale = Math.min(PHOTO_WIDTH / bitmap.width, PHOTO_HEIGHT / bitmap.height);
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, (PHOTO_WIDTH - width) / 2, (PHOTO_HEIGHT - height) / 2, width, height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) throw new PhotoError("Your browser couldn't prepare the photo. Try another browser.");
    return blob;
  } finally {
    bitmap.close();
  }
}
