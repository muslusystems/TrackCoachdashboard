"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquareWarning } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type Score = { correct: number; wrong: number; wrongQuestions: number[] } | null;
type Item = {
  id: string; student: string; title: string; text: string; status: string; at: string | null;
  note: string | null; score: Score; oldScore: Score;
};

const fmt = (s: Score) => (s ? `${s.correct} doğru, ${s.wrong} yanlış${s.wrongQuestions.length ? ` (yanlış: ${s.wrongQuestions.join(", ")})` : ""}` : "—");

function Row({ it, onDone }: { it: Item; onDone: () => void }) {
  const [mode, setMode] = useState<"" | "duzelt" | "reddet">("");
  const [correct, setCorrect] = useState(String(it.score?.correct ?? ""));
  const [wrong, setWrong] = useState(String(it.score?.wrong ?? ""));
  const [wq, setWq] = useState((it.score?.wrongQuestions || []).join(", "));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const inp = "flex h-10 w-full rounded-md border border-ink-200 bg-white px-3 text-sm";

  async function send() {
    setBusy(true); setErr("");
    const payload: Record<string, unknown> = { action: mode, note };
    if (mode === "duzelt") {
      payload.correct = Number(correct);
      payload.wrong = Number(wrong);
      payload.wrongQuestions = (wq.match(/\d+/g) || []).map(Number);
    }
    const r = await fetch(`/api/itirazlar/${it.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
    const d = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) setErr(d.error || "İşlem başarısız");
    else onDone();
  }

  const label = it.status === "pending" ? "Bekliyor" : it.status === "resolved" ? "Düzeltildi" : "Reddedildi";
  const cls = it.status === "pending" ? "bg-pending-100 text-pending-700" : it.status === "resolved" ? "bg-progress-100 text-progress-700" : "bg-ink-100 text-ink-500";
  return (
    <Card>
      <CardContent className="space-y-3 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-medium text-ink-900">{it.student}</p>
            <p className="text-sm text-ink-400">{it.title}{it.at ? " · " + new Date(it.at).toLocaleString("tr-TR") : ""}</p>
          </div>
          <span className={"rounded-full px-3 py-1 text-xs font-semibold " + cls}>{label}</span>
        </div>
        <p className="text-sm text-ink-600">🤖 Sonuç: {fmt(it.score)}</p>
        {it.oldScore && it.status === "resolved" && <p className="text-sm text-ink-400">İlk sonuç: {fmt(it.oldScore)}</p>}
        <p className="rounded-lg bg-ink-50 p-3 text-sm text-ink-700">💬 {it.text}</p>
        {it.note && <p className="text-sm text-ink-500">Koç notu: {it.note}</p>}
        {it.status === "pending" && !mode && (
          <div className="flex gap-2">
            <Button onClick={() => setMode("duzelt")}>✏️ Sonucu düzelt</Button>
            <Button variant="secondary" onClick={() => setMode("reddet")}>❌ Reddet</Button>
          </div>
        )}
        {mode && (
          <div className="space-y-3">
            {mode === "duzelt" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-ink-400">Doğru<input className={inp} inputMode="numeric" value={correct} onChange={(e) => setCorrect(e.target.value)} /></label>
                  <label className="text-xs text-ink-400">Yanlış<input className={inp} inputMode="numeric" value={wrong} onChange={(e) => setWrong(e.target.value)} /></label>
                </div>
                <label className="block text-xs text-ink-400">Yanlış soru numaraları (virgülle)<input className={inp} value={wq} onChange={(e) => setWq(e.target.value)} placeholder="4, 7" /></label>
              </>
            )}
            <label className="block text-xs text-ink-400">Öğrenciye not (isteğe bağlı)<input className={inp} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} /></label>
            {err && <p className="text-sm text-red-600">{err}</p>}
            <div className="flex gap-2">
              <Button onClick={send} disabled={busy}>{busy ? "Kaydediliyor…" : mode === "duzelt" ? "Kaydet ve bildir" : "Reddet ve bildir"}</Button>
              <Button variant="secondary" onClick={() => setMode("")} disabled={busy}>Vazgeç</Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function ItirazlarPage() {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    const r = await fetch("/api/itirazlar", { cache: "no-store" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setError(d.error || "Yüklenemedi");
    else setItems(d.items || []);
    setLoading(false);
  }
  useEffect(() => { load(); }, []);

  const pending = items.filter((i) => i.status === "pending").length;
  return (
    <div>
      <PageHeader icon={MessageSquareWarning} title="İtirazlar" description={pending ? `${pending} itiraz cevap bekliyor` : "Öğrencilerin sonuç itirazları"} />
      {loading ? <p className="text-sm text-ink-400">Yükleniyor…</p> : error ? <p className="text-sm text-red-600">{error}</p> : !items.length ? (
        <p className="text-sm text-ink-400">Henüz itiraz yok.</p>
      ) : (
        <div className="space-y-4">{items.map((it) => <Row key={it.id + it.status} it={it} onDone={() => { load(); router.refresh(); }} />)}</div>
      )}
    </div>
  );
}
