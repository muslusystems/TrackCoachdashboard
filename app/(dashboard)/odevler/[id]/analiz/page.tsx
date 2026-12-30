import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getSession } from "@/lib/session";
import { BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPTS = ["A", "B", "C", "D", "E"] as const;

export default async function TestAnaliziPage({ params }: { params: { id: string } }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!UUID.test(params.id)) notFound();

  const { data: a } = await supabaseAdmin
    .from("assignments")
    .select("id, title, mode, answer_key_json, duration_minutes, due_date")
    .eq("id", params.id)
    .eq("coach_id", session.coachId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!a || a.mode !== "online" || !a.answer_key_json) notFound();
  const key = a.answer_key_json as Record<string, string>;
  const nums = Object.keys(key).map(Number).sort((x, y) => x - y);

  const { data: links } = await supabaseAdmin
    .from("student_assignments")
    .select("student_id, status, started_at, answers_json, students(name_surname)")
    .eq("assignment_id", a.id);
  const rows = (links || []).map((l: any) => {
    const st = Array.isArray(l.students) ? l.students[0] : l.students;
    return {
      name: (st?.name_surname as string) || "İsimsiz",
      status: l.status as string,
      started: !!l.started_at,
      answers: (l.answers_json || {}) as Record<string, string>,
    };
  });
  const done = rows.filter((r) => r.status === "completed");
  const inProgress = rows.filter((r) => r.status !== "completed" && r.started);
  const notStarted = rows.filter((r) => r.status !== "completed" && !r.started);

  const students = done
    .map((r) => {
      let c = 0, w = 0, b = 0;
      for (const n of nums) {
        const m = r.answers[String(n)];
        if (!m) b++;
        else if (m === key[String(n)]) c++;
        else w++;
      }
      return { name: r.name, c, w, b, pct: nums.length ? Math.round((c / nums.length) * 100) : 0 };
    })
    .sort((x, y) => y.c - x.c);
  const avg = students.length ? Math.round(students.reduce((t, x) => t + x.pct, 0) / students.length) : null;

  const qs = nums.map((n) => {
    const counts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0, E: 0, boş: 0 };
    for (const r of done) {
      const m = r.answers[String(n)];
      counts[m && OPTS.includes(m as any) ? m : "boş"]++;
    }
    const right = counts[key[String(n)]] || 0;
    const wrongOpts = OPTS.filter((o) => o !== key[String(n)]).sort((x, y) => counts[y] - counts[x]);
    const top = wrongOpts[0] && counts[wrongOpts[0]] > 0 ? wrongOpts[0] : null;
    return { n, key: key[String(n)], counts, pct: done.length ? Math.round((right / done.length) * 100) : null, top };
  });
  const hardest = qs.filter((q) => q.pct != null).sort((x, y) => (x.pct! - y.pct!) || x.n - y.n).slice(0, 5);

  return (
    <div className="space-y-6">
      <PageHeader icon={BarChart3} title={`Test analizi: ${a.title}`} description={`${nums.length} soru${a.duration_minutes ? ` · ${a.duration_minutes} dk` : ""}`} />
      <Link href="/odevler" className="text-sm text-signal-700 hover:underline">← Ödevlere dön</Link>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {(
          [
            ["Atanan öğrenci", String(rows.length)],
            ["Çözen (teslim eden)", `${done.length}${rows.length ? ` / ${rows.length}` : ""}`],
            ["Çözmekte", String(inProgress.length)],
            ["Başlamayan", String(notStarted.length)],
            ["Ortalama başarı", avg == null ? "—" : `%${avg}`],
          ] as [string, string][]
        ).map(([t, v]) => (
          <div key={t} className="rounded-card border border-ink-100 bg-white p-4 shadow-card">
            <p className="text-sm font-medium text-ink-600">{t}</p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink-900">{v}</p>
          </div>
        ))}
      </div>

      {done.length === 0 ? (
        <p className="text-sm text-ink-400">Henüz teslim eden öğrenci yok. Teslimler geldikçe soru bazlı analiz burada görünecek.</p>
      ) : (
        <>
          <Card>
            <CardHeader><CardTitle>En çok yanlış yapılan sorular</CardTitle></CardHeader>
            <CardContent>
              <ul className="space-y-1.5 text-sm">
                {hardest.map((q) => (
                  <li key={q.n} className="flex flex-wrap items-center gap-x-3">
                    <span className="w-16 font-semibold text-ink-900">Soru {q.n}</span>
                    <span className="text-red-700">%{q.pct} doğru</span>
                    <span className="text-ink-600">doğru cevap {q.key}{q.top ? ` · en çok işaretlenen yanlış: ${q.top} (${q.counts[q.top]} kişi)` : ""}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Soru soru dağılım</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="bg-ink-50 text-left text-xs text-ink-600">
                  <tr>
                    <th className="px-3 py-2">Soru</th><th className="px-3 py-2">Doğru</th><th className="px-3 py-2">% Doğru</th>
                    {OPTS.map((o) => <th key={o} className="px-2 py-2 text-center">{o}</th>)}
                    <th className="px-2 py-2 text-center">Boş</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {qs.map((q) => (
                    <tr key={q.n}>
                      <td className="px-3 py-1.5 font-medium text-ink-900">{q.n}</td>
                      <td className="px-3 py-1.5 font-semibold text-green-700">{q.key}</td>
                      <td className="px-3 py-1.5">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-ink-100"><div className={"h-full " + ((q.pct ?? 0) < 50 ? "bg-red-500" : "bg-progress-500")} style={{ width: `${q.pct ?? 0}%` }} /></div>
                          <span className="text-xs text-ink-600">%{q.pct}</span>
                        </div>
                      </td>
                      {OPTS.map((o) => (
                        <td key={o} className={"px-2 py-1.5 text-center " + (o === q.key ? "font-semibold text-green-700" : q.counts[o] ? "text-ink-900" : "text-ink-300")}>{q.counts[o]}</td>
                      ))}
                      <td className="px-2 py-1.5 text-center text-ink-600">{q.counts["boş"]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Öğrenciler</CardTitle></CardHeader>
            <CardContent className="p-0">
              <ul className="divide-y divide-ink-100 text-sm">
                {students.map((s, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-4 py-2">
                    <span className="font-medium text-ink-900">{s.name}</span>
                    <span className="text-ink-600">{s.c} doğru · {s.w} yanlış · {s.b} boş · <b className="text-ink-900">%{s.pct}</b></span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </>
      )}

      {(inProgress.length > 0 || notStarted.length > 0) && (
        <p className="text-xs text-ink-400">
          {inProgress.length > 0 && <>Çözmekte: {inProgress.map((r) => r.name).join(", ")}. </>}
          {notStarted.length > 0 && <>Başlamayan: {notStarted.map((r) => r.name).join(", ")}.</>}
        </p>
      )}
    </div>
  );
}
