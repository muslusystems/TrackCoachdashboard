import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";
import { parseScore } from "@/lib/scoring";

export const dynamic = "force-dynamic";

// Koçun öğrencilerinin itirazları (bekleyenler önce).
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });

  const { data: stus } = await supabaseAdmin
    .from("students")
    .select("id, name_surname")
    .eq("coach_id", session.coachId);
  const names = new Map((stus || []).map((s: any) => [s.id as string, s.name_surname as string]));
  const ids = [...names.keys()];
  if (!ids.length) return NextResponse.json({ items: [], pending: 0 });

  const { data: subs, error } = await supabaseAdmin
    .from("submissions")
    .select("id, student_id, assignment_id, score_data, gemini_analysis, objection_text, objection_status, objection_at, coach_note, corrected_at, original_score_data")
    .in("student_id", ids)
    .not("objection_status", "is", null)
    .order("objection_at", { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const aIds = [...new Set((subs || []).map((s: any) => s.assignment_id))];
  const { data: as } = aIds.length
    ? await supabaseAdmin.from("assignments").select("id, title").in("id", aIds)
    : { data: [] as any[] };
  const titles = new Map((as || []).map((a: any) => [a.id as string, a.title as string]));

  const items = (subs || []).map((s: any) => {
    const sc = parseScore(s.score_data, s.gemini_analysis);
    const old = s.original_score_data ? parseScore(s.original_score_data, null) : null;
    return {
      id: s.id,
      student: names.get(s.student_id) || "Öğrenci",
      title: titles.get(s.assignment_id) || "Ödev",
      text: s.objection_text,
      status: s.objection_status as string,
      at: s.objection_at,
      note: s.coach_note,
      score: sc,
      oldScore: old,
    };
  });
  items.sort((a, b) => (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1));
  return NextResponse.json({ items, pending: items.filter((i) => i.status === "pending").length });
}
