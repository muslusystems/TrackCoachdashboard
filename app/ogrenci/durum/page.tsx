import { getStudentSession } from "@/lib/session";
import { getStudentData, fmtDay } from "@/lib/studentData";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function StatusPage() {
  const session = (await getStudentSession())!;
  const d = await getStudentData(session.studentId);
  const pr = d.progress;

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
        <h2 className="mb-2 font-display text-lg font-semibold text-ink-900">Gelişim özeti</h2>
        <Card>
          <CardContent className="space-y-4 p-4 text-sm">
            {pr.overall == null ? (
              <p className="text-ink-400">Henüz sonucu değerlendirilmiş bir teslimin yok.</p>
            ) : (
              <div className="space-y-1">
                <p className="font-medium text-ink-900">🎯 Ortalama başarı: %{pr.overall} <span className="font-normal text-ink-400">({pr.scoredCount} değerlendirilmiş teslim)</span></p>
                {pr.trend && (
                  <p className="text-ink-600">
                    Gidişat:{" "}
                    {pr.trend.dir === "up" ? "📈 yükselişte" : pr.trend.dir === "down" ? "📉 düşüşte" : "➡️ dengeli"} (son 3 teslim %{pr.trend.recent})
                  </p>
                )}
              </div>
            )}
            {pr.weakTopics.length > 0 && (
              <div>
                <p className="mb-1 font-medium text-ink-900">⚠️ Çalışman gereken konular</p>
                <ul className="space-y-0.5 text-ink-600">
                  {pr.weakTopics.map((g) => (
                    <li key={g.topic}>• {g.topic}: %{g.pct} ({g.n} teslim)</li>
                  ))}
                </ul>
              </div>
            )}
            {pr.recent.length > 0 && (
              <div>
                <p className="mb-1 font-medium text-ink-900">📝 Son teslimlerin</p>
                <ul className="space-y-0.5 text-ink-600">
                  {pr.recent.map((x, i) => (
                    <li key={i}>
                      • {fmtDay(x.createdAt)} — {x.title}:{" "}
                      {x.correct == null ? "sonuç yok" : `${x.correct} doğru, ${x.wrong} yanlış (%${x.pct})`}
                      {x.corrected ? " ✏️" : ""}
                    </li>
                  ))}
                </ul>
                {pr.recent.some((x) => x.corrected) && <p className="mt-1 text-xs text-ink-400">✏️ = koçun düzelttiği sonuç</p>}
              </div>
            )}
            <p className="text-ink-600">
              📋 Ödevlerin: {pr.assigned === 0 ? "henüz atanmış ödev yok" : `${pr.assigned} ödevden ${pr.done} tanesini teslim ettin`}
              {pr.pending > 0 ? `, ${pr.pending} bekleyen ödevin var${pr.overdue ? ` (${pr.overdue} tanesi gecikti ⚠️)` : ""}.` : pr.assigned > 0 ? ". Harika! 🎉" : "."}
            </p>
          </CardContent>
        </Card>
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
        {d.active && (
          <p className="mt-1 text-sm text-ink-600">
            Bugünkü soru hakkın: <b className="text-ink-900">{d.usedToday}/{d.planQuestions || 200}</b>
          </p>
        )}
      </div>
    </div>
  );
}
