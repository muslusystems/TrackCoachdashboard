import "server-only";

export const NOTE_BUCKET = "calisma-notlari";
export const NOTE_MAX_BYTES = 50 * 1024 * 1024;
export const NOTE_EXT = ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "png", "jpg", "jpeg", "webp"];

// Depolama yolu için güvenli dosya adı (Türkçe karakterler ve boşluklar temizlenir).
export function safeFileName(name: string) {
  const dot = name.lastIndexOf(".");
  const ext = dot >= 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  const base = (dot >= 0 ? name.slice(0, dot) : name)
    .replace(/[ıİ]/g, "i").replace(/[şŞ]/g, "s").replace(/[ğĞ]/g, "g").replace(/[üÜ]/g, "u").replace(/[öÖ]/g, "o").replace(/[çÇ]/g, "c")
    .replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "not";
  return { ext, safe: base + (ext ? "." + ext : "") };
}
