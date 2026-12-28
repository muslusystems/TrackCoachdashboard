import { getStudentSession } from "@/lib/session";
import { getStudentData, fmtDay } from "@/lib/studentData";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function StatusPage() {
  const session = (await getStudentSession())!;
  const d = await getStudentData(session.studentId);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink-900">Durumum</h1>
        <p className="mt-1 text-sm text-ink-400">Başarın yapay zekânın ödev değerlendirmesine dayanır.</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["Başarı", d.pct == null ? "—" : `%${d.pct}`],
            ["Doğru", String(d.totalCorrect)],
            ["Yanlış", String(d.totalWrong)],
            ["Teslim", String(d.submissions.length)],
          ] as [string, string][]
        ).map(([t, v]) => (
          <div key={t} className="rounded-card border border-ink-100 bg-white p-4 shadow-card">
            <p className="text-sm font-medium text-ink-600">{t}</p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink-900">{v}</p>
          </div>
        ))}
      </div>

      <div>
        <h2 className="mb-2 font-display text-lg font-semibold text-ink-900">Derslere göre</h2>
        <Card>
          <CardContent className="p-0">
            {d.byLesson.length === 0 ? (
              <p className="p-6 text-center text-sm text-ink-400">Sonuçlu teslimin olunca burada ders ders başarını göreceksin.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {d.byLesson.map((l) => (
                  <li key={l.lesson} className="px-4 py-3">
                    <div className="flex items-center justify-between text-sm">
                      <p className="font-medium text-ink-900">{l.lesson}</p>
                      <p className="text-ink-600">
                        {l.correct} doğru, {l.wrong} yanlış · %{l.pct}
                      </p>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-100" role="img" aria-label={`${l.lesson} başarı yüzde ${l.pct}`}>
                      <div className="h-full rounded-full bg-progress-500" style={{ width: `${l.pct}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div>
        <h2 className="mb-2 font-display text-lg font-semibold text-ink-900">Erişim</h2>
        <p className="text-sm text-ink-600">
          {d.active
            ? `Erişimin ${fmtDay(d.licenseEnd)} tarihine kadar açık${d.planQuestions ? `, günde ${d.planQuestions} soru` : ""}.`
            : "Erişimin kapalı. Koçundan süreni yenilemesini iste."}
        </p>
      </div>
    </div>
  );
}
