import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";
import { parseAnswerKey } from "@/lib/answerKey";
import { rescoreOnline } from "@/lib/rescore";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });

  const body = await request.json();
  const update: Record<string, string | null> = {};
  if (typeof body.title === "string") update.title = body.title;
  if (typeof body.description === "string") update.description = body.description;
  if (typeof body.answer_key === "string") update.answer_key = body.answer_key || null;
  if (typeof body.due_date === "string") update.due_date = body.due_date || null;
  if (typeof body.lesson_id === "string") update.lesson_id = body.lesson_id || null;
  if (typeof body.topic_id === "string") update.topic_id = body.topic_id || null;

  // Online testte anahtar değişirse sunucuda doğrula; geçerliyse sonuçlar yeniden puanlanır.
  let newKey: Record<string, string> | null = null;
  let aTitle = "";
  if (typeof body.answer_key === "string") {
    const { data: cur } = await supabaseAdmin
      .from("assignments")
      .select("title, mode, answer_key, answer_key_json")
      .eq("id", params.id)
      .eq("coach_id", session.coachId)
      .maybeSingle();
    if (cur?.mode === "online" && cur.answer_key_json) {
      const p = parseAnswerKey(body.answer_key);
      if (p.count === 0) return NextResponse.json({ error: "Online testte cevap anahtarı boş olamaz (örn. 1-A, 2-C…)." }, { status: 400 });
      if (p.missing.length || p.duplicates.length) {
        return NextResponse.json(
          {
            error:
              (p.missing.length ? `Anahtarda eksik soru: ${p.missing.join(", ")}. ` : "") +
              (p.duplicates.length ? `Çelişen cevap: ${p.duplicates.join(", ")}.` : ""),
          },
          { status: 400 }
        );
      }
      if (JSON.stringify(p.key) !== JSON.stringify(cur.answer_key_json)) {
        newKey = p.key;
        aTitle = (cur.title as string) || "Test";
      }
    }
  }
  const upd: Record<string, unknown> = { ...update };
  if (newKey) upd.answer_key_json = newKey;

  const { data, error } = await supabaseAdmin
    .from("assignments")
    .update(upd)
    .eq("id", params.id)
    .eq("coach_id", session.coachId) // kendi ödevi olmayanı güncelleyemesin
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rescore = newKey ? await rescoreOnline(params.id, aTitle, newKey) : null;
  return NextResponse.json({ assignment: data, rescore });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });

  const { error } = await supabaseAdmin
    .from("assignments")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", params.id)
    .eq("coach_id", session.coachId);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
