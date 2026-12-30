import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStudentSession } from "@/lib/session";
import { adminBot } from "@/lib/telegramBot";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Öğrenci sonuca itiraz eder. Botla aynı kayıt tutulur (objection_*), koça aynı Telegram mesajı
// ve butonlarla (düzelt/reddet) gider; böylece koçun mevcut akışı değişmez.
export async function POST(req: NextRequest) {
  const s = await getStudentSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const id = String(body.submissionId || "");
  const text = String(body.text || "").trim().slice(0, 1000);
  if (!UUID.test(id) || text.length < 5) return NextResponse.json({ error: "İtirazını biraz daha ayrıntılı yaz." }, { status: 400 });

  const { data: sub } = await supabaseAdmin
    .from("submissions")
    .select("id, assignment_id, score_data, objection_status")
    .eq("id", id)
    .eq("student_id", s.studentId)
    .maybeSingle();
  if (!sub) return NextResponse.json({ error: "Teslim bulunamadı" }, { status: 404 });
  if (sub.objection_status) return NextResponse.json({ error: "Bu teslim için zaten itiraz ettin." }, { status: 409 });

  // Yalnızca itiraz yokken yaz (çift tıklamaya karşı).
  const { data: upd } = await supabaseAdmin
    .from("submissions")
    .update({ objection_text: text, objection_status: "pending", objection_at: new Date().toISOString() })
    .eq("id", id)
    .eq("student_id", s.studentId)
    .is("objection_status", null)
    .select("id");
  if (!upd?.length) return NextResponse.json({ error: "Bu teslim için zaten itiraz ettin." }, { status: 409 });

  // Koça bildirim (başarısız olursa itiraz yine kayıtlı kalır; koç panelde görür).
  let notified = false;
  try {
    const [{ data: stu }, { data: a }] = await Promise.all([
      supabaseAdmin.from("students").select("name_surname, coach_id").eq("id", s.studentId).maybeSingle(),
      supabaseAdmin.from("assignments").select("title").eq("id", sub.assignment_id).maybeSingle(),
    ]);
    const { data: coach } = stu?.coach_id
      ? await supabaseAdmin.from("coaches").select("telegram_id").eq("id", stu.coach_id).maybeSingle()
      : { data: null };
    if (coach?.telegram_id) {
      const sc = (sub.score_data || {}) as { correct_count?: number; wrong_count?: number; wrong_questions?: number[] };
      const wq = Array.isArray(sc.wrong_questions) ? sc.wrong_questions : [];
      const msg =
        "✋ Sonuca itiraz\n\n👤 " + (stu?.name_surname || "Öğrenci") +
        "\n📚 " + (a?.title || "Ödev") +
        "\n\n🤖 Sonuç: " + (sc.correct_count ?? "-") + " doğru, " + (sc.wrong_count ?? "-") + " yanlış" +
        (wq.length ? " (yanlış: " + wq.join(", ") + ")" : "") +
        "\n\n💬 Öğrencinin itirazı:\n" + text;
      const r = await adminBot("sendMessage", {
        chat_id: coach.telegram_id,
        text: msg,
        reply_markup: {
          inline_keyboard: [[
            { text: "✏️ Sonucu düzelt", callback_data: "duzelt_" + id },
            { text: "❌ Reddet", callback_data: "reddet_" + id },
          ]],
        },
      });
      notified = !!r?.ok;
    }
  } catch {
    /* bildirim gitmediyse itiraz yine kayıtlı */
  }
  return NextResponse.json({ ok: true, notified });
}
