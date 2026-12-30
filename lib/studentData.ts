import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { parseScore } from "@/lib/scoring";

export type StudentAssignment = {
  id: string;
  assignmentId: string | null;
  status: string;
  title: string;
  due: string | null;
  lesson: string;
  overdue: boolean;
  online: boolean;
};
export type StudentSubmission = {
  assignmentId: string | null;
  title: string;
  lesson: string;
  createdAt: string;
  correct: number | null;
  wrong: number | null;
  pct: number | null;
  comment: string | null;
  wrongQuestions: number[];
};
export type StudentData = {
  licenseEnd: string | null;
  planQuestions: number | null;
  active: boolean;
  today: string;
  pending: StudentAssignment[];
  submissions: StudentSubmission[];
  totalCorrect: number;
  totalWrong: number;
  pct: number | null;
  byLesson: { lesson: string; correct: number; wrong: number; pct: number }[];
};

// Yapay zekâ analizinden öğrenciye gösterilecek yorum metni.
function commentOf(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(String(raw).replace(/```json/gi, "").replace(/```/g, "").trim());
    return typeof o.comment === "string" && o.comment.trim() ? o.comment.trim() : null;
  } catch {
    return String(raw).trim() || null;
  }
}

const istanbulDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });

// Öğrenci sayfalarının ortak verisi. Her sorgu oturumdaki studentId ile sınırlıdır.
export async function getStudentData(studentId: string): Promise<StudentData> {
  const [stuRes, saRes, subRes] = await Promise.all([
    supabaseAdmin.from("students").select("license_end_date, plan_questions").eq("id", studentId).maybeSingle(),
    supabaseAdmin
      .from("student_assignments")
      .select("id, status, assignment_id, created_at, assignments(title, due_date, lesson_id, deleted_at, mode)")
      .eq("student_id", studentId)
      .order("created_at", { ascending: false })
      .limit(300),
    supabaseAdmin
      .from("submissions")
      .select("assignment_id, score_data, gemini_analysis, created_at")
      .eq("student_id", studentId)
      .order("created_at", { ascending: false })
      .limit(300),
  ]);

  const today = istanbulDay(new Date());
  const stu = (stuRes.data || null) as { license_end_date?: string | null; plan_questions?: number | null } | null;
  const licenseEnd = stu?.license_end_date ?? null;

  const rows = (saRes.data || []).map((r: any) => {
    const a = Array.isArray(r.assignments) ? r.assignments[0] : r.assignments;
    return { id: r.id as string, status: r.status as string, assignmentId: (r.assignment_id as string) ?? null, a };
  });
  const live = rows.filter((r) => r.a && !r.a.deleted_at && r.a.title);

  const lessonIds = Array.from(new Set(live.map((r) => r.a.lesson_id).filter(Boolean))) as string[];
  const lessonName: Record<string, string> = {};
  if (lessonIds.length) {
    const { data: ls } = await supabaseAdmin.from("lessons").select("id, name").in("id", lessonIds);
    for (const l of ls || []) lessonName[(l as any).id] = (l as any).name;
  }
  const infoByAssignment = new Map<string, { title: string; lesson: string }>();
  for (const r of live) {
    if (r.assignmentId) {
      infoByAssignment.set(r.assignmentId, {
        title: r.a.title,
        lesson: (r.a.lesson_id && lessonName[r.a.lesson_id]) || "Derssiz",
      });
    }
  }

  const pending: StudentAssignment[] = live
    .filter((r) => r.status === "pending")
    .map((r) => ({
      id: r.id,
      assignmentId: r.assignmentId,
      status: r.status,
      title: r.a.title,
      due: r.a.due_date ?? null,
      lesson: (r.a.lesson_id && lessonName[r.a.lesson_id]) || "Derssiz",
      overdue: !!r.a.due_date && String(r.a.due_date).slice(0, 10) < today,
      online: r.a.mode === "online",
    }))
    .sort((x, y) => (x.due || "9999").localeCompare(y.due || "9999"));

  let totalCorrect = 0;
  let totalWrong = 0;
  const lessonAgg: Record<string, { correct: number; wrong: number }> = {};
  const submissions: StudentSubmission[] = (subRes.data || [])
    .filter((s: any) => !s.assignment_id || infoByAssignment.has(s.assignment_id))
    .map((s: any) => {
      const sc = parseScore(s.score_data, s.gemini_analysis);
      const info = s.assignment_id ? infoByAssignment.get(s.assignment_id) : undefined;
      const lesson = info?.lesson || "Derssiz";
      if (sc) {
        totalCorrect += sc.correct;
        totalWrong += sc.wrong;
        const agg = (lessonAgg[lesson] ||= { correct: 0, wrong: 0 });
        agg.correct += sc.correct;
        agg.wrong += sc.wrong;
      }
      return {
        assignmentId: s.assignment_id ?? null,
        title: info?.title || "Teslim",
        lesson,
        createdAt: s.created_at as string,
        correct: sc ? sc.correct : null,
        wrong: sc ? sc.wrong : null,
        pct: sc ? Math.round((sc.correct / (sc.correct + sc.wrong)) * 100) : null,
        comment: commentOf(s.gemini_analysis),
        wrongQuestions: sc ? sc.wrongQuestions : [],
      };
    });

  const total = totalCorrect + totalWrong;
  const byLesson = Object.entries(lessonAgg)
    .map(([lesson, v]) => ({ lesson, ...v, pct: Math.round((v.correct / (v.correct + v.wrong)) * 100) }))
    .sort((a, b) => b.correct + b.wrong - (a.correct + a.wrong));

  return {
    licenseEnd,
    planQuestions: stu?.plan_questions ?? null,
    active: !!licenseEnd && licenseEnd >= today,
    today,
    pending,
    submissions,
    totalCorrect,
    totalWrong,
    pct: total > 0 ? Math.round((totalCorrect / total) * 100) : null,
    byLesson,
  };
}

export const fmtDay = (d: string | null) =>
  d
    ? new Date(d).toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "Europe/Istanbul" })
    : "Son tarih yok";
