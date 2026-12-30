import "server-only";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isAdminCoach } from "@/lib/admin";

export const istanbulToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });

// Bugün çözülen soru sayısı (doğru + yanlış). Botla aynı sayım: submissions.score_data.
export async function usedToday(studentId: string): Promise<number> {
  const { data } = await supabaseAdmin
    .from("submissions")
    .select("score_data")
    .eq("student_id", studentId)
    .gte("created_at", `${istanbulToday()}T00:00:00+03:00`);
  let used = 0;
  for (const r of data || []) {
    let o: any = (r as any).score_data;
    if (typeof o === "string") { try { o = JSON.parse(o); } catch { o = null; } }
    if (o) used += (Number(o.correct_count) || 0) + (Number(o.wrong_count) || 0);
  }
  return used;
}

// Teste başlamadan önce: lisans + günlük soru hakkı (bot ile aynı kural). Yönetici koçların öğrencileri muaf.
export async function checkTestAccess(studentId: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const { data: stu } = await supabaseAdmin
    .from("students")
    .select("license_end_date, plan_questions, coach_id")
    .eq("id", studentId)
    .maybeSingle();
  if (!stu) return { ok: false, message: "Öğrenci bulunamadı." };
  if (stu.coach_id && (await isAdminCoach(stu.coach_id as string))) return { ok: true };
  const end = stu.license_end_date ? String(stu.license_end_date).slice(0, 10) : null;
  if (!end || end < istanbulToday()) {
    return {
      ok: false,
      message: stu.plan_questions && end
        ? `Erişim süren ${end.split("-").reverse().join(".")} tarihinde sona erdi. Koçundan yeni bir süre tanımlamasını iste.`
        : "Henüz sana bir plan tanımlanmamış. Koçundan süre tanımlamasını iste.",
    };
  }
  const quota = Number(stu.plan_questions) || 200;
  const used = await usedToday(studentId);
  if (used >= quota) {
    return { ok: false, message: `Bugünkü soru hakkın doldu (${used}/${quota}). Yarın yeniden test çözebilirsin; daha fazla hak için koçunla görüşebilirsin.` };
  }
  return { ok: true };
}
