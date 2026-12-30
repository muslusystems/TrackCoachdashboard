import { NextResponse } from "next/server";
import { getSession, getStudentSession } from "@/lib/session";
import { sendPushToCoach, sendPushToStudent } from "@/lib/push";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const session = await getSession();
  const student = session ? null : await getStudentSession();
  if (!session && !student) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  try {
    const send = session ? (m: any) => sendPushToCoach(session.coachId, m) : (m: any) => sendPushToStudent(student!.studentId, m);
    const r = await send({
      title: "TrackCoach",
      body: "Bildirimler çalışıyor ✅",
      url: "/",
      tag: "test",
    });
    return NextResponse.json(r);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Hata" }, { status: 500 });
  }
}
