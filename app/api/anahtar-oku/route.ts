import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Koçun yüklediği çözüm PDF'i/görselinden cevap anahtarını n8n üzerinden okur.
// Sonuç yalnızca öneridir; koç Ödev Ata ekranında kontrol edip onaylar.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ ok: false, error: "Yetkisiz" }, { status: 401 });

  const secret = process.env.NEXT_PUBLIC_TRACKCOACH_WEBHOOK_SECRET || process.env.TRACKCOACH_WEBHOOK_SECRET;
  const base = process.env.NEXT_PUBLIC_N8N_ODEV_ATA_WEBHOOK_URL;
  if (!secret || !base) return NextResponse.json({ ok: false, error: "Sunucu ayarı eksik" }, { status: 500 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ ok: false, error: "Dosya yok" }, { status: 400 });
  if (file.size > 12 * 1024 * 1024) return NextResponse.json({ ok: false, error: "Dosya çok büyük (en fazla 12 MB)" }, { status: 400 });

  const out = new FormData();
  out.set("data", file, file.name);
  try {
    const res = await fetch(base.replace(/[^/]+\/?$/, "anahtar-oku"), {
      method: "POST",
      headers: { "x-trackcoach-secret": secret },
      body: out,
    });
    const j = await res.json().catch(() => null);
    if (!res.ok || !j) return NextResponse.json({ ok: false, error: "Anahtar okunamadı" }, { status: 502 });
    return NextResponse.json(j);
  } catch {
    return NextResponse.json({ ok: false, error: "Okuma servisine ulaşılamadı" }, { status: 502 });
  }
}
