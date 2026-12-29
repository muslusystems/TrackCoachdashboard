import Link from "next/link";
import { getStudentSession } from "@/lib/session";
import { getStudentData, fmtDay } from "@/lib/studentData";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function PendingPage() {
  const session = (await getStudentSession())!;
  const d = await getStudentData(session.studentId);
  const botUser = process.env.NEXT_PUBLIC_TELEGRAM_STUDENT_BOT_USERNAME || process.env.TELEGRAM_BOT_USERNAME || "TrackCoachBot";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink-900">Bekleyen ödevler</h1>
        <p className="mt-1 text-sm text-ink-400">Teslim etmen gereken ödevler, en yakın son tarih üstte.</p>
      </div>
      <Card>
        <CardContent className="p-0">
          {d.pending.length === 0 ? (
            <p className="p-6 text-center text-sm text-ink-400">Bekleyen ödevin yok.</p>
          ) : (
            <ul className="divide-y divide-ink-100">
              {d.pending.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="font-medium text-ink-900">{p.title}</p>
                    <p className="text-xs text-ink-400">
                      {p.lesson} · Son tarih: {fmtDay(p.due)}
                    </p>
                  </div>
                  {p.online && p.assignmentId && (
                    <Link
                      href={`/ogrenci/test/${p.assignmentId}`}
                      className="rounded-md bg-signal-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-signal-600"
                    >
                      Testi çöz
                    </Link>
                  )}
                  <span
                    className={
                      "rounded-full px-2.5 py-0.5 text-xs font-medium " +
                      (p.overdue ? "bg-red-50 text-red-700" : "bg-pending-100 text-pending-700")
                    }
                  >
                    {p.overdue ? "Süresi geçti" : "Bekliyor"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <p className="text-xs text-ink-400">
        Ödevi indirmek ve fotoğrafla teslim etmek için şimdilik{" "}
        <a className="text-signal-700 underline" href={`https://t.me/${botUser}`}>
          öğrenci botunu
        </a>{" "}
        kullan. Uygulama içinden çözme yakında eklenecek.
      </p>
    </div>
  );
}
