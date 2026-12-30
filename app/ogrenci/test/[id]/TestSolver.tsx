"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Question } from "@/lib/questions";
import PdfPages from "./PdfPages";

type Result = { correct_count: number; wrong_count: number; blank_count: number; total: number };
const OPTS = ["A", "B", "C", "D", "E"];

export default function TestSolver(props: {
  id: string; title: string; numbers: number[]; questions: Question[] | null; durationMinutes: number | null;
  startedAt: string | null; deadlineAt: string | null; initialAnswers: Record<string, string>;
}) {
  const [started, setStarted] = useState(!!props.startedAt);
  const [deadline, setDeadline] = useState<number | null>(props.deadlineAt ? new Date(props.deadlineAt).getTime() : null);
  const [answers, setAnswers] = useState<Record<string, string>>(props.initialAnswers || {});
  const [left, setLeft] = useState<number | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const router = useRouter();
  const [cur, setCur] = useState(0);
  const [optOpen, setOptOpen] = useState(true);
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
    if (r.ok) {
      setResult(r as Result);
      router.refresh(); // yan menüdeki bekleyen ödev sayısı güncellensin
    }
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
        <div className="flex flex-wrap items-center gap-3">
          <Link href={`/ogrenci/teslimler?ac=${props.id}`} className="rounded-md bg-signal-500 px-4 py-2 text-sm font-semibold text-white hover:bg-signal-600">
            Değerlendirme sonucunu gör
          </Link>
          <Link href="/ogrenci" className="text-sm text-signal-600 underline">Ana sayfaya dön</Link>
        </div>
      </div>
    );
  }

  if (!started) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-semibold text-ink-900">{props.title}</h1>
        <p className="text-sm text-ink-600">
          {props.numbers.length} soru, 5 seçenek (A–E).{" "}
          {props.durationMinutes ? `Süre: ${props.durationMinutes} dakika. Başlatınca süre işler ve geri alınamaz; süre bitince optik form kilitlenir ve işaretlediklerin otomatik teslim edilir.` : "Süre sınırı yok, istediğin zaman işaretleyip teslim edebilirsin."}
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
      {props.questions ? (
        <ExamView
          questions={props.questions}
          answers={answers}
          cur={cur}
          setCur={setCur}
          mark={mark}
          busy={busy}
          onFinish={() => finish(false)}
        />
      ) : (
      <div className="flex h-[calc(100dvh-9rem)] min-h-[420px] flex-col gap-2 lg:grid lg:h-[78vh] lg:grid-cols-[1fr_340px] lg:gap-4">
        <div className="min-h-0 flex-1">
          <PdfPages src={`${url}/pdf`} downloadHref={`/api/odev-indir/${props.id}`} />
        </div>
        <div className={"flex min-h-0 flex-col rounded-lg border border-ink-100 bg-white " + (optOpen ? "h-[46%] lg:h-auto" : "lg:h-auto")}>
          <button
            type="button"
            onClick={() => setOptOpen((v) => !v)}
            className="flex items-center justify-between px-3 py-2 text-sm font-semibold text-ink-900 lg:cursor-default"
          >
            <span>Optik form ({Object.keys(answers).length}/{props.numbers.length})</span>
            <span className="text-xs font-normal text-signal-700 lg:hidden">{optOpen ? "Küçült ▾" : "Büyüt ▴"}</span>
          </button>
          <div className={(optOpen ? "flex" : "hidden lg:flex") + " min-h-0 flex-1 flex-col px-3 pb-3"}>
            <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto">
              {props.numbers.map((n) => (
                <li key={n} className="flex items-center gap-2">
                  <span className="w-7 text-right text-sm font-medium text-ink-600">{n}</span>
                  {OPTS.map((o) => (
                    <button
                      key={o}
                      onClick={() => mark(n, o)}
                      className={"h-10 w-10 rounded-full border text-sm font-semibold " + (answers[String(n)] === o ? "border-signal-500 bg-signal-500 text-white" : "border-ink-200 text-ink-600 hover:bg-ink-50")}
                    >
                      {o}
                    </button>
                  ))}
                </li>
              ))}
            </ul>
            <button onClick={() => finish(false)} disabled={busy} className="mt-2 w-full rounded-md bg-ink-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              Testi teslim et
            </button>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}

function ExamView(p: {
  questions: Question[]; answers: Record<string, string>; cur: number; setCur: (n: number) => void;
  mark: (n: number, o: string) => void; busy: boolean; onFinish: () => void;
}) {
  const q = p.questions[p.cur];
  const sel = p.answers[String(q.n)];
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
      <div className="rounded-lg border border-ink-100 bg-white p-4">
        <p className="mb-2 text-xs font-semibold text-ink-400">Soru {p.cur + 1} / {p.questions.length}</p>
        <p className="whitespace-pre-wrap text-base leading-relaxed text-ink-900">{q.text}</p>
        {q.has_figure && <p className="mt-2 text-xs text-amber-700">Bu soruda şekil/grafik olabilir; gerekirse koçuna sor.</p>}
        <div className="mt-4 space-y-2">
          {(["A", "B", "C", "D", "E"] as const).map((o) => (
            <button
              key={o}
              onClick={() => p.mark(q.n, o)}
              className={"flex w-full items-start gap-3 rounded-lg border px-3 py-2 text-left text-sm " + (sel === o ? "border-signal-500 bg-signal-50 text-ink-900" : "border-ink-200 text-ink-900 hover:bg-ink-50")}
            >
              <span className={"mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold " + (sel === o ? "border-signal-500 bg-signal-500 text-white" : "border-ink-300 text-ink-600")}>{o}</span>
              <span className="whitespace-pre-wrap">{q.options[o]}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button onClick={() => p.setCur(Math.max(0, p.cur - 1))} disabled={p.cur === 0} className="rounded-md border border-ink-200 px-4 py-2 text-sm disabled:opacity-40">Geri</button>
          {sel && <button onClick={() => p.mark(q.n, sel)} className="text-xs text-ink-400 underline">Seçimi temizle</button>}
          {p.cur < p.questions.length - 1 ? (
            <button onClick={() => p.setCur(p.cur + 1)} className="rounded-md bg-signal-500 px-4 py-2 text-sm font-semibold text-white">İleri</button>
          ) : (
            <button onClick={p.onFinish} disabled={p.busy} className="rounded-md bg-ink-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Testi bitir</button>
          )}
        </div>
      </div>
      <div className="rounded-lg border border-ink-100 bg-white p-3">
        <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-5">
          {p.questions.map((x, i) => (
            <button
              key={x.n}
              onClick={() => p.setCur(i)}
              className={"h-9 rounded-md border text-xs font-semibold " + (i === p.cur ? "border-ink-900 " : "border-ink-200 ") + (p.answers[String(x.n)] ? "bg-signal-500 text-white" : "bg-white text-ink-600")}
            >
              {x.n}
            </button>
          ))}
        </div>
        <button onClick={p.onFinish} disabled={p.busy} className="mt-3 w-full rounded-md bg-ink-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Testi bitir</button>
      </div>
    </div>
  );
}
