import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

// Koçun onay bekleyen öğrenci kayıtları
export async function GET() {
  const s = await getSession();
  if (!s) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const { data, error } = await supabaseAdmin
    .from("student_registrations")
    .select("id, name_surname, email, created_at")
    .eq("coach_id", s.coachId)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const { data: resets } = await supabaseAdmin
    .from("students")
    .select("id, name_surname, email, reset_requested_at")
    .eq("coach_id", s.coachId)
    .is("deleted_at", null)
    .not("reset_requested_at", "is", null)
    .order("reset_requested_at", { ascending: false });
  return NextResponse.json({ items: data || [], resets: resets || [] });
}
