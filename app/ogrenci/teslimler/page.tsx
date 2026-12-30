import { getStudentSession } from "@/lib/session";
import { getStudentData, fmtDay } from "@/lib/studentData";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import ObjectionForm from "./ObjectionForm";

export const dynamic = "force-dynamic";

export default async function SubmissionsPage({ searchParams }: { searchParams?: { ac?: string } }) {
  const session = (await getStudentSession())!;
  const d = await getStudentData(session.studentId);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-semibold text-ink-900">Teslim edilenler</h1>
        <p className="mt-1 text-sm text-ink-400">Teslim ettiğin ödevler ve sonuçları, en yeni üstte.</p>
      </div>
      <Card>
        <CardContent className="p-0">
          {d.submissions.length === 0 ? (
            <p className="p-6 text-center text-sm text-ink-400">Henüz teslim ettiğin ödev yok.</p>
          ) : (
            <ul className="divide-y divide-ink-100">
              {d.submissions.map((s, i) => (
                <li key={i} className={"px-4 py-3 " + (searchParams?.ac && s.assignmentId === searchParams.ac ? "bg-signal-50/60" : "")}>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="font-medium text-ink-900">{s.title}</p>
                      <p className="text-xs text-ink-400">
                        {s.lesson} · {fmtDay(s.createdAt)}
                      </p>
                    </div>
                    {s.correct == null ? (
                      <span className="rounded-full bg-ink-50 px-2.5 py-0.5 text-xs font-medium text-ink-600">Sonuç yok</span>
                    ) : (
                      <div className="text-right text-sm">
                        <p className="font-medium text-ink-900">
                          {s.correct} doğru, {s.wrong} yanlış
                        </p>
                        <p className="text-xs text-ink-400">%{s.pct}</p>
                      </div>
                    )}
                  </div>
                  {s.online && s.assignmentId && (
                    <Link href={`/ogrenci/test/${s.assignmentId}`} className="mt-2 inline-block text-xs text-signal-700 underline">
                      Soruları ve cevaplarımı gör
                    </Link>
                  )}
                  {(s.comment || s.wrongQuestions.length > 0) && (
                    <details className="mt-2 text-sm" open={!!searchParams?.ac && s.assignmentId === searchParams.ac}>
                      <summary className="cursor-pointer text-signal-700">Sonuç detayı ve açıklamalar</summary>
                      {s.wrongQuestions.length > 0 && (
                        <p className="mt-2 text-xs text-ink-600">Yanlış yapılan sorular: {s.wrongQuestions.join(", ")}</p>
                      )}
                      {s.comment && <p className="mt-2 whitespace-pre-wrap leading-relaxed text-ink-700">{s.comment}</p>}
                    </details>
                  )}
                  {s.correct != null && !s.objectionStatus && <ObjectionForm submissionId={s.id} />}
                  {s.objectionStatus === "pending" && (
                    <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">✋ İtirazın koçuna iletildi. Sonuçlanınca burada görünür.</p>
                  )}
                  {s.objectionStatus === "rejected" && (
                    <p className="mt-3 rounded-md bg-ink-50 px-3 py-2 text-xs text-ink-600">ℹ️ Koçun itirazını inceledi, sonucun değişmedi.</p>
                  )}
                  {s.objectionStatus === "resolved" && (
                    <p className="mt-3 rounded-md bg-green-50 px-3 py-2 text-xs text-green-800">
                      ✅ Koçun itirazın üzerine sonucunu düzeltti.{s.coachNote ? ` Koç notu: ${s.coachNote}` : ""}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
