import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";
import { isValidKey } from "@/lib/answerKey";
import { cleanQuestions } from "@/lib/questions";

// Koç, atanmış bir ödevi online teste çevirir (cevap anahtarı + opsiyonel süre).
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const body = await request.json().catch(() => ({}));
  if (!isValidKey(body.answerKey)) return NextResponse.json({ error: "Geçersiz cevap anahtarı" }, { status: 400 });
  const dur = Number(body.durationMinutes);
  const duration = Number.isFinite(dur) && dur >= 1 && dur <= 600 ? Math.round(dur) : null;

  let questions = null;
  if (body.questions != null) {
    questions = cleanQuestions(body.questions);
    if (!questions) return NextResponse.json({ error: "Geçersiz sorular" }, { status: 400 });
  }
  const { data, error } = await supabaseAdmin
    .from("assignments")
    .update({ mode: "online", answer_key_json: body.answerKey, duration_minutes: duration, questions_json: questions })
    .eq("id", params.id)
    .eq("coach_id", session.coachId)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Ödev bulunamadı" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
