import { getStudentSession } from "@/lib/session";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

// Öğrenci ana sayfası (ilk sürüm): yalnızca KENDİ ödevlerini ve lisans durumunu gösterir.
// Her sorgu oturumdaki studentId ile sınırlıdır; istemciden gelen kimlik kullanılmaz.
export default async function StudentHome() {
  const session = (await getStudentSession())!; // layout zaten doğruladı

  const [{ data: stu }, { data: rows }] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("license_end_date, plan_questions")
      .eq("id", session.studentId)
      .maybeSingle(),
    supabaseAdmin
      .from("student_assignments")
      .select("id, status, assignments(title, due_date, deleted_at)")
      .eq("student_id", session.studentId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });
  const end = (stu as { license_end_date?: string | null } | null)?.license_end_date ?? null;
  const active = !!end && end >= today;

  const items = (rows || [])
    .map((r: any) => {
      const a = Array.isArray(r.assignments) ? r.assignments[0] : r.assignments;
      return { id: r.id as string, status: r.status as string, title: a?.title as string, due: a?.due_date as string | null, deleted: !!a?.deleted_at };
    })
    .filter((x) => x.title && !x.deleted);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink-900">Merhaba {session.name}</h1>
        <p className="mt-1 text-sm text-ink-400">
          {active
            ? `Erişimin ${end} tarihine kadar açık.`
            : "Erişimin kapalı. Koçunla konuşup süreni yenilemesini iste."}
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          {items.length === 0 ? (
            <p className="p-6 text-center text-sm text-ink-400">Henüz ödevin yok.</p>
          ) : (
            <ul className="divide-y divide-ink-100">
              {items.map((x) => (
                <li key={x.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink-900">{x.title}</p>
                    <p className="text-xs text-ink-400">{x.due ? `Son tarih: ${x.due}` : "Son tarih yok"}</p>
                  </div>
                  <span
                    className={
                      "rounded-full px-2.5 py-0.5 text-xs font-medium " +
                      (x.status === "pending" ? "bg-pending-100 text-pending-700" : "bg-progress-100 text-progress-700")
                    }
                  >
                    {x.status === "pending" ? "Bekliyor" : "Teslim edildi"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <p className="text-xs text-ink-400">Ödev çözme ve online test ekranları sonraki aşamada eklenecek.</p>
    </div>
  );
}
