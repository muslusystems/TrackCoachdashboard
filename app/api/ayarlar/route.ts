import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const { data } = await supabaseAdmin.from("coaches").select("email").eq("id", s.coachId).maybeSingle();
  return NextResponse.json({ email: data?.email || "" });
}

// Haftalık rapor ve kredi bildirimlerinin gideceği e-posta (botta /email ile aynı alan).
export async function PUT(req: NextRequest) {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const email = String(body.email || "").trim().toLowerCase();
  if (!EMAIL.test(email) || email.length > 200) {
    return NextResponse.json({ error: "Geçerli bir e-posta adresi yaz." }, { status: 400 });
  }
  const { error } = await supabaseAdmin.from("coaches").update({ email }).eq("id", s.coachId);
  if (error) {
    const dup = (error as { code?: string }).code === "23505";
    return NextResponse.json(
      { error: dup ? "Bu e-posta başka bir hesapta kayıtlı. Farklı bir adres dene." : error.message },
      { status: dup ? 409 : 500 }
    );
  }
  return NextResponse.json({ ok: true, email });
}
