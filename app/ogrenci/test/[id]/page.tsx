import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStudentSession } from "@/lib/session";
import TestSolver from "./TestSolver";
import ResultView from "./ResultView";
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
    const { data: sub } = await supabaseAdmin
      .from("submissions")
      .select("score_data")
      .eq("assignment_id", params.id)
      .eq("student_id", s.studentId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const sc = (sub?.score_data || {}) as { correct_count?: number; wrong_count?: number; blank_count?: number };
    return (
      <ResultView
        id={a.id}
        title={a.title}
        correct={sc.correct_count ?? 0}
        wrong={sc.wrong_count ?? 0}
        blank={sc.blank_count ?? 0}
      />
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
