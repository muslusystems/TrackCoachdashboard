import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

// Koçun öğrencileri ve her birinin son haftalık raporu (geçmiş için ?student=<id>).
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });

  const { data: stus, error: e1 } = await supabaseAdmin
    .from("students")
    .select("id, name_surname")
    .eq("coach_id", session.coachId)
    .is("deleted_at", null)
    .order("name_surname");
  if (e1) return NextResponse.json({ error: e1.message }, { status: 500 });
  const students = (stus || []).map((s: any) => ({ id: s.id as string, name: s.name_surname as string }));

  const studentId = new URL(req.url).searchParams.get("student");
  if (!studentId) return NextResponse.json({ students });
  if (!students.some((s) => s.id === studentId)) {
    return NextResponse.json({ error: "Öğrenci bulunamadı" }, { status: 404 });
  }

  const { data, error } = await supabaseAdmin
    .from("weekly_reports")
    .select("id, week_start, week_end, report_text, created_at")
    .eq("student_id", studentId)
    .eq("coach_id", session.coachId)
    .order("week_end", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(12);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ students, reports: data || [] });
}
