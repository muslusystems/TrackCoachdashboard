import { NextResponse } from "next/server";
import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Gövde (isteğe bağlı): { role: "student" }. Boşsa koç girişidir.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const role = body && body.role === "student" ? "student" : "coach";
  const nonce = crypto.randomBytes(16).toString("hex");

  const row: Record<string, unknown> = { nonce, status: "pending" };
  // role sütunu yalnızca öğrenci girişinde yazılır; sütun henüz eklenmemişse koç girişi etkilenmez
  if (role === "student") row.role = "student";
  const { error } = await supabaseAdmin.from("login_tokens").insert(row);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const botUsername =
    role === "student"
      ? process.env.NEXT_PUBLIC_TELEGRAM_STUDENT_BOT_USERNAME ||
        process.env.TELEGRAM_BOT_USERNAME ||
        "TrackCoachBot"
      : process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME;
  const deepLink = `https://t.me/${botUsername}?start=login_${nonce}`;

  return NextResponse.json({ nonce, deepLink });
}
