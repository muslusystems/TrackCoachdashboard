import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

// Koça ait ya da sahibi tanımsız (eski) konular; [id] rotalarındaki kuralla aynı.
export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });

  const { data, error } = await supabaseAdmin
    .from("topics")
    .select("*")
    .or(`coach_id.eq.${session.coachId},coach_id.is.null`)
    .order("name");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ topics: data });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 60) : "";
  const lessonId = typeof body?.lesson_id === "string" ? body.lesson_id : "";
  if (!name || !lessonId) return NextResponse.json({ error: "Eksik alan" }, { status: 400 });

  // Konu yalnızca koçun erişebildiği bir derse eklenebilir
  const { data: lesson } = await supabaseAdmin
    .from("lessons")
    .select("id")
    .eq("id", lessonId)
    .or(`coach_id.eq.${session.coachId},coach_id.is.null`)
    .maybeSingle();
  if (!lesson) return NextResponse.json({ error: "Ders bulunamadı" }, { status: 404 });

  const { data, error } = await supabaseAdmin
    .from("topics")
    .insert([{ name, lesson_id: lessonId, coach_id: session.coachId }])
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ topic: data });
}
