"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";

type Result = { correct_count: number; wrong_count: number; blank_count: number; total: number };
const OPTS = ["A", "B", "C", "D", "E"];

export default function TestSolver(props: {
  id: string; title: string; numbers: number[]; durationMinutes: number | null;
  startedAt: string | null; deadlineAt: string | null; initialAnswers: Record<string, string>;
}) {
  const [started, setStarted] = useState(!!props.startedAt);
  const [deadline, setDeadline] = useState<number | null>(props.deadlineAt ? new Date(props.deadlineAt).getTime() : null);
  const [answers, setAnswers] = useState<Record<string, string>>(props.initialAnswers || {});
  const [left, setLeft] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const finishing = useRef(false);
  const url = `/api/ogrenci/test/${props.id}`;

  async function call(body: object) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    return { ok: r.ok, ...j };
  }

  async function start() {
    setBusy(true); setErr("");
    const r = await call({ action: "start" });
    if (!r.ok) { setErr(r.error || "Başlatılamadı"); setBusy(false); return; }
    if (props.durationMinutes) setDeadline(Date.now() + props.durationMinutes * 60000);
    setStarted(true); setBusy(false);
  }

  function mark(n: number, o: string) {
    const next = { ...answers };
    if (next[String(n)] === o) delete next[String(n)]; else next[String(n)] = o;
    setAnswers(next);
    call({ action: "save", answers: next }).then((r) => { if (!r.ok) setErr(r.error || "Kaydedilemedi"); else setErr(""); });
  }

  async function finish(auto = false) {
    if (finishing.current) return;
    if (!auto) {
      const blank = props.numbers.length - Object.keys(answers).length;
      if (!window.confirm(blank ? `${blank} soru boş. Yine de teslim edilsin mi?` : "Testi teslim edeyim mi?")) return;
    }
    finishing.current = true; setBusy(true);
    const r = await call({ action: "finish", answers });
    if (r.ok) setResult(r as Result);
    else { setErr(r.error || "Teslim edilemedi"); finishing.current = false; }
    setBusy(false);
  }

  useEffect(() => {
    if (!started || !deadline || result) return;
    const t = setInterval(() => {
      const l = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setLeft(l);
      if (l === 0) finish(true);
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, deadline, result, answers]);

  if (result) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-semibold text-ink-900">{props.title}</h1>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-lg border border-ink-100 bg-white p-4"><p className="text-2xl font-semibold text-green-600">{result.correct_count}</p><p className="text-xs text-ink-400">Doğru</p></div>
          <div className="rounded-lg border border-ink-100 bg-white p-4"><p className="text-2xl font-semibold text-red-600">{result.wrong_count}</p><p className="text-xs text-ink-400">Yanlış</p></div>
          <div className="rounded-lg border border-ink-100 bg-white p-4"><p className="text-2xl font-semibold text-ink-600">{result.blank_count}</p><p className="text-xs text-ink-400">Boş</p></div>
        </div>
        <Link href="/ogrenci" className="inline-block text-sm text-signal-600 underline">Ana sayfaya dön</Link>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-semibold text-ink-900">{props.title}</h1>
        <p className="text-sm text-ink-600">
          {props.numbers.length} soru, 5 seçenek (A–E).{" "}
          {props.durationMinutes ? `Süre: ${props.durationMinutes} dakika. Başlatınca süre işler ve geri alınamaz.` : "Süre sınırı yok."}
        </p>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button onClick={start} disabled={busy} className="rounded-md bg-signal-500 px-4 py-2 text-sm font-semibold text-white hover:bg-signal-600 disabled:opacity-50">
          Testi başlat
        </button>
      </div>
    );
  }

  const mm = left != null ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : null;
  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 -mx-1 flex items-center justify-between gap-3 bg-white/95 px-1 py-2 backdrop-blur">
        <h1 className="truncate font-display text-lg font-semibold text-ink-900">{props.title}</h1>
        <div className="flex items-center gap-3 whitespace-nowrap text-sm">
          <span className="text-ink-400">{Object.keys(answers).length}/{props.numbers.length}</span>
          {mm && <span className={"font-mono font-semibold " + (left! < 60 ? "text-red-600" : "text-ink-900")}>{mm}</span>}
        </div>
      </div>
      {err && <p className="text-sm text-red-600">{err}</p>}
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-2">
          <iframe src={`${url}/pdf`} title="Sorular" className="hidden h-[75vh] w-full rounded-lg border border-ink-100 md:block" />
          <a href={`${url}/pdf`} target="_blank" rel="noreferrer" className="inline-block rounded-md border border-ink-200 px-3 py-2 text-sm text-ink-900 md:hidden">
            Soru PDF'ini aç
          </a>
        </div>
        <div className="rounded-lg border border-ink-100 bg-white p-3 lg:max-h-[75vh] lg:overflow-y-auto">
          <ul className="space-y-2">
            {props.numbers.map((n) => (
              <li key={n} className="flex items-center gap-2">
                <span className="w-7 text-right text-sm font-medium text-ink-600">{n}</span>
                {OPTS.map((o) => (
                  <button
                    key={o}
                    onClick={() => mark(n, o)}
                    className={"h-9 w-9 rounded-full border text-sm font-semibold " + (answers[String(n)] === o ? "border-signal-500 bg-signal-500 text-white" : "border-ink-200 text-ink-600 hover:bg-ink-50")}
                  >
                    {o}
                  </button>
                ))}
              </li>
            ))}
          </ul>
          <button onClick={() => finish(false)} disabled={busy} className="mt-4 w-full rounded-md bg-ink-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            Testi teslim et
          </button>
        </div>
      </div>
    </div>
  );
}
