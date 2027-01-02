import "server-only";

// Yeni koç için Drive klasörlerini n8n akışıyla oluşturur (bot kaydındaki klasörlerin aynısı).
export async function createCoachFolders(coachId: string, name: string): Promise<boolean> {
  const hook = process.env.NEXT_PUBLIC_N8N_ODEV_ATA_WEBHOOK_URL;
  const secret = process.env.NEXT_PUBLIC_TRACKCOACH_WEBHOOK_SECRET;
  if (!hook || !secret) return false;
  try {
    const r = await fetch(hook.replace(/[^/]+\/?$/, "koc-klasor-olustur"), {
      method: "POST",
      headers: { "content-type": "application/json", "x-trackcoach-secret": secret },
      body: JSON.stringify({ coachId, name }),
      signal: AbortSignal.timeout(45000),
    });
    return r.ok;
  } catch {
    return false;
  }
}
