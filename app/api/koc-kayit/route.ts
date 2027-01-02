import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hashPassword, EMAIL_RE, validPassword, tooMany } from "@/lib/password";
import { notifyAdmins } from "@/lib/notifyAdmins";

export const dynamic = "force-dynamic";
const clean = (v: unknown, n: number) => String(v ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, n);

// Yeni koç başvurusu: yönetici onaylayana kadar giriş yapamaz.
export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "ip";
  if (tooMany("koc-kayit:" + ip, 5, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Çok fazla deneme. Biraz sonra tekrar dene." }, { status: 429 });
  }
  const b = await req.json().catch(() => ({}));
  const name = clean(b.name, 80);
  const email = clean(b.email, 200).toLowerCase();
  const password = String(b.password || "");
  if (name.length < 3) return NextResponse.json({ error: "Ad soyadını yaz." }, { status: 400 });
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Geçerli bir e-posta yaz." }, { status: 400 });
  if (!validPassword(password)) return NextResponse.json({ error: "Şifre en az 8 karakter olmalı." }, { status: 400 });

  const [{ data: c1 }, { data: c2 }] = await Promise.all([
    supabaseAdmin.from("coaches").select("id").ilike("email", email).limit(1),
    supabaseAdmin.from("coach_registrations").select("id").ilike("email", email).limit(1),
  ]);
  if (c1?.length) {
    return NextResponse.json({ error: "Bu e-posta ile zaten bir koç hesabı var. Giriş ekranında “Şifremi unuttum” ile şifre belirleyebilirsin." }, { status: 409 });
  }
  if (c2?.length) {
    return NextResponse.json({ error: "Bu e-posta ile başvuru zaten yapılmış, onay bekliyor." }, { status: 409 });
  }

  const { error } = await supabaseAdmin.from("coach_registrations").insert({ name, email, password_hash: hashPassword(password) });
  if (error) return NextResponse.json({ error: "Başvuru oluşturulamadı." }, { status: 500 });

  const link = new URL(req.url).origin + "/yonetici";
  await notifyAdmins({
    title: "🧑‍🏫 Yeni koç başvurusu",
    body: `${name} onayını bekliyor`,
    url: "/yonetici",
    tag: "koc-basvuru",
    text: `🧑‍🏫 Yeni koç başvurusu: ${name} (${email})\nOnaylamak için: ${link}`,
  });
  return NextResponse.json({ ok: true });
}
