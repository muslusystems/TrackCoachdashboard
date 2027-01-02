"use client";

import { useEffect, useState } from "react";
import { FileBarChart } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";

type Stu = { id: string; name: string };
type Rep = { id: string; week_start: string; week_end: string; report_text: string };

const d = (s: string) => new Date(s).toLocaleDateString("tr-TR", { day: "numeric", month: "long" });

export default function HaftalikRaporPage() {
  const [students, setStudents] = useState<Stu[]>([]);
  const [sel, setSel] = useState("");
  const [reports, setReports] = useState<Rep[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/haftalik-rapor")
      .then((r) => r.json())
      .then((j) => setStudents(j.students || []))
      .catch(() => setErr("Liste alınamadı"))
      .finally(() => setLoading(false));
  }, []);

  async function pick(id: string) {
    setSel(id); setReports([]); setErr("");
    if (!id) return;
    setBusy(true);
    const r = await fetch(`/api/haftalik-rapor?student=${id}`);
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) setErr(j.error || "Rapor alınamadı");
    else setReports(j.reports || []);
  }

  return (
    <div className="space-y-6">
      <PageHeader icon={FileBarChart} title="Haftalık Rapor" description="Öğrencinin son haftalık raporlarını görüntüleyin. Raporlar her pazar 18:00'de oluşturulur." />
      <Card>
        <CardContent className="space-y-4 p-4">
          <select
            value={sel}
            onChange={(e) => pick(e.target.value)}
            className="flex h-10 w-full rounded-md border border-ink-200 bg-white px-3 text-sm"
            aria-label="Öğrenci seç"
          >
            <option value="">{loading ? "Yükleniyor…" : "Öğrenci seçin"}</option>
            {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {err && <p className="text-sm text-red-600">{err}</p>}
          {busy && <p className="text-sm text-ink-500">Yükleniyor…</p>}
          {sel && !busy && !err && reports.length === 0 && (
            <p className="text-sm text-ink-500">Bu öğrenci için henüz haftalık rapor yok.</p>
          )}
        </CardContent>
      </Card>
      {reports.map((r, i) => (
        <Card key={r.id}>
          <CardContent className="space-y-3 p-4">
            <div className="flex items-center gap-2 font-semibold">
              <FileBarChart className="h-4 w-4" />
              Haftalık Rapor ({d(r.week_start)} – {d(r.week_end)})
              {i === 0 && <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700">En son</span>}
            </div>
            <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed">{r.report_text}</pre>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
