import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hashPassword, EMAIL_RE, validPassword, tooMany } from "@/lib/password";
import { adminBot } from "@/lib/telegramBot";
import { sendPushToCoach } from "@/lib/push";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clean = (v: unknown, n: number) => String(v ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, n);

// Kayıt sayfası koçun adını göstermek için çağırır: ?k=<coachId>
export async function GET(req: Request) {
  const k = new URL(req.url).searchParams.get("k") || "";
  if (!UUID.test(k)) return NextResponse.json({ error: "Geçersiz bağlantı" }, { status: 404 });
  const { data } = await supabaseAdmin.from("coaches").select("name").eq("id", k).maybeSingle();
  if (!data) return NextResponse.json({ error: "Geçersiz bağlantı" }, { status: 404 });
  return NextResponse.json({ coach: (data as any).name || "Koçun" });
}

// Öğrenci kayıt isteği: onay bekleyen kayıt oluşturur, öğrenci koç onaylayana kadar giriş yapamaz.
export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "ip";
  if (tooMany("kayit:" + ip, 10, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Çok fazla deneme. Biraz sonra tekrar dene." }, { status: 429 });
  }
  const b = await req.json().catch(() => ({}));
  const coachId = String(b.coachId || "");
  const name = clean(b.name, 80);
  const email = clean(b.email, 200).toLowerCase();
  const password = String(b.password || "");
  if (!UUID.test(coachId)) return NextResponse.json({ error: "Geçersiz bağlantı" }, { status: 400 });
  if (name.length < 3) return NextResponse.json({ error: "Ad soyadını yaz." }, { status: 400 });
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Geçerli bir e-posta yaz." }, { status: 400 });
  if (!validPassword(password)) return NextResponse.json({ error: "Şifre en az 8 karakter olmalı." }, { status: 400 });

  const { data: coach } = await supabaseAdmin.from("coaches").select("id, telegram_id").eq("id", coachId).maybeSingle();
  if (!coach) return NextResponse.json({ error: "Geçersiz bağlantı" }, { status: 404 });

  const [{ data: s1 }, { data: s2 }] = await Promise.all([
    supabaseAdmin.from("students").select("id").ilike("email", email).is("deleted_at", null).limit(1),
    supabaseAdmin.from("student_registrations").select("id").ilike("email", email).limit(1),
  ]);
  if (s1?.length || s2?.length) {
    return NextResponse.json({ error: "Bu e-posta ile zaten bir kayıt var. Giriş yapmayı dene ya da koçuna haber ver." }, { status: 409 });
  }

  const { error } = await supabaseAdmin
    .from("student_registrations")
    .insert({ coach_id: coachId, name_surname: name, email, password_hash: hashPassword(password) });
  if (error) return NextResponse.json({ error: "Kayıt oluşturulamadı." }, { status: 500 });

  // Koça bildirim: yanıt dönmeden önce beklenir (sunucusuz ortamda arka plan işi yanıttan sonra kesilir)
  const link = new URL(req.url).origin + "/kayit-talepleri";
  const tg = (coach as any).telegram_id;
  await Promise.allSettled([
    sendPushToCoach(coachId, { title: "👤 Yeni öğrenci kaydı", body: name + " onayını bekliyor", url: "/kayit-talepleri", tag: "kayit-talebi" }),
    tg ? adminBot("sendMessage", { chat_id: String(tg), text: `👤 Yeni öğrenci kaydı: ${name}\nOnaylamak için: ${link}` }) : Promise.resolve(),
  ]);
  return NextResponse.json({ ok: true });
}
