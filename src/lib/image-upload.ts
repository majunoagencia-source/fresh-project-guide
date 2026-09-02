import { supabase } from "@/integrations/supabase/client";

const BUCKET = "course-covers";
/** 1 ano — reduz drasticamente o egress em cache (revalidações repetidas). */
export const LONG_CACHE = "31536000";

/**
 * Comprime uma imagem no navegador antes do upload:
 * redimensiona para no máximo `maxSize` px no maior lado e converte para WebP.
 * Se algo falhar, devolve o arquivo original (nunca bloqueia o upload).
 */
export async function compressImage(file: File, maxSize = 1200, quality = 0.82): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") {
    return file;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);

    const blob: Blob | null = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/webp", quality)
    );
    if (!blob || blob.size >= file.size) return file;

    const name = file.name.replace(/\.[^.]+$/, "") + ".webp";
    return new File([blob], name, { type: "image/webp" });
  } catch {
    return file;
  }
}

/**
 * Faz upload de uma capa/imagem já otimizada e devolve a URL pública.
 * `prefix` gera o nome final: `${prefix}${timestamp}.webp`
 */
export async function uploadOptimizedImage(
  file: File,
  prefix = ""
): Promise<{ url: string | null; error: string | null }> {
  const optimized = await compressImage(file);
  const ext = optimized.name.split(".").pop() || "webp";
  const fileName = `${prefix}${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(fileName, optimized, { cacheControl: LONG_CACHE, contentType: optimized.type });

  if (error) return { url: null, error: error.message };

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(fileName);
  return { url: data.publicUrl, error: null };
}

/** Upload de arquivo genérico (PDF, zip, etc.) apenas com cache longo. */
export async function uploadFileWithCache(
  file: File,
  fileName: string
): Promise<{ url: string | null; error: string | null }> {
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(fileName, file, { cacheControl: LONG_CACHE });
  if (error) return { url: null, error: error.message };
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(fileName);
  return { url: data.publicUrl, error: null };
}
