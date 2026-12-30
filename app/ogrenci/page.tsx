import Link from "next/link";
import { getStudentSession } from "@/lib/session";
import { getStudentData, fmtDay, dueBadge } from "@/lib/studentData";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function StudentHome() {
  const session = (await getStudentSession())!; // layout zaten doğruladı
  const d = await getStudentData(session.studentId);
  const upcoming = d.pending.slice(0, 5);

  const lateN = d.pending.filter((p) => p.daysLeft != null && p.daysLeft < 0).length;
  const todayN = d.pending.filter((p) => p.daysLeft === 0).length;
  const tomorrowN = d.pending.filter((p) => p.daysLeft === 1).length;
  const alertParts = [
    lateN ? `${lateN} ödevin gecikti` : "",
    todayN ? `${todayN} ödevin bugün son gün` : "",
    tomorrowN ? `${tomorrowN} ödevin yarın son gün` : "",
  ].filter(Boolean);

  const cards: [string, string, string][] = [
    ["Bekleyen ödev", String(d.pending.length), d.pending.filter((p) => p.overdue).length ? `${d.pending.filter((p) => p.overdue).length} tanesinin süresi geçti` : "Süresi geçen yok"],
    ["Teslim edilen", String(d.submissions.length), "Toplam teslim"],
    ["Başarı", d.pct == null ? "—" : `%${d.pct}`, d.pct == null ? "Henüz sonuç yok" : `${d.totalCorrect} doğru, ${d.totalWrong} yanlış`],
    ["Erişim", d.active ? "Açık" : "Kapalı", d.licenseEnd ? `Bitiş: ${fmtDay(d.licenseEnd)}` : "Plan tanımlanmamış"],
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink-900">Merhaba {session.name}</h1>
        {!d.active && (
          <p className="mt-1 text-sm text-pending-700">Erişimin kapalı. Koçundan süreni yenilemesini iste.</p>
        )}
      </div>

      {alertParts.length > 0 && (
        <Link
          href="/ogrenci/bekleyen"
          className={"block rounded-card border p-4 text-sm font-medium " + (lateN ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-800")}
        >
          {lateN ? "⚠️" : "⏰"} {alertParts.join(" · ")}. Bekleyen ödevlere git →
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {cards.map(([title, value, hint]) => (
          <div key={title} className="rounded-card border border-ink-100 bg-white p-4 shadow-card">
            <p className="text-sm font-medium text-ink-600">{title}</p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink-900">{value}</p>
            <p className="text-xs text-ink-400">{hint}</p>
          </div>
        ))}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-ink-900">Yaklaşan ödevler</h2>
          <Link href="/ogrenci/bekleyen" className="text-sm text-signal-700 hover:underline">
            Tümü
          </Link>
        </div>
        <Card>
          <CardContent className="p-0">
            {upcoming.length === 0 ? (
              <p className="p-6 text-center text-sm text-ink-400">Bekleyen ödevin yok.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {upcoming.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink-900">{p.title}</p>
                      <p className="text-xs text-ink-400">
                        {p.lesson} · {fmtDay(p.due)}
                      </p>
                    </div>
                    {(() => {
                      const b = dueBadge(p.daysLeft);
                      return b ? <span className={"rounded-full px-2.5 py-0.5 text-xs font-medium " + b.cls}>{b.text}</span> : null;
                    })()}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
