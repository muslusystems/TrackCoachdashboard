import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { scoreAnswers, type AnswerKey } from "@/lib/answerKey";
import { parseScore } from "@/lib/scoring";
import { sendPushToStudent } from "@/lib/push";

// Cevap anahtarı düzeltilince, teslim edilmiş tüm online sonuçları yeniden puanlar.
// Sonucu değişen öğrencilere: ilk özet yazılır, yapay zekâ yorumu yeniden hazırlanır, bildirim gider.
export async function rescoreOnline(assignmentId: string, title: string, key: AnswerKey) {
  const { data: links } = await supabaseAdmin
    .from("student_assignments")
    .select("student_id, answers_json")
    .eq("assignment_id", assignmentId)
    .eq("status", "completed");
  const changed: { subId: string; studentId: string; answers: Record<string, string>; score: ReturnType<typeof scoreAnswers> }[] = [];

  for (const l of links || []) {
    const answers = (l.answers_json || {}) as Record<string, string>;
    const { data: sub } = await supabaseAdmin
      .from("submissions")
      .select("id, score_data, gemini_analysis, original_score_data")
      .eq("assignment_id", assignmentId)
      .eq("student_id", l.student_id)
      .eq("drive_photo_url", "Online test")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!sub) continue;
    const score = scoreAnswers(key, answers);
    const old = parseScore(sub.score_data as any, sub.gemini_analysis as string | null);
    const same =
      old &&
      old.correct === score.correct_count &&
      old.wrong === score.wrong_count &&
      JSON.stringify([...old.wrongQuestions].sort((a, b) => a - b)) === JSON.stringify(score.wrong_questions);
    if (same) continue;
    const parts = [`${score.correct_count} doğru, ${score.wrong_count} yanlış, ${score.blank_count} boş.`];
    if (score.wrong_questions.length) parts.push(`Yanlış yapılan sorular: ${score.wrong_questions.join(", ")}.`);
    const { error } = await supabaseAdmin
      .from("submissions")
      .update({
        score_data: {
          correct_count: score.correct_count,
          wrong_count: score.wrong_count,
          blank_count: score.blank_count,
          wrong_questions: score.wrong_questions,
        },
        gemini_analysis: JSON.stringify({
          correct_count: score.correct_count,
          wrong_count: score.wrong_count,
          wrong_questions: score.wrong_questions,
          comment: parts.join(" ") + "\nKoçun cevap anahtarını düzeltmesi üzerine sonucun yeniden hesaplandı. Açıklamalar hazırlanıyor.",
        }),
        original_score_data: sub.original_score_data ?? sub.score_data ?? null,
        corrected_at: new Date().toISOString(),
      })
      .eq("id", sub.id);
    if (!error) changed.push({ subId: sub.id as string, studentId: l.student_id as string, answers, score });
  }

  const base = process.env.NEXT_PUBLIC_N8N_ODEV_ATA_WEBHOOK_URL;
  const secret = process.env.NEXT_PUBLIC_TRACKCOACH_WEBHOOK_SECRET || process.env.TRACKCOACH_WEBHOOK_SECRET;
  await Promise.all(
    changed.map(async (c) => {
      if (base && secret) {
        try {
          await fetch(base.replace(/[^/]+\/?$/, "online-yorum"), {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-trackcoach-secret": secret },
            body: JSON.stringify({
              submissionId: c.subId,
              assignmentId,
              key,
              answers: c.answers,
              correct: c.score.correct_count,
              wrong: c.score.wrong_count,
              blank: c.score.blank_count,
              wrongQuestions: c.score.wrong_questions,
            }),
            signal: AbortSignal.timeout(8000),
          });
        } catch {
          /* ilk özet kalır */
        }
      }
      try {
        await sendPushToStudent(c.studentId, {
          title: "✏️ Sonucun güncellendi",
          body: `"${title}" için cevap anahtarı düzeltildi, sonucun yeniden hesaplandı.`,
          url: "/ogrenci/teslimler?ac=" + assignmentId,
          tag: "anahtar-" + assignmentId,
        });
      } catch {
        /* bildirim gitmezse sorun değil */
      }
    })
  );
  return { total: (links || []).length, changed: changed.length };
}
