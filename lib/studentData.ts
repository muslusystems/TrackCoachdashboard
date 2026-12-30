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
  daysLeft: number | null; // negatifse gecikme günü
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
  id: string;
  online: boolean;
  objectionStatus: string | null;
  coachNote: string | null;
  corrected: boolean;
};
export type Progress = {
  overall: number | null;
  scoredCount: number;
  trend: { dir: "up" | "down" | "flat"; recent: number } | null;
  weakTopics: { topic: string; pct: number; n: number }[];
  recent: { title: string; createdAt: string; correct: number | null; wrong: number | null; pct: number | null; corrected: boolean }[];
  assigned: number;
  done: number;
  pending: number;
  overdue: number;
};
export type StudentData = {
  progress: Progress;
  licenseEnd: string | null;
  planQuestions: number | null;
  usedToday: number;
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
      .select("id, status, assignment_id, created_at, assignments(title, due_date, lesson_id, topic_id, deleted_at, mode)")
      .eq("student_id", studentId)
      .order("created_at", { ascending: false })
      .limit(300),
    supabaseAdmin
      .from("submissions")
      .select("id, assignment_id, drive_photo_url, score_data, gemini_analysis, created_at, corrected_at, objection_status, coach_note")
      .eq("student_id", studentId)
      .order("created_at", { ascending: false })
      .limit(300),
  ]);

  const today = istanbulDay(new Date());
  let usedToday = 0;
  for (const x of subRes.data || []) {
    if (istanbulDay(new Date((x as any).created_at)) !== today) continue;
    let o: any = (x as any).score_data;
    if (typeof o === "string") { try { o = JSON.parse(o); } catch { o = null; } }
    if (o) usedToday += (Number(o.correct_count) || 0) + (Number(o.wrong_count) || 0);
  }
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
  const topicIds = Array.from(new Set(live.map((r) => r.a.topic_id).filter(Boolean))) as string[];
  const topicName: Record<string, string> = {};
  if (topicIds.length) {
    const { data: ts } = await supabaseAdmin.from("topics").select("id, name").in("id", topicIds);
    for (const t of ts || []) topicName[(t as any).id] = (t as any).name;
  }
  const topicOf: Record<string, string | undefined> = {};
  for (const r of live) if (r.assignmentId && r.a.topic_id) topicOf[r.assignmentId] = topicName[r.a.topic_id];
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
      daysLeft: r.a.due_date ? Math.round((Date.parse(String(r.a.due_date).slice(0, 10)) - Date.parse(today)) / 86400000) : null,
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
        id: s.id as string,
        online: s.drive_photo_url === "Online test",
        objectionStatus: (s.objection_status as string | null) ?? null,
        coachNote: (s.coach_note as string | null) ?? null,
        corrected: !!s.corrected_at,
      };
    });

  // Gelişim özeti: her ödevin en son teslimi esas alınır (bot ile aynı mantık).
  const avg = (a: number[]) => (a.length ? Math.round(a.reduce((t, x) => t + x, 0) / a.length) : null);
  const latest = new Map<string, any>();
  for (const s of subRes.data || []) {
    const sid = (s as any).assignment_id as string | null;
    if (sid && infoByAssignment.has(sid) && !latest.has(sid)) latest.set(sid, s);
  }
  const done = Array.from(latest.entries()).map(([aid, s]) => ({
    aid,
    s,
    info: infoByAssignment.get(aid)!,
    sc: parseScore((s as any).score_data, (s as any).gemini_analysis),
  }));
  const scored = done.filter((x) => x.sc);
  const pctOf = (x: { sc: { correct: number; wrong: number } | null }) => Math.round((x.sc!.correct / (x.sc!.correct + x.sc!.wrong)) * 100);
  let trend: Progress["trend"] = null;
  if (scored.length >= 4) {
    const recent = avg(scored.slice(0, 3).map(pctOf))!;
    const before = avg(scored.slice(3).map(pctOf))!;
    const diff = recent - before;
    trend = { dir: diff >= 5 ? "up" : diff <= -5 ? "down" : "flat", recent };
  }
  const topicAgg = new Map<string, number[]>();
  for (const x of scored) {
    const t = topicOf[x.aid];
    if (!t) continue;
    (topicAgg.get(t) || topicAgg.set(t, []).get(t)!).push(pctOf(x));
  }
  const weakTopics = Array.from(topicAgg.entries())
    .map(([topic, v]) => ({ topic, n: v.length, pct: avg(v)! }))
    .filter((g) => g.n >= 2 && g.pct < 70)
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 3);
  const assignedSet = new Set(live.map((r) => r.assignmentId).filter(Boolean).concat(Array.from(latest.keys())) as string[]);
  const progress: Progress = {
    overall: avg(scored.map(pctOf)),
    scoredCount: scored.length,
    trend,
    weakTopics,
    recent: done.slice(0, 5).map((x) => ({
      title: x.info.title,
      createdAt: x.s.created_at as string,
      correct: x.sc ? x.sc.correct : null,
      wrong: x.sc ? x.sc.wrong : null,
      pct: x.sc ? pctOf(x) : null,
      corrected: !!x.s.corrected_at,
    })),
    assigned: assignedSet.size,
    done: Math.max(0, assignedSet.size - pending.length),
    pending: pending.length,
    overdue: pending.filter((p) => p.overdue).length,
  };

  const total = totalCorrect + totalWrong;
  const byLesson = Object.entries(lessonAgg)
    .map(([lesson, v]) => ({ lesson, ...v, pct: Math.round((v.correct / (v.correct + v.wrong)) * 100) }))
    .sort((a, b) => b.correct + b.wrong - (a.correct + a.wrong));

  return {
    progress,
    licenseEnd,
    planQuestions: stu?.plan_questions ?? null,
    usedToday,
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

// Teslim tarihine göre etiket: gecikme (kırmızı), bugün/yarın (turuncu), diğerleri etiketsiz.
export function dueBadge(daysLeft: number | null): { text: string; cls: string } | null {
  if (daysLeft == null) return null;
  if (daysLeft < 0) return { text: daysLeft === -1 ? "1 gün gecikti" : `${-daysLeft} gün gecikti`, cls: "bg-red-50 text-red-700" };
  if (daysLeft === 0) return { text: "Bugün son gün", cls: "bg-amber-100 text-amber-800" };
  if (daysLeft === 1) return { text: "Yarın son gün", cls: "bg-amber-50 text-amber-700" };
  return null;
}
