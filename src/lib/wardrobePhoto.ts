// 22.12 (PR #56, Merkez 18.12 madde 4): gardırop fotoğrafı yardımcıları (saf, test edilebilir).
// Fotoğraf yüklemeden önce cihazda küçültülür; dosya adı kullanıcı metninden değil rastgele kimlikten oluşur.

export function scaledSize(width: number, height: number, maxSide = 1600): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (!longest || longest <= maxSide) return { width, height };
  const k = maxSide / longest;
  return { width: Math.round(width * k), height: Math.round(height * k) };
}

const SAFE_EXT = new Set(["jpg", "jpeg", "png", "webp", "heic", "heif"]);

export function wardrobeImageKey(userId: string, fileName: string, id: string): string {
  const m = /\.([A-Za-z0-9]{1,5})$/.exec(fileName.trim());
  const ext = m ? m[1].toLowerCase() : "";
  return `${userId}/${id}.${SAFE_EXT.has(ext) ? ext : "jpg"}`;
}

type HasPhoto = { imageUrl?: string | null };
/** Görsel deneme panosu yalnız fotoğraflı parça varken anlamlıdır. */
export const canTryOn = (items: HasPhoto[]) => items.some((i) => !!i.imageUrl);
/** Kombin önerisi en az bir kayıtlı parça ister. */
export const canSuggest = (items: unknown[]) => items.length > 0;

/** Tarayıcıda fotoğrafı JPEG olarak küçültür; desteklenmezse ya da hata olursa orijinal dosya döner. */
export async function downscalePhoto(file: File, maxSide = 1600): Promise<Blob> {
  try {
    if (typeof createImageBitmap !== "function" || typeof document === "undefined") return file;
    const bmp = await createImageBitmap(file);
    const { width, height } = scaledSize(bmp.width, bmp.height, maxSide);
    if (width === bmp.width && height === bmp.height && file.size < 2_000_000) return file;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file;
  }
}
