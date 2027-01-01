import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";
import { adminBot } from "@/lib/telegramBot";
import { sendPushToCoach } from "@/lib/push";

export const dynamic = "force-dynamic";

// Basit sınır (sunucu örneği başına, en iyi çaba): koç başına günde 3 talep.
const sent = new Map<string, number[]>();
const DAY = 24 * 60 * 60 * 1000;
const clean = (v: unknown, n: number) => String(v ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, n);

// Koç, farklı e-postayla ödeme yaptığında yöneticiye bildirim gönderir. Mesaj saklanmaz.
export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const shopierEmail = clean(b.shopierEmail, 200);
  const orderNo = clean(b.orderNo, 60);
  const note = clean(b.note, 300);
  if (!shopierEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(shopierEmail)) {
    return NextResponse.json({ error: "Shopier'da kullandığın e-posta adresini yaz." }, { status: 400 });
  }

  const now = Date.now();
  const recent = (sent.get(s.coachId) || []).filter((t) => now - t < DAY);
  if (recent.length >= 3) {
    return NextResponse.json({ error: "Bugün en fazla 3 talep gönderebilirsin. Yöneticiye başka yoldan ulaş." }, { status: 429 });
  }

  const { data: me } = await supabaseAdmin.from("coaches").select("name_surname, email").eq("id", s.coachId).maybeSingle();
  const { data: admins } = await supabaseAdmin.from("coaches").select("id, telegram_id").eq("is_admin", true);
  if (!admins?.length) return NextResponse.json({ error: "Yönetici bulunamadı." }, { status: 503 });

  const name = clean((me as any)?.name_surname, 80) || "Koç";
  const link = new URL(req.url).origin + "/yonetici";
  const text =
    "💬 Kredi eşleşme talebi\n" +
    `Koç: ${name} (${clean((me as any)?.email, 120) || "e-posta yok"})\n` +
    `Shopier e-postası: ${shopierEmail}\n` +
    (orderNo ? `Sipariş: ${orderNo}\n` : "") +
    (note ? `Not: ${note}\n` : "") +
    `\nElle kredi tanımla: ${link}`;

  let delivered = 0;
  for (const a of admins as { id: string; telegram_id: string | null }[]) {
    try {
      const r = await sendPushToCoach(a.id, { title: "💬 Kredi eşleşme talebi", body: `${name}: ${shopierEmail}`, url: "/yonetici", tag: "kredi-talep" });
      if (r.sent > 0) delivered++;
    } catch { /* yok say */ }
    if (a.telegram_id) {
      try {
        const j = await adminBot("sendMessage", { chat_id: String(a.telegram_id), text });
        if (j?.ok) delivered++;
      } catch { /* yok say */ }
    }
  }
  if (!delivered) return NextResponse.json({ error: "Bildirim gönderilemedi. Biraz sonra tekrar dene." }, { status: 502 });
  sent.set(s.coachId, [...recent, now]);
  return NextResponse.json({ ok: true });
}
