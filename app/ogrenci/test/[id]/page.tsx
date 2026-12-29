import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStudentSession } from "@/lib/session";
import TestSolver from "./TestSolver";
import { cleanQuestions } from "@/lib/questions";

export const dynamic = "force-dynamic";

export default async function TestPage({ params }: { params: { id: string } }) {
  const s = await getStudentSession();
  if (!s) redirect("/login");
  const { data: a } = await supabaseAdmin
    .from("assignments")
    .select("id, title, mode, answer_key_json, duration_minutes, questions_json, deleted_at")
    .eq("id", params.id)
    .maybeSingle();
  const { data: sa } = await supabaseAdmin
    .from("student_assignments")
    .select("status, started_at, deadline_at, answers_json")
    .eq("assignment_id", params.id)
    .eq("student_id", s.studentId)
    .maybeSingle();
  if (!a || a.deleted_at || a.mode !== "online" || !a.answer_key_json || !sa) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-ink-600">Bu test bulunamadı.</p>
        <Link href="/ogrenci/bekleyen" className="text-sm text-signal-600 underline">Bekleyen ödevlere dön</Link>
      </div>
    );
  }
  if (sa.status === "completed") {
    return (
      <div className="space-y-3">
        <h1 className="font-display text-xl font-semibold text-ink-900">{a.title}</h1>
        <p className="text-sm text-ink-600">Bu testi teslim ettin. Sonucu “Teslim Edilenler” sayfasında görebilirsin.</p>
        <Link href="/ogrenci/teslimler" className="text-sm text-signal-600 underline">Teslim edilenler</Link>
      </div>
    );
  }
  // Cevap anahtarı istemciye gitmez; yalnızca soru numaraları gider.
  const numbers = Object.keys(a.answer_key_json as Record<string, string>).map(Number).sort((x, y) => x - y);
  return (
    <TestSolver
      id={a.id}
      title={a.title}
      numbers={numbers}
      questions={cleanQuestions(a.questions_json)}
      durationMinutes={a.duration_minutes ?? null}
      startedAt={sa.started_at ?? null}
      deadlineAt={sa.deadline_at ?? null}
      initialAnswers={(sa.answers_json as Record<string, string>) || {}}
    />
  );
}
