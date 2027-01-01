import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { createSession, createStudentSession } from "@/lib/session";

const EXPIRY_MS = 10 * 60 * 1000; // 10 dakika

export async function GET(request: NextRequest) {
  const nonce = request.nextUrl.searchParams.get("nonce");
  if (!nonce) {
    return NextResponse.json({ status: "error" }, { status: 400 });
  }

  // "*" kullanılır: role/student_id sütunları henüz eklenmemişse bile koç girişi bozulmaz
  const { data: token, error } = await supabaseAdmin
    .from("login_tokens")
    .select("*")
    .eq("nonce", nonce)
    .single();

  if (error || !token) {
    return NextResponse.json({ status: "not_found" });
  }

  const age = Date.now() - new Date(token.created_at).getTime();
  if (age > EXPIRY_MS) {
    await supabaseAdmin.from("login_tokens").delete().eq("nonce", nonce);
    return NextResponse.json({ status: "expired" });
  }

  if (token.role === "student") {
    if (token.status !== "confirmed" || !token.student_id) {
      return NextResponse.json({ status: "pending" });
    }
    const { data: stu } = await supabaseAdmin
      .from("students")
      .select("id, name_surname, coach_id, telegram_id, deleted_at")
      .eq("id", token.student_id)
      .single();
    if (!stu || stu.deleted_at || !stu.coach_id) {
      return NextResponse.json({ status: "pending" });
    }
    await createStudentSession({
      studentId: stu.id,
      coachId: stu.coach_id,
      telegramId: stu.telegram_id ? String(stu.telegram_id) : "",
      name: stu.name_surname || "Öğrenci",
    });
    await supabaseAdmin.from("login_tokens").delete().eq("nonce", nonce);
    return NextResponse.json({ status: "confirmed", role: "student" });
  }

  if (token.status !== "confirmed" || !token.coach_id) {
    return NextResponse.json({ status: "pending" });
  }

  const { data: coach } = await supabaseAdmin
    .from("coaches")
    .select("id, name, telegram_id")
    .eq("id", token.coach_id)
    .single();

  if (!coach) {
    return NextResponse.json({ status: "pending" });
  }

  await createSession({
    coachId: coach.id,
    telegramId: String(coach.telegram_id),
    name: coach.name,
  });

  // Tek kullanımlık — kullanıldıktan sonra sil
  await supabaseAdmin.from("login_tokens").delete().eq("nonce", nonce);

  return NextResponse.json({ status: "confirmed", role: "coach" });
}
