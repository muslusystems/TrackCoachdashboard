import Link from "next/link";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getStudentSession } from "@/lib/session";
import TestSolver from "./TestSolver";
import ResultView from "./ResultView";
import PdfPages from "./PdfPages";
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
    const key = a.answer_key_json as Record<string, string>;
    const mine = (sa.answers_json as Record<string, string>) || {};
    const nums = Object.keys(key).map(Number).sort((x, y) => x - y);
    return (
      <div className="space-y-6">
        <ResultView
          id={a.id}
          title={a.title}
          correct={sc.correct_count ?? 0}
          wrong={sc.wrong_count ?? 0}
          blank={sc.blank_count ?? 0}
        />
        <div>
          <h2 className="mb-2 font-display text-lg font-semibold text-ink-900">Sorular</h2>
          <div className="h-[70vh] min-h-[360px]">
            <PdfPages src={`/api/ogrenci/test/${a.id}/pdf`} downloadHref={`/api/odev-indir/${a.id}`} />
          </div>
        </div>
        <div>
          <h2 className="mb-2 font-display text-lg font-semibold text-ink-900">Cevaplarım</h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {nums.map((n) => {
              const m = mine[String(n)];
              const ok = m && m === key[String(n)];
              return (
                <li key={n} className={"rounded-md border px-3 py-2 text-sm " + (!m ? "border-ink-100 bg-ink-50 text-ink-600" : ok ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-800")}>
                  <span className="font-semibold">{n}.</span>{" "}
                  {m ? (ok ? `${m} ✓` : `${m} ✗ · doğru: ${key[String(n)]}`) : `boş · doğru: ${key[String(n)]}`}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-ink-400">Açıklamalar için “Değerlendirme sonucunu gör”e bak.</p>
        </div>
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
